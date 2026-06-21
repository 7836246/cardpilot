import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../env';
import type { PaymentProvider, WebhookResult } from './provider';

// Stripe provider via the raw HTTP API (no SDK dependency). Enabled only when
// STRIPE_SECRET_KEY is set. Delivery still happens via the verified webhook.

function secretKey(): string {
  return process.env.STRIPE_SECRET_KEY ?? '';
}
function webhookSecret(): string {
  return process.env.STRIPE_WEBHOOK_SECRET ?? '';
}

/** Verify a Stripe-Signature header ("t=...,v1=..."). */
export function verifyStripeSignature(payload: string, header: string, secret: string): boolean {
  const parts: Record<string, string> = {};
  for (const kv of header.split(',')) {
    const i = kv.indexOf('=');
    if (i > 0) parts[kv.slice(0, i).trim()] = kv.slice(i + 1).trim();
  }
  const t = parts['t'];
  const v1 = parts['v1'];
  if (!t || !v1) return false;
  const expected = createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(v1);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const stripeProvider: PaymentProvider = {
  name: 'stripe',

  async createPayment(input, paymentId) {
    const base = env.appBaseUrl;
    const form = new URLSearchParams();
    form.set('mode', 'payment');
    form.set('success_url', `${base}/pay/${paymentId}`);
    form.set('cancel_url', `${base}/pay/${paymentId}?cancelled=1`);
    form.set('client_reference_id', input.orderId);
    form.set('metadata[orderId]', input.orderId);
    form.set('metadata[paymentId]', paymentId);
    form.set('line_items[0][quantity]', '1');
    form.set('line_items[0][price_data][currency]', input.currency.toLowerCase());
    form.set('line_items[0][price_data][unit_amount]', String(input.amountCents));
    form.set('line_items[0][price_data][product_data][name]', 'CardPilot 订单');

    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${secretKey()}`,
        'content-type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });
    const data = (await res.json()) as { id?: string; url?: string; error?: { message?: string } };
    if (!res.ok || !data.id || !data.url) {
      throw new Error(data.error?.message ?? 'Stripe 创建 Checkout 会话失败');
    }
    return { providerRef: data.id, payUrl: data.url };
  },

  parseWebhook(rawBody, signature): WebhookResult {
    const fail = (reason: string): WebhookResult => ({ ok: false, eventId: '', orderId: '', status: 'failed', reason });
    const secret = webhookSecret();
    if (!secret) return fail('未配置 STRIPE_WEBHOOK_SECRET');
    if (!signature || !verifyStripeSignature(rawBody, signature, secret)) return fail('签名无效');

    let event: { id?: string; type?: string; data?: { object?: { metadata?: { orderId?: string }; client_reference_id?: string } } };
    try {
      event = JSON.parse(rawBody);
    } catch {
      return fail('载荷不是合法 JSON');
    }
    const eventId = event.id ?? '';
    if (event.type === 'checkout.session.completed') {
      const obj = event.data?.object;
      const orderId = obj?.metadata?.orderId ?? obj?.client_reference_id ?? '';
      return { ok: true, eventId, orderId, status: 'succeeded' };
    }
    // Acknowledge other event types without acting on them.
    return { ok: true, eventId, orderId: '', status: 'ignored' };
  },
};
