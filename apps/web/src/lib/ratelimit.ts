import { Errors } from './errors';

// In-memory fixed-window rate limiter. Fine for a single instance; swap for a
// Redis-backed limiter when running multiple replicas.
interface Window {
  count: number;
  reset: number;
}
const buckets = new Map<string, Window>();

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset <= now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return { ok: true, retryAfter: 0 };
  }
  if (b.count >= limit) {
    return { ok: false, retryAfter: Math.ceil((b.reset - now) / 1000) };
  }
  b.count++;
  return { ok: true, retryAfter: 0 };
}

function ipOf(req: Request): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    req.headers.get('x-real-ip') ??
    'unknown'
  );
}

/** Throw a 429 AppError if the caller exceeds `limit` requests per `windowMs`. */
export function enforceRateLimit(req: Request, name: string, limit: number, windowMs = 60_000): void {
  const r = rateLimit(`${name}:${ipOf(req)}`, limit, windowMs);
  if (!r.ok) throw Errors.rateLimited(r.retryAfter);
}

// Opportunistic cleanup so the map doesn't grow unbounded.
let lastSweep = 0;
export function sweepExpired(now = Date.now()): void {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [k, v] of buckets) if (v.reset <= now) buckets.delete(k);
}
