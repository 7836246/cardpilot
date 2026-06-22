import { AppError } from './errors';

// In-memory fixed-window rate limiter. Fine for a single instance; swap for a
// Redis-backed limiter when running multiple replicas.
interface Window {
  count: number;
  reset: number;
}
const buckets = new Map<string, Window>();

export interface RateResult {
  ok: boolean;
  retryAfter: number;
  limit: number;
  remaining: number;
  reset: number; // unix seconds when the window resets
}

export function rateLimit(key: string, limit: number, windowMs: number): RateResult {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset <= now) {
    const reset = now + windowMs;
    buckets.set(key, { count: 1, reset });
    return { ok: true, retryAfter: 0, limit, remaining: limit - 1, reset: Math.ceil(reset / 1000) };
  }
  const resetSec = Math.ceil(b.reset / 1000);
  if (b.count >= limit) {
    return { ok: false, retryAfter: Math.ceil((b.reset - now) / 1000), limit, remaining: 0, reset: resetSec };
  }
  b.count++;
  return { ok: true, retryAfter: 0, limit, remaining: Math.max(0, limit - b.count), reset: resetSec };
}

// Central per-route limits (requests per minute).
export const RATE_LIMITS: Record<string, { limit: number; windowMs: number }> = {
  'admin.login': { limit: 10, windowMs: 60_000 },
  'orders.create': { limit: 20, windowMs: 60_000 },
  'orders.query': { limit: 60, windowMs: 60_000 },
  'payments.create': { limit: 30, windowMs: 60_000 },
};

function ipOf(req: Request): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    req.headers.get('x-real-ip') ??
    'unknown'
  );
}

/**
 * Throw a 429 AppError (carrying rate-limit metadata in details) if the caller
 * exceeds the limit. `limit`/`windowMs` fall back to the central RATE_LIMITS config.
 */
export function enforceRateLimit(req: Request, name: string, limit?: number, windowMs?: number): void {
  const cfg = RATE_LIMITS[name];
  const lim = limit ?? cfg?.limit ?? 60;
  const win = windowMs ?? cfg?.windowMs ?? 60_000;
  const r = rateLimit(`${name}:${ipOf(req)}`, lim, win);
  if (!r.ok) {
    throw new AppError('RATE_LIMITED', '请求过于频繁，请稍后再试', 429, {
      retryAfter: r.retryAfter,
      limit: r.limit,
      remaining: r.remaining,
      reset: r.reset,
    });
  }
}

// Opportunistic cleanup so the map doesn't grow unbounded.
let lastSweep = 0;
export function sweepExpired(now = Date.now()): void {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [k, v] of buckets) if (v.reset <= now) buckets.delete(k);
}
