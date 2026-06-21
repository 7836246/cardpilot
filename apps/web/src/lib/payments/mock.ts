import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../env';
import type { PaymentProvider, WebhookResult } from './provider';

// A self-contained provider for local dev / demos. It "succeeds" when the buyer
// clicks the simulate button, which posts a signed event to the real webhook.

function sign(body: string): string {
  return createHmac('sha256', env.sessionSecret).update(body).digest('hex');
}

/** Sign a mock event body (used by the simulate-completion endpoint). */
export function signMockEvent(body: string): string {
  return sign(body);
}

export const mockProvider: PaymentProvider = {
  name: 'mock',

  async createPayment(_input, paymentId) {
    return { providerRef: `mock_${paymentId}`, payUrl: `/pay/${paymentId}` };
  },

  parseWebhook(rawBody, signature): WebhookResult {
    const fail = (reason: string): WebhookResult => ({ ok: false, eventId: '', orderId: '', status: 'failed', reason });
    if (!signature) return fail('缺少签名');
    const expected = sign(rawBody);
    const a = Buffer.from(signature);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return fail('签名无效');
    let data: { eventId?: string; orderId?: string; status?: string };
    try {
      data = JSON.parse(rawBody);
    } catch {
      return fail('载荷不是合法 JSON');
    }
    if (!data.eventId || !data.orderId) return fail('缺少 eventId/orderId');
    return {
      ok: true,
      eventId: data.eventId,
      orderId: data.orderId,
      status: data.status === 'succeeded' ? 'succeeded' : 'failed',
    };
  },
};
