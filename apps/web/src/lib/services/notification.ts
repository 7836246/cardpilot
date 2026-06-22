import { prisma, Prisma } from '@cardpilot/db';
import { env } from '../env';
import { getSettings } from './settings';
import { sendEmail, sendWebhook } from '../notifications/transport';
import { dispatchEvent } from './webhooks';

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
        await sendEmail(t.target, `订单 ${order.orderNo} 已发货`, `您的订单已发货，请查看：${url}`);
      } else {
        await sendWebhook(t.target, settings.merchantWebhookSecret ?? '', payload);
      }
      await prisma.notification.update({ where: { id: n.id }, data: { status: 'sent', sentAt: new Date() } });
    } catch (e) {
      await prisma.notification.update({ where: { id: n.id }, data: { status: 'failed', error: String(e) } });
    }
  }

  // Fan out to registered merchant webhook subscriptions.
  await dispatchEvent('order.delivered', payload).catch((e) => console.error('[webhooks] dispatch failed:', e));
}

/**
 * After a delivery, alert (once) for each product whose available stock just
 * crossed at or below its low-stock threshold.
 */
export async function checkLowStockAfterDelivery(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order || order.status !== 'delivered') return;
  const settings = await getSettings();

  for (const item of order.items) {
    const product = await prisma.product.findUnique({ where: { id: item.productId } });
    if (!product || product.lowStockThreshold <= 0) continue;
    const available = await prisma.inventoryItem.count({
      where: { productId: product.id, status: 'available' },
    });
    const previous = available + item.quantity; // stock before this delivery line
    const justCrossed = available <= product.lowStockThreshold && previous > product.lowStockThreshold;
    if (!justCrossed) continue;

    const useWebhook = Boolean(settings.merchantWebhookUrl);
    const target = settings.merchantWebhookUrl || settings.contactEmail || 'log';
    const payload = {
      type: 'inventory.low_stock',
      productId: product.id,
      productName: product.name,
      available,
      threshold: product.lowStockThreshold,
    };
    const n = await prisma.notification.create({
      data: {
        orderId,
        channel: useWebhook ? 'webhook' : 'email',
        target,
        type: 'low_stock',
        status: 'pending',
        payload: payload as Prisma.InputJsonValue,
      },
    });
    try {
      if (useWebhook) {
        await sendWebhook(settings.merchantWebhookUrl!, settings.merchantWebhookSecret ?? '', payload);
      } else {
        await sendEmail(
          target,
          `库存预警：${product.name}`,
          `商品「${product.name}」可用库存 ${available}，已达到预警阈值 ${product.lowStockThreshold}，请尽快补货。`,
        );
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
