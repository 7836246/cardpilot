import { NextResponse } from 'next/server';
import { AppError } from './errors';

export function apiOk<T extends object>(
  data: T,
  init?: { status?: number; headers?: HeadersInit },
): NextResponse {
  return NextResponse.json({ ok: true, ...data }, { status: init?.status ?? 200, headers: init?.headers });
}

export function apiError(
  code: string,
  message: string,
  status = 400,
  details?: unknown,
): NextResponse {
  return NextResponse.json({ ok: false, code, message, details }, { status });
}

export function handleError(e: unknown): NextResponse {
  if (e instanceof AppError) {
    const res = apiError(e.code, e.message, e.httpStatus, e.details);
    if (e.code === 'RATE_LIMITED' && e.details && typeof e.details === 'object') {
      const d = e.details as { retryAfter?: number; limit?: number; remaining?: number; reset?: number };
      if (d.retryAfter != null) res.headers.set('Retry-After', String(d.retryAfter));
      if (d.limit != null) res.headers.set('X-RateLimit-Limit', String(d.limit));
      res.headers.set('X-RateLimit-Remaining', String(d.remaining ?? 0));
      if (d.reset != null) res.headers.set('X-RateLimit-Reset', String(d.reset));
    }
    return res;
  }
  console.error('[api] unhandled error:', e);
  return apiError('INTERNAL_ERROR', '服务器内部错误', 500);
}

const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB

/** Parse a JSON body, with a size cap and clean errors. */
export async function readJson<T = unknown>(req: Request): Promise<T> {
  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > MAX_BODY_BYTES) throw new AppError('PAYLOAD_TOO_LARGE', '请求体过大', 413, { maxBytes: MAX_BODY_BYTES });
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) throw new AppError('PAYLOAD_TOO_LARGE', '请求体过大', 413, { maxBytes: MAX_BODY_BYTES });
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new AppError('VALIDATION_ERROR', '请求体不是合法 JSON', 422);
  }
}

export function clientIp(req: Request): string | null {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    req.headers.get('x-real-ip') ??
    null
  );
}
