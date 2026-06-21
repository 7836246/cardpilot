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
  if (e instanceof AppError) return apiError(e.code, e.message, e.httpStatus, e.details);
  console.error('[api] unhandled error:', e);
  return apiError('INTERNAL_ERROR', '服务器内部错误', 500);
}

/** Parse a JSON body, throwing a clean validation error on malformed input. */
export async function readJson<T = unknown>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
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
