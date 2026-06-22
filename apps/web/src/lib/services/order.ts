import { prisma, Prisma, decryptPayload, type Delivery, type Order, type OrderStatus } from '@cardpilot/db';
import { Errors } from '../errors';
import { genOrderNo, genQueryToken } from '../ids';
import { checkLowStockAfterDelivery, notifyOrderDelivered } from './notification';
import { validateCoupon } from './coupon';

export interface CreateOrderInput {
  items: { productId: string; quantity?: number }[];
  email?: string;
  couponCode?: string;
}

export async function createOrder(input: CreateOrderInput) {
  if (!input.items?.length) throw Errors.validation('订单至少包含一个商品');

  // Resolve products and validate they are sellable. Prices come from the
  // server, never from the client.
  const resolved = await Promise.all(
    input.items.map(async (line) => {
      const qty = line.quantity ?? 1;
      if (!Number.isInteger(qty) || qty < 1) throw Errors.validation('数量必须为正整数');
      const product = await prisma.product.findUnique({ where: { id: line.productId } });
      if (!product) throw Errors.notFound(`商品不存在: ${line.productId}`);
      if (product.status !== 'published') {
        throw Errors.invalidState(`商品未上架，无法下单: ${product.name}`);
      }
      const available = await prisma.inventoryItem.count({
        where: { productId: product.id, status: 'available' },
      });
      if (available < qty) throw Errors.inventoryNotEnough(product.id, available, qty);
      return { product, qty };
    }),
  );

  const subtotalCents = resolved.reduce((sum, r) => sum + r.product.priceCents * r.qty, 0);
  const currency = resolved[0]!.product.currency;

  let discountCents = 0;
  let couponCode: string | null = null;
  let couponId: string | null = null;
  if (input.couponCode?.trim()) {
    const v = await validateCoupon(input.couponCode, subtotalCents);
    discountCents = v.discountCents;
    couponCode = v.coupon.code;
    couponId = v.coupon.id;
  }
  const totalCents = Math.max(0, subtotalCents - discountCents);

  const order = await prisma.$transaction(async (tx) => {
    if (couponId) {
      // Increment then verify — if this pushed us over maxUses, roll back.
      const c = await tx.coupon.update({ where: { id: couponId }, data: { usedCount: { increment: 1 } } });
      if (c.maxUses !== null && c.usedCount > c.maxUses) throw Errors.validation('优惠码已用完');
    }
    return tx.order.create({
      data: {
        orderNo: genOrderNo(),
        email: input.email ?? null,
        status: 'pending',
        totalCents,
        discountCents,
        couponCode,
        currency,
        queryToken: genQueryToken(),
        items: {
          create: resolved.map((r) => ({
            productId: r.product.id,
            productName: r.product.name,
            unitCents: r.product.priceCents,
            quantity: r.qty,
          })),
        },
      },
      include: { items: true },
    });
  });
  return order;
}

/**
 * Mark an order paid and trigger delivery. Idempotent: calling it again on an
 * already-paid/delivered order does NOT deliver twice.
 */
export async function markOrderPaid(orderId: string): Promise<Delivery> {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw Errors.notFound('订单不存在');

  const PAID_OR_BEYOND: OrderStatus[] = ['paid', 'delivering', 'delivered'];
  if (order.status === 'pending') {
    await prisma.order.update({
      where: { id: order.id },
      data: { status: 'paid', paidAt: new Date() },
    });
  } else if (!PAID_OR_BEYOND.includes(order.status)) {
    throw Errors.invalidState(`订单状态 ${order.status} 不能标记为已支付`);
  }

  const delivery = await reserveAndDeliver(order.id);
  // Fire-and-forget notifications (idempotent); never block delivery on them.
  await notifyOrderDelivered(order.id).catch((e) => console.error('[notify] failed:', e));
  await checkLowStockAfterDelivery(order.id).catch((e) => console.error('[low-stock] failed:', e));
  return delivery;
}

/**
 * Atomically reserve inventory and create the delivery for a paid order.
 *
 * Concurrency safety:
 *  - SELECT ... FOR UPDATE SKIP LOCKED ensures two concurrent deliveries never
 *    grab the same inventory row.
 *  - Delivery.orderId is UNIQUE, so at most one delivery row can exist per order.
 *  - The early return on an existing delivery makes the whole call idempotent.
 */
