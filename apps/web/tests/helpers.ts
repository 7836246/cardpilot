import { createProduct } from '../src/lib/services/product';
import { importInventory } from '../src/lib/services/inventory';

export async function seedProduct(
  opts: { priceCents?: number; stock?: number; status?: 'published' | 'draft' } = {},
) {
  const product = await createProduct({
    name: 'Test Product',
    priceCents: opts.priceCents ?? 990,
    status: opts.status ?? 'published',
  });
  if (opts.stock && opts.stock > 0) {
    await importInventory({
      productId: product.id,
      items: Array.from({ length: opts.stock }, (_, i) => `CODE-${String(i + 1).padStart(4, '0')}`),
    });
  }
  return product;
}
