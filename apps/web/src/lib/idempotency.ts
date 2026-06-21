import { NextResponse } from 'next/server';
import { prisma, Prisma } from '@cardpilot/db';

export interface HandlerResult {
  status: number;
  body: Record<string, unknown>;
}

/**
 * Wrap a mutating handler with optional idempotency.
 *
 * If the client sends an `Idempotency-Key` header, the first response is
 * persisted and replayed verbatim on retries — so a retried "create order" or
 * "mark paid" never produces a second effect.
 */
export async function withIdempotency(
  req: Request,
  path: string,
  run: () => Promise<HandlerResult>,
): Promise<NextResponse> {
  const key = req.headers.get('idempotency-key');
  if (!key) {
    const r = await run();
    return NextResponse.json(r.body, { status: r.status });
  }

  const existing = await prisma.idempotencyKey.findUnique({ where: { key } });
  if (existing) {
    return NextResponse.json(existing.response as object, {
      status: existing.statusCode,
      headers: { 'idempotent-replay': 'true' },
    });
  }

  const r = await run();
  try {
    await prisma.idempotencyKey.create({
      data: {
        key,
        method: req.method,
        path,
        statusCode: r.status,
        response: r.body as Prisma.InputJsonValue,
      },
    });
  } catch (e) {
    // A concurrent request may have inserted the same key first; replay it.
    const raced = await prisma.idempotencyKey.findUnique({ where: { key } });
    if (raced) {
      return NextResponse.json(raced.response as object, {
        status: raced.statusCode,
        headers: { 'idempotent-replay': 'true' },
      });
    }
    console.error('[idempotency] store failed:', e);
  }
  return NextResponse.json(r.body, { status: r.status });
}
