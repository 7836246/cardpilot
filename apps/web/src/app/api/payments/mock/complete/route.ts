import { randomUUID } from 'node:crypto';
import { prisma } from '@cardpilot/db';
import { apiError, apiOk, handleError, readJson } from '@/lib/http';
import { signMockEvent } from '@/lib/payments/mock';
import { handleWebhook } from '@/lib/services/payment';

export const dynamic = 'force-dynamic';

/**
 * Dev-only: simulate the buyer completing a mock payment. Builds a signed event
 * and routes it through the REAL webhook handler (so the same code path runs).
 */
export async function POST(req: Request) {
  try {
    const { paymentId, fail } = await readJson<{ paymentId: string; fail?: boolean }>(req);
    const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment) return apiError('NOT_FOUND', '支付单不存在', 404);

    const body = JSON.stringify({
      eventId: `evt_${randomUUID()}`,
      orderId: payment.orderId,
      paymentId: payment.id,
      status: fail ? 'failed' : 'succeeded',
    });
    const signature = signMockEvent(body);
    const result = await handleWebhook('mock', body, signature);
    return apiOk(result);
  } catch (e) {
    return handleError(e);
  }
}
