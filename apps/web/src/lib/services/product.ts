import { prisma, Prisma, type Product, type ProductStatus, type DeliveryType } from '@cardpilot/db';
import { Errors } from '../errors';
import { slugify } from '../ids';

export interface ProductWithStock extends Product {
  availableStock: number;
}

async function attachStock(products: Product[]): Promise<ProductWithStock[]> {
  if (products.length === 0) return [];
  const grouped = await prisma.inventoryItem.groupBy({
    by: ['productId'],
    where: { productId: { in: products.map((p) => p.id) }, status: 'available' },
    _count: { _all: true },
  });
  const stockMap = new Map(grouped.map((g) => [g.productId, g._count._all]));
  return products.map((p) => ({ ...p, availableStock: stockMap.get(p.id) ?? 0 }));
}

export interface ListProductsOpts {
  status?: ProductStatus;
  publishedOnly?: boolean;
  search?: string;
  skip?: number;
  take?: number;
}

function productWhere(opts: ListProductsOpts): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {};
  if (opts.publishedOnly) where.status = 'published';
  else if (opts.status) where.status = opts.status;
  if (opts.search?.trim()) {
    where.OR = [
      { name: { contains: opts.search.trim(), mode: 'insensitive' } },
      { slug: { contains: opts.search.trim(), mode: 'insensitive' } },
    ];
  }
  return where;
}

export async function listProducts(opts: ListProductsOpts = {}): Promise<ProductWithStock[]> {
  const products = await prisma.product.findMany({
    where: productWhere(opts),
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    skip: opts.skip,
    take: opts.take,
  });
  return attachStock(products);
}

export async function countProducts(opts: ListProductsOpts = {}): Promise<number> {
  return prisma.product.count({ where: productWhere(opts) });
}

/** Non-archived products whose available stock is at or below their threshold. */
export async function listLowStock(): Promise<ProductWithStock[]> {
  const products = await prisma.product.findMany({
    where: { lowStockThreshold: { gt: 0 }, status: { not: 'archived' } },
  });
  const withStock = await attachStock(products);
  return withStock.filter((p) => p.availableStock <= p.lowStockThreshold);
}

export async function getProduct(idOrSlug: string): Promise<ProductWithStock> {
  const product = await prisma.product.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
  });
  if (!product) throw Errors.notFound('商品不存在');
  const [withStock] = await attachStock([product]);
  return withStock!;
}

export interface CreateProductInput {
  name: string;
  description?: string;
  priceCents: number;
  currency?: string;
  deliveryType?: DeliveryType;
  slug?: string;
  sortOrder?: number;
  status?: ProductStatus;
  lowStockThreshold?: number;
}

export async function createProduct(input: CreateProductInput): Promise<Product> {
  if (!input.name?.trim()) throw Errors.validation('商品名称不能为空');
  if (!Number.isInteger(input.priceCents) || input.priceCents < 0) {
    throw Errors.validation('价格必须为非负整数（单位：分）');
  }
  let slug = input.slug?.trim() || slugify(input.name);
  // ensure unique slug
  for (let i = 0; i < 50; i++) {
    const exists = await prisma.product.findUnique({ where: { slug } });
    if (!exists) break;
    slug = `${slugify(input.name)}-${i + 2}`;
  }
  return prisma.product.create({
    data: {
      name: input.name.trim(),
      slug,
      description: input.description ?? null,
      priceCents: input.priceCents,
      currency: input.currency ?? 'CNY',
      deliveryType: input.deliveryType ?? 'card_key',
      sortOrder: input.sortOrder ?? 0,
      lowStockThreshold: Math.max(0, input.lowStockThreshold ?? 0),
      status: input.status ?? 'draft',
    },
  });
}

export interface UpdateProductInput {
  name?: string;
  description?: string | null;
  priceCents?: number;
  currency?: string;
  deliveryType?: DeliveryType;
  sortOrder?: number;
  lowStockThreshold?: number;
  categoryId?: string | null;
}

export async function updateProduct(id: string, input: UpdateProductInput): Promise<Product> {
  await getProduct(id);
  if (input.priceCents !== undefined && (!Number.isInteger(input.priceCents) || input.priceCents < 0)) {
    throw Errors.validation('价格必须为非负整数（单位：分）');
  }
  return prisma.product.update({
    where: { id },
    data: {
      name: input.name?.trim(),
      description: input.description,
      priceCents: input.priceCents,
      currency: input.currency,
      deliveryType: input.deliveryType,
      sortOrder: input.sortOrder,
      lowStockThreshold: input.lowStockThreshold === undefined ? undefined : Math.max(0, input.lowStockThreshold),
      categoryId: input.categoryId === undefined ? undefined : input.categoryId || null,
    },
  });
}

const TRANSITIONS: Record<string, ProductStatus> = {
  publish: 'published',
  unpublish: 'unpublished',
  archive: 'archived',
};

export async function setProductStatus(id: string, action: keyof typeof TRANSITIONS): Promise<Product> {
  const target = TRANSITIONS[action];
  if (!target) throw Errors.validation(`未知的状态操作: ${action}`);
  await getProduct(id);
  return prisma.product.update({ where: { id }, data: { status: target } });
}

export async function bulkSetStatus(ids: string[], action: keyof typeof TRANSITIONS): Promise<number> {
  const target = TRANSITIONS[action];
  if (!target) throw Errors.validation(`未知的状态操作: ${action}`);
  if (ids.length === 0) throw Errors.validation('未选择商品');
  const res = await prisma.product.updateMany({ where: { id: { in: ids } }, data: { status: target } });
  return res.count;
}
