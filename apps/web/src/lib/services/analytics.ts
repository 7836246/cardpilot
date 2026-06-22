import { prisma } from '@cardpilot/db';

export interface DayBucket {
  date: string; // YYYY-MM-DD (local)
  revenueCents: number;
  orderCount: number;
}

function localDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Delivered revenue and order counts bucketed per day over the last `days`. */
export async function revenueTrend(days = 14): Promise<DayBucket[]> {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - (days - 1));

  const orders = await prisma.order.findMany({
    where: { status: 'delivered', deliveredAt: { gte: since } },
    select: { deliveredAt: true, totalCents: true },
  });

  const buckets = new Map<string, DayBucket>();
  for (let i = 0; i < days; i++) {
    const d = new Date(since);
    d.setDate(since.getDate() + i);
    buckets.set(localDateKey(d), { date: localDateKey(d), revenueCents: 0, orderCount: 0 });
  }
  for (const o of orders) {
    if (!o.deliveredAt) continue;
    const b = buckets.get(localDateKey(o.deliveredAt));
    if (b) {
      b.revenueCents += o.totalCents;
      b.orderCount += 1;
    }
  }
  return [...buckets.values()];
}

export interface TopProduct {
  productId: string;
  name: string;
  qty: number;
  revenueCents: number;
}

/** Best-selling products (by revenue) among delivered orders over the last `days`. */
export async function topProducts(days = 30, limit = 5): Promise<TopProduct[]> {
  const since = new Date();
  since.setDate(since.getDate() - days);
  const items = await prisma.orderItem.findMany({
    where: { order: { status: 'delivered', deliveredAt: { gte: since } } },
    select: { productId: true, productName: true, quantity: true, unitCents: true },
  });
  const map = new Map<string, TopProduct>();
  for (const it of items) {
    const m = map.get(it.productId) ?? { productId: it.productId, name: it.productName, qty: 0, revenueCents: 0 };
    m.qty += it.quantity;
    m.revenueCents += it.unitCents * it.quantity;
    map.set(it.productId, m);
  }
  return [...map.values()].sort((a, b) => b.revenueCents - a.revenueCents).slice(0, limit);
}
