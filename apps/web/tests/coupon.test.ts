import { describe, expect, it } from 'vitest';
import { createCoupon } from '../src/lib/services/coupon';
import { createOrder } from '../src/lib/services/order';
import { seedProduct } from './helpers';

describe('coupons', () => {
  it('applies a percent discount (case-insensitive code)', async () => {
    const p = await seedProduct({ priceCents: 1000, stock: 5 });
    await createCoupon({ code: 'TEN', type: 'percent', value: 10 });
    const order = await createOrder({ items: [{ productId: p.id, quantity: 2 }], couponCode: 'ten' });
    expect(order.discountCents).toBe(200); // 10% of 2000
    expect(order.totalCents).toBe(1800);
    expect(order.couponCode).toBe('TEN');
  });

  it('applies a fixed discount, never dropping total below zero', async () => {
    const p = await seedProduct({ priceCents: 500, stock: 5 });
    await createCoupon({ code: 'OFF99', type: 'fixed', value: 9900 });
    const order = await createOrder({ items: [{ productId: p.id, quantity: 1 }], couponCode: 'OFF99' });
    expect(order.discountCents).toBe(500);
    expect(order.totalCents).toBe(0);
  });

  it('rejects an expired coupon', async () => {
    const p = await seedProduct({ stock: 3 });
    await createCoupon({ code: 'OLD', type: 'percent', value: 10, expiresAt: new Date(Date.now() - 1000) });
    await expect(
      createOrder({ items: [{ productId: p.id, quantity: 1 }], couponCode: 'OLD' }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('enforces max uses', async () => {
    const p = await seedProduct({ stock: 5 });
    await createCoupon({ code: 'ONCE', type: 'percent', value: 50, maxUses: 1 });
    await createOrder({ items: [{ productId: p.id, quantity: 1 }], couponCode: 'ONCE' });
    await expect(
      createOrder({ items: [{ productId: p.id, quantity: 1 }], couponCode: 'ONCE' }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });
});
