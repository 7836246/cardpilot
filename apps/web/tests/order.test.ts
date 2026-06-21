import { describe, expect, it } from 'vitest';
import { createOrder, markOrderPaid } from '../src/lib/services/order';
import { inventorySummary } from '../src/lib/services/inventory';
import { seedProduct } from './helpers';

describe('order + delivery', () => {
  it('computes total server-side and auto-delivers on payment', async () => {
    const p = await seedProduct({ priceCents: 990, stock: 5 });
    const order = await createOrder({ items: [{ productId: p.id, quantity: 2 }] });
    expect(order.totalCents).toBe(1980); // server price, not client input

    const delivery = await markOrderPaid(order.id);
    expect(delivery.itemIds).toHaveLength(2);

    const sum = await inventorySummary(p.id);
    expect(sum.available).toBe(3);
    expect(sum.delivered).toBe(2);
  });

  it('is idempotent: paying twice never double-delivers', async () => {
    const p = await seedProduct({ stock: 5 });
    const order = await createOrder({ items: [{ productId: p.id, quantity: 2 }] });

    const d1 = await markOrderPaid(order.id);
    const d2 = await markOrderPaid(order.id);
    expect(d2.id).toBe(d1.id); // same delivery row

    const sum = await inventorySummary(p.id);
    expect(sum.available).toBe(3);
    expect(sum.delivered).toBe(2);
  });

  it('rejects orders that exceed available stock', async () => {
    const p = await seedProduct({ stock: 1 });
    await expect(createOrder({ items: [{ productId: p.id, quantity: 2 }] })).rejects.toMatchObject({
      code: 'INVENTORY_NOT_ENOUGH',
    });
  });

  it('refuses to order an unpublished product', async () => {
    const p = await seedProduct({ stock: 3, status: 'draft' });
    await expect(createOrder({ items: [{ productId: p.id, quantity: 1 }] })).rejects.toMatchObject({
      code: 'INVALID_STATE',
    });
  });

  it('never allocates the same inventory item to two concurrent payments', async () => {
    const p = await seedProduct({ stock: 1 });
    // Both orders are created while 1 item is still available...
    const o1 = await createOrder({ items: [{ productId: p.id, quantity: 1 }] });
    const o2 = await createOrder({ items: [{ productId: p.id, quantity: 1 }] });

    // ...but only one can actually be delivered (FOR UPDATE SKIP LOCKED).
    const results = await Promise.allSettled([markOrderPaid(o1.id), markOrderPaid(o2.id)]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled').length;
    const rejected = results.filter((r) => r.status === 'rejected').length;
    expect(fulfilled).toBe(1);
    expect(rejected).toBe(1);

    const sum = await inventorySummary(p.id);
    expect(sum.delivered).toBe(1);
    expect(sum.available).toBe(0);
  });
});