export async function reserveAndDeliver(orderId: string): Promise<Delivery> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true, delivery: true },
    });
    if (!order) throw Errors.notFound('订单不存在');
    if (order.delivery) return order.delivery; // already delivered — idempotent
    if (order.status !== 'paid' && order.status !== 'delivering') {
      throw Errors.invalidState(`订单状态 ${order.status} 不能发货`);
    }

    await tx.order.update({ where: { id: order.id }, data: { status: 'delivering' } });

    const deliveredItemIds: string[] = [];
    for (const line of order.items) {
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM inventory_items
        WHERE "productId" = ${line.productId} AND status = 'available'
        ORDER BY "createdAt" ASC
        FOR UPDATE SKIP LOCKED
        LIMIT ${line.quantity}
      `;
      if (rows.length < line.quantity) {
        throw Errors.inventoryNotEnough(line.productId, rows.length, line.quantity);
      }
      const ids = rows.map((r) => r.id);
      await tx.inventoryItem.updateMany({
        where: { id: { in: ids } },
        data: { status: 'delivered', orderId: order.id, deliveredAt: new Date() },
      });
      deliveredItemIds.push(...ids);
    }

    const delivery = await tx.delivery.create({
      data: { orderId: order.id, status: 'success', itemIds: deliveredItemIds },
    });
    await tx.order.update({
      where: { id: order.id },
      data: { status: 'delivered', deliveredAt: new Date() },
    });
    return delivery;
  });
}

/**
 * Auto-cancel unpaid orders older than `olderThanMinutes`. Idempotent (only
 * touches pending orders). Safe to run repeatedly on a cron.
 */
export async function expireStaleOrders(olderThanMinutes = 30): Promise<{ cancelled: number }> {
  const cutoff = new Date(Date.now() - olderThanMinutes * 60_000);
  const res = await prisma.order.updateMany({
    where: { status: 'pending', createdAt: { lt: cutoff } },
    data: { status: 'cancelled' },
  });
  return { cancelled: res.count };
}

/** Cancel a still-unpaid order. Idempotent. */
export async function cancelOrder(orderId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw Errors.notFound('订单不存在');
  if (order.status === 'cancelled') return order;
  if (order.status !== 'pending') throw Errors.invalidState('只能取消待支付订单');
  return prisma.order.update({ where: { id: orderId }, data: { status: 'cancelled' } });
}

/**
 * Refund a paid/delivered order. Delivered inventory items are marked `refunded`
 * — NOT returned to `available`, since their secrets were already revealed to the
 * buyer and must never be resold. Idempotent.
 */
export async function refundOrder(orderId: string) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw Errors.notFound('订单不存在');
    if (order.status === 'refunded') return order;
    if (order.status !== 'delivered' && order.status !== 'paid') {
      throw Errors.invalidState('只能退款已支付或已发货的订单');
    }
    await tx.inventoryItem.updateMany({
      where: { orderId, status: 'delivered' },
      data: { status: 'refunded' },
    });
    await tx.payment.updateMany({
      where: { orderId, status: 'succeeded' },
      data: { status: 'refunded' },
    });
    return tx.order.update({ where: { id: orderId }, data: { status: 'refunded' } });
  });
}

export async function addOrderNote(orderId: string, body: string) {
  if (!body.trim()) throw Errors.validation('备注不能为空');
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw Errors.notFound('订单不存在');
  return prisma.orderNote.create({ data: { orderId, body: body.trim() } });
}

export async function listOrderNotes(orderId: string) {
  return prisma.orderNote.findMany({ where: { orderId }, orderBy: { createdAt: 'desc' } });
}

export async function getOrder(idOrNo: string) {
  const order = await prisma.order.findFirst({
    where: { OR: [{ id: idOrNo }, { orderNo: idOrNo }] },
    include: { items: true, delivery: true },
  });
  if (!order) throw Errors.notFound('订单不存在');
  return order;
}

export interface ListOrdersOpts {
  status?: OrderStatus;
  search?: string;
  skip?: number;
  take?: number;
}

function orderWhere(opts: ListOrdersOpts): Prisma.OrderWhereInput {
  const where: Prisma.OrderWhereInput = {};
  if (opts.status) where.status = opts.status;
  if (opts.search?.trim()) {
    where.OR = [
      { orderNo: { contains: opts.search.trim(), mode: 'insensitive' } },
      { email: { contains: opts.search.trim(), mode: 'insensitive' } },
    ];
  }
  return where;
}

export async function listOrders(opts: ListOrdersOpts = {}) {
  return prisma.order.findMany({
    where: orderWhere(opts),
    orderBy: { createdAt: 'desc' },
    skip: opts.skip,
    take: opts.take ?? 100,
    include: { items: true, delivery: true },
  });
}

export async function countOrders(opts: ListOrdersOpts = {}): Promise<number> {
  return prisma.order.count({ where: orderWhere(opts) });
}

export interface RevealedDelivery {
  orderNo: string;
  status: OrderStatus;
  items: { id: string; payload: string }[];
}

/**
 * Reveal decrypted delivered payloads. ONLY for: the buyer holding the order's
 * queryToken, or an authenticated admin. Never exposed to read-only MCP tools.
 */
export async function revealDeliveredPayloads(order: {
  id: string;
  orderNo: string;
  status: OrderStatus;
}): Promise<RevealedDelivery> {
  const items = await prisma.inventoryItem.findMany({
    where: { orderId: order.id, status: 'delivered' },
    orderBy: { deliveredAt: 'asc' },
  });
  return {
    orderNo: order.orderNo,
    status: order.status,
    items: items.map((it) => ({ id: it.id, payload: decryptPayload(it.payloadEnc) })),
  };
}

export async function getOrderByQueryToken(token: string) {
  const order = await prisma.order.findUnique({
    where: { queryToken: token },
    include: { items: true, delivery: true },
  });
  if (!order) throw Errors.notFound('订单不存在或查询令牌无效');
  return order;
}
