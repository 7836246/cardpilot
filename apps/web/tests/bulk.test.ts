import { describe, expect, it } from 'vitest';
import { bulkSetStatus, createProduct, listProducts } from '../src/lib/services/product';
import { invalidateAvailable, inventorySummary } from '../src/lib/services/inventory';
import { seedProduct } from './helpers';

describe('bulk operations', () => {
  it('bulk publishes selected products', async () => {
    const a = await createProduct({ name: 'A', priceCents: 100 });
    const b = await createProduct({ name: 'B', priceCents: 100 });
    const n = await bulkSetStatus([a.id, b.id], 'publish');
    expect(n).toBe(2);
    const published = await listProducts({ status: 'published' });
    const ids = published.map((p) => p.id);
    expect(ids).toContain(a.id);
    expect(ids).toContain(b.id);
  });

  it('invalidates all available inventory for a product', async () => {
    const p = await seedProduct({ stock: 4 });
    const r = await invalidateAvailable(p.id);
    expect(r.invalidated).toBe(4);
    const sum = await inventorySummary(p.id);
    expect(sum.available).toBe(0);
    expect(sum.invalid).toBe(4);
  });

  it('rejects bulk with no ids', async () => {
    await expect(bulkSetStatus([], 'publish')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });
});
