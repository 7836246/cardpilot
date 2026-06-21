import { describe, expect, it } from 'vitest';
import { createOrder, markOrderPaid } from '../src/lib/services/order';
import { listOrderNotifications } from '../src/lib/services/notification';
import { createProduct } from '../src/lib/services/product';
import { importInventory } from '../src/lib/services/inventory';
import { seedProduct } from './helpers';

describe('delivery notifications', () => {
  it('creates an email notification on delivery and is idempotent', async () => {
    const p = await seedProduct({ stock: 3 });
    const order = await createOrder({
      items: [{ productId: p.id, quantity: 1 }],
      email: 'buyer@example.com',
    });

    await markOrderPaid(order.id);
    const first = await listOrderNotifications(order.id);
    expect(first).toHaveLength(1);
    expect(first[0]!.channel).toBe('email');
    expect(first[0]!.status).toBe('sent');

    // paying again must not create duplicate notifications
    await markOrderPaid(order.id);
    const second = await listOrderNotifications(order.id);
    expect(second).toHaveLength(1);
  });

  it('sends no notification when the order has no email and no merchant webhook', async () => {
    const p = await seedProduct({ stock: 3 });
    const order = await createOrder({ items: [{ productId: p.id, quantity: 1 }] });
    await markOrderPaid(order.id);
    expect(await listOrderNotifications(order.id)).toHaveLength(0);
  });

  it('fires a low-stock alert when available crosses the threshold', async () => {
    const product = await createProduct({ name: 'LS', priceCents: 100, status: 'published', lowStockThreshold: 2 });
    await importInventory({ productId: product.id, items: ['L1', 'L2', 'L3'] });
    const order = await createOrder({ items: [{ productId: product.id, quantity: 1 }] });
    await markOrderPaid(order.id); // available 3 → 2, crosses to ≤ threshold
    const notes = await listOrderNotifications(order.id);
    expect(notes.some((n) => n.type === 'low_stock')).toBe(true);
  });
});
