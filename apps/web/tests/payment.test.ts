import { describe, expect, it } from 'vitest';
import { createOrder } from '../src/lib/services/order';
import { createPayment, handleWebhook } from '../src/lib/services/payment';
import { signMockEvent } from '../src/lib/payments/mock';
import { inventorySummary } from '../src/lib/services/inventory';
import { seedProduct } from './helpers';

function event(orderId: string, eventId: string, status = 'succeeded') {
  const body = JSON.stringify({ eventId, orderId, status });
  return { body, sig: signMockEvent(body) };
}

describe('payments', () => {
  it('creates a pending payment intent with a pay URL', async () => {
    const p = await seedProduct({ stock: 3 });
    const order = await createOrder({ items: [{ productId: p.id, quantity: 1 }] });
    const pay = await createPayment(order.id, 'mock');
    expect(pay.status).toBe('pending');
    expect(pay.payUrl).toContain(pay.paymentId);
  });

  it('webhook success delivers the order; replay is idempotent', async () => {
    const p = await seedProduct({ stock: 3 });
    const order = await createOrder({ items: [{ productId: p.id, quantity: 2 }] });
    await createPayment(order.id, 'mock');

    const { body, sig } = event(order.id, 'evt_1');
    const r1 = await handleWebhook('mock', body, sig);
    expect(r1).toMatchObject({ duplicate: false, status: 'succeeded' });

    const r2 = await handleWebhook('mock', body, sig); // exact replay
    expect(r2.duplicate).toBe(true);

    const sum = await inventorySummary(p.id);
    expect(sum.delivered).toBe(2);
    expect(sum.available).toBe(1);
  });

  it('rejects a webhook with a bad signature', async () => {
    const p = await seedProduct({ stock: 1 });
    const order = await createOrder({ items: [{ productId: p.id, quantity: 1 }] });
    const body = JSON.stringify({ eventId: 'x', orderId: order.id, status: 'succeeded' });
    await expect(handleWebhook('mock', body, 'bad-signature')).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
  });
});
