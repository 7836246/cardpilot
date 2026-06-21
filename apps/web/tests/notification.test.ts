import { describe, expect, it } from 'vitest';
import { createOrder, markOrderPaid } from '../src/lib/services/order';
import { listOrderNotifications } from '../src/lib/services/notification';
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
});
