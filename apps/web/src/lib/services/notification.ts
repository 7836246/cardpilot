import { prisma, Prisma } from '@cardpilot/db';
import { env } from '../env';
import { getSettings } from './settings';
import { sendEmailMock, sendWebhook } from '../notifications/transport';

/**
 * Notify the buyer (email, mock) and the merchant (outbound webhook) that an
 * order was delivered. Idempotent: only fires once per order.
 */
export async function notifyOrderDelivered(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order || order.status !== 'delivered') return;

  // idempotency guard — skip if we already created notifications for this order
  const already = await prisma.notification.count({ where: { orderId, type: 'order_delivered' } });
  if (already > 0) return;

  const settings = await getSettings();
  const targets: { channel: 'email' | 'webhook'; target: string }[] = [];
  if (order.email) targets.push({ channel: 'email', target: order.email });
  if (settings.merchantWebhookUrl) targets.push({ channel: 'webhook', target: settings.merchantWebhookUrl });

  const payload = {
    type: 'order.delivered',
    orderNo: order.orderNo,
    orderId: order.id,
    totalCents: order.totalCents,
    currency: order.currency,
  };

  for (const t of targets) {
    const n = await prisma.notification.create({
      data: {
        orderId,
        channel: t.channel,
        target: t.target,
        type: 'order_delivered',
        status: 'pending',
        payload: payload as Prisma.InputJsonValue,
      },
    });
    try {
      if (t.channel === 'email') {
        const url = `${env.appBaseUrl}/order/${order.queryToken}`;
        await sendEmailMock(t.target, `订单 ${order.orderNo} 已发货`, `您的订单已发货，请查看：${url}`);
      } else {
        await sendWebhook(t.target, settings.merchantWebhookSecret ?? '', payload);
      }
      await prisma.notification.update({ where: { id: n.id }, data: { status: 'sent', sentAt: new Date() } });
    } catch (e) {
      await prisma.notification.update({ where: { id: n.id }, data: { status: 'failed', error: String(e) } });
    }
  }
}

export async function listOrderNotifications(orderId: string) {
  return prisma.notification.findMany({ where: { orderId }, orderBy: { createdAt: 'desc' } });
}
