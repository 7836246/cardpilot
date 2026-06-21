import { describe, expect, it } from 'vitest';
import { prisma } from '@cardpilot/db';
import { cancelOrder, createOrder, markOrderPaid, refundOrder } from '../src/lib/services/order';
import { inventorySummary } from '../src/lib/services/inventory';
import { seedProduct } from './helpers';

describe('cancel & refund', () => {
  it('cancels a pending order (idempotent) and refuses non-pending', async () => {
    const p = await seedProduct({ stock: 3 });
    const order = await createOrder({ items: [{ productId: p.id, quantity: 1 }] });
    const c1 = await cancelOrder(order.id);
    expect(c1.status).toBe('cancelled');
    const c2 = await cancelOrder(order.id); // idempotent
    expect(c2.status).toBe('cancelled');

    const paid = await createOrder({ items: [{ productId: p.id, quantity: 1 }] });
    await markOrderPaid(paid.id);
    await expect(cancelOrder(paid.id)).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });

  it('refunds a delivered order; delivered items become refunded, not available', async () => {
    const p = await seedProduct({ stock: 3 });
    const order = await createOrder({ items: [{ productId: p.id, quantity: 2 }] });
    await markOrderPaid(order.id);

    const before = await inventorySummary(p.id);
    expect(before).toMatchObject({ available: 1, delivered: 2 });

    const r = await refundOrder(order.id);
    expect(r.status).toBe('refunded');

    const after = await inventorySummary(p.id);
    expect(after.available).toBe(1); // NOT returned to available
    expect(after.delivered).toBe(0);
    expect(after.refunded).toBe(2);

    // idempotent
    const r2 = await refundOrder(order.id);
    expect(r2.status).toBe('refunded');

    const pay = await prisma.payment.findMany({ where: { orderId: order.id } });
    // (no payment created in this path, but refund must not crash)
    expect(Array.isArray(pay)).toBe(true);
  });
});
