import { prisma } from '@cardpilot/db';
import { Errors } from '../errors';
import { slugify } from '../ids';

export async function listCategories() {
  return prisma.category.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
}

export async function createCategory(name: string, sortOrder = 0) {
  if (!name.trim()) throw Errors.validation('请填写分类名称');
  let slug = slugify(name);
  for (let i = 0; i < 50; i++) {
    if (!(await prisma.category.findUnique({ where: { slug } }))) break;
    slug = `${slugify(name)}-${i + 2}`;
  }
  return prisma.category.create({ data: { name: name.trim(), slug, sortOrder } });
}

export interface GroupedProducts {
  category: { id: string; name: string } | null;
  products: { id: string; name: string; slug: string; priceCents: number; currency: string; availableStock: number }[];
}

/** Published products grouped by category (uncategorized last). */
export async function publishedByCategory(): Promise<GroupedProducts[]> {
  const categories = await listCategories();
  const products = await prisma.product.findMany({
    where: { status: 'published' },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
  });
  const stock = await prisma.inventoryItem.groupBy({
    by: ['productId'],
    where: { productId: { in: products.map((p) => p.id) }, status: 'available' },
    _count: { _all: true },
  });
  const stockMap = new Map(stock.map((s) => [s.productId, s._count._all]));
  const dto = (p: (typeof products)[number]) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    priceCents: p.priceCents,
    currency: p.currency,
    availableStock: stockMap.get(p.id) ?? 0,
  });

  const groups: GroupedProducts[] = [];
  for (const c of categories) {
    const items = products.filter((p) => p.categoryId === c.id);
    if (items.length) groups.push({ category: { id: c.id, name: c.name }, products: items.map(dto) });
  }
  const uncategorized = products.filter((p) => !p.categoryId);
  if (uncategorized.length) groups.push({ category: null, products: uncategorized.map(dto) });
  return groups;
}
