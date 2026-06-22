import { describe, expect, it } from 'vitest';
import { createCategory, publishedByCategory } from '../src/lib/services/category';
import { createProduct, updateProduct } from '../src/lib/services/product';
import { seedProduct } from './helpers';

describe('product categories', () => {
  it('groups published products by category with uncategorized last', async () => {
    const cat = await createCategory('游戏点卡');
    const inCat = await createProduct({ name: 'Steam 卡', priceCents: 5000, status: 'published' });
    await updateProduct(inCat.id, { categoryId: cat.id });
    await seedProduct({ stock: 2 }); // uncategorized, published

    const groups = await publishedByCategory();
    expect(groups).toHaveLength(2);
    expect(groups[0]!.category?.name).toBe('游戏点卡');
    expect(groups[groups.length - 1]!.category).toBeNull();
  });

  it('rejects an empty category name', async () => {
    await expect(createCategory('  ')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });
});
