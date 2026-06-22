import { describe, expect, it } from 'vitest';
import { addOrderNote, createOrder, listOrderNotes } from '../src/lib/services/order';
import { seedProduct } from './helpers';

describe('order notes', () => {
  it('adds and lists notes (newest first)', async () => {
    const p = await seedProduct({ stock: 3 });
    const order = await createOrder({ items: [{ productId: p.id, quantity: 1 }] });
    await addOrderNote(order.id, '客户要求改邮箱');
    await addOrderNote(order.id, '已联系客户');
    const notes = await listOrderNotes(order.id);
    expect(notes).toHaveLength(2);
    expect(notes[0]!.body).toBe('已联系客户'); // newest first
  });

  it('rejects an empty note', async () => {
    const p = await seedProduct({ stock: 1 });
    const order = await createOrder({ items: [{ productId: p.id, quantity: 1 }] });
    await expect(addOrderNote(order.id, '   ')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });
});
