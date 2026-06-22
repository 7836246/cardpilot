import { prisma } from '@cardpilot/db';
import { Errors } from '../errors';
import { sendWebhook } from '../notifications/transport';

export const WEBHOOK_EVENTS = ['order.delivered', 'order.paid', 'inventory.low_stock'] as const;
export type WebhookEventName = (typeof WEBHOOK_EVENTS)[number];

export async function listSubscriptions() {
  return prisma.webhookSubscription.findMany({ orderBy: { createdAt: 'desc' } });
}

export async function createSubscription(url: string, events: string[], secret?: string) {
  if (!/^https?:\/\//.test(url.trim())) throw Errors.validation('请填写合法的 http(s) URL');
  const valid = events.filter((e) => (WEBHOOK_EVENTS as readonly string[]).includes(e));
  if (valid.length === 0) throw Errors.validation('请至少选择一个事件');
  return prisma.webhookSubscription.create({
    data: { url: url.trim(), events: valid, secret: secret?.trim() || null },
  });
}

export async function setSubscriptionActive(id: string, active: boolean) {
  return prisma.webhookSubscription.update({ where: { id }, data: { active } });
}

export async function recentDeliveries(take = 50) {
  return prisma.webhookDelivery.findMany({
    orderBy: { createdAt: 'desc' },
    take,
    include: { subscription: { select: { url: true } } },
  });
}

/**
 * Deliver an event to all active subscriptions that listen for it, recording
 * each attempt. Never throws — notification flows must not break on a bad hook.
 */
export async function dispatchEvent(
  event: WebhookEventName,
  payload: Record<string, unknown>,
): Promise<{ delivered: number; failed: number }> {
  const subs = await prisma.webhookSubscription.findMany({
    where: { active: true, events: { has: event } },
  });
  let delivered = 0;
  let failed = 0;
  for (const sub of subs) {
    const log = await prisma.webhookDelivery.create({
      data: { subscriptionId: sub.id, event, status: 'pending' },
    });
    try {
      await sendWebhook(sub.url, sub.secret ?? '', { event, ...payload });
      await prisma.webhookDelivery.update({ where: { id: log.id }, data: { status: 'success', statusCode: 200 } });
      delivered++;
    } catch (e) {
      await prisma.webhookDelivery.update({ where: { id: log.id }, data: { status: 'failed', error: String(e) } });
      failed++;
    }
  }
  return { delivered, failed };
}
