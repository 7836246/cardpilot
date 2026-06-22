import { describe, expect, it } from 'vitest';
import { createOrder, markOrderPaid } from '../src/lib/services/order';
import { revenueTrend, topProducts } from '../src/lib/services/analytics';
import { seedProduct } from './helpers';

describe('analytics', () => {
  it('buckets delivered revenue into daily slots', async () => {
    const p = await seedProduct({ priceCents: 1000, stock: 5 });
    const o = await createOrder({ items: [{ productId: p.id, quantity: 2 }] });
    await markOrderPaid(o.id); // delivered now, total 2000

    const trend = await revenueTrend(14);
    expect(trend).toHaveLength(14);
    expect(trend.reduce((s, d) => s + d.revenueCents, 0)).toBe(2000);
    expect(trend[trend.length - 1]!.orderCount).toBe(1); // today
  });

  it('returns zeroed buckets when there is no revenue', async () => {
    const trend = await revenueTrend(7);
    expect(trend).toHaveLength(7);
    expect(trend.every((d) => d.revenueCents === 0)).toBe(true);
  });

  it('ranks top products by revenue among delivered orders', async () => {
    const a = await seedProduct({ priceCents: 1000, stock: 5 });
    const b = await seedProduct({ priceCents: 200, stock: 5 });
    await markOrderPaid((await createOrder({ items: [{ productId: a.id, quantity: 2 }] })).id); // 2000
    await markOrderPaid((await createOrder({ items: [{ productId: b.id, quantity: 1 }] })).id); // 200
    const top = await topProducts(30, 5);
    expect(top[0]!.productId).toBe(a.id);
    expect(top[0]!.revenueCents).toBe(2000);
    expect(top).toHaveLength(2);
  });
});
