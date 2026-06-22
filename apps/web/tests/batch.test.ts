import { describe, expect, it } from 'vitest';
import { createProduct } from '../src/lib/services/product';
import { importInventory, listBatches } from '../src/lib/services/inventory';

describe('inventory batches', () => {
  it('lists batches with total and remaining-available counts', async () => {
    const p = await createProduct({ name: 'B', priceCents: 100, status: 'published' });
    await importInventory({ productId: p.id, items: ['B1', 'B2', 'B3'], note: '第一批' });
    const batches = await listBatches(p.id);
    expect(batches).toHaveLength(1);
    expect(batches[0]!.total).toBe(3);
    expect(batches[0]!.available).toBe(3);
    expect(batches[0]!.note).toBe('第一批');
  });
});
