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
