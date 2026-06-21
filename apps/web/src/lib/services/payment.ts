import { prisma, Prisma } from '@cardpilot/db';
import { Errors } from '../errors';
import { getProvider } from '../payments/registry';
import { markOrderPaid } from './order';

export interface CreatePaymentResult {
  paymentId: string;
  payUrl: string;
  status: 'pending';
}

export async function createPayment(orderId: string, providerName: string): Promise<CreatePaymentResult> {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw Errors.notFound('订单不存在');
  if (order.status !== 'pending') throw Errors.invalidState(`订单状态 ${order.status} 无需支付`);

  const provider = getProvider(providerName);
  const payment = await prisma.payment.create({
    data: {
      orderId,
      provider: providerName,
      amountCents: order.totalCents,
      currency: order.currency,
      status: 'pending',
    },
  });
  const r = await provider.createPayment(
    { orderId, amountCents: order.totalCents, currency: order.currency },
    payment.id,
  );
  await prisma.payment.update({ where: { id: payment.id }, data: { providerRef: r.providerRef } });
  return { paymentId: payment.id, payUrl: r.payUrl, status: 'pending' };
}

export interface WebhookOutcome {
  duplicate: boolean;
  status?: 'succeeded' | 'failed' | 'ignored';
}

/**
 * Process a provider webhook. Idempotent: the (provider, eventId) unique
 * constraint means a replayed event is a no-op. On success it marks the order
 * paid (which itself idempotently delivers inventory).
 */
export async function handleWebhook(
  providerName: string,
  rawBody: string,
  signature: string | null,
): Promise<WebhookOutcome> {
  const provider = getProvider(providerName);
  const evt = provider.parseWebhook(rawBody, signature);
  if (!evt.ok) throw Errors.validation(`webhook 验签失败：${evt.reason ?? ''}`);

  let payload: Prisma.InputJsonValue;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    payload = { raw: rawBody };
  }

  // Record the event; a duplicate (provider, eventId) throws → already handled.
  try {
    await prisma.webhookEvent.create({
      data: { provider: providerName, eventId: evt.eventId, type: 'payment', payload },
    });
  } catch {
    return { duplicate: true };
  }

  if (evt.status === 'succeeded') {
    await markOrderPaid(evt.orderId);
    await prisma.payment.updateMany({
      where: { orderId: evt.orderId, status: 'pending' },
      data: { status: 'succeeded', rawCallback: payload },
    });
  } else if (evt.status === 'failed') {
    await prisma.payment.updateMany({
      where: { orderId: evt.orderId, status: 'pending' },
      data: { status: 'failed', rawCallback: payload },
    });
  }
  // status 'ignored' → recorded for idempotency/audit, but no state change.
  await prisma.webhookEvent.updateMany({
    where: { provider: providerName, eventId: evt.eventId },
    data: { processed: true },
  });
  return { duplicate: false, status: evt.status };
}
