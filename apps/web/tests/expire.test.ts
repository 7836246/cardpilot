import { describe, expect, it } from 'vitest';
import { prisma } from '@cardpilot/db';
import { createOrder, expireStaleOrders } from '../src/lib/services/order';
import { seedProduct } from './helpers';

describe('expireStaleOrders', () => {
  it('cancels stale pending orders but leaves fresh ones', async () => {
    const p = await seedProduct({ stock: 5 });
    const stale = await createOrder({ items: [{ productId: p.id, quantity: 1 }] });
    await prisma.order.update({
      where: { id: stale.id },
      data: { createdAt: new Date(Date.now() - 60 * 60_000) }, // 1h ago
    });
    const fresh = await createOrder({ items: [{ productId: p.id, quantity: 1 }] });

    const r = await expireStaleOrders(30);
    expect(r.cancelled).toBe(1);

    expect((await prisma.order.findUniqueOrThrow({ where: { id: stale.id } })).status).toBe('cancelled');
    expect((await prisma.order.findUniqueOrThrow({ where: { id: fresh.id } })).status).toBe('pending');

    // idempotent — running again cancels nothing new
    expect((await expireStaleOrders(30)).cancelled).toBe(0);
  });
});
