import { prisma, encryptPayload, fingerprint, type InventoryStatus } from '@cardpilot/db';
import { Errors } from '../errors';
import { getProduct } from './product';

export interface ImportInventoryInput {
  productId: string;
  /** One payload per line / array entry (e.g. a card key). */
  items: string[];
  note?: string;
}

export interface ImportInventoryResult {
  batchId: string;
  imported: number;
  skippedDuplicates: number;
}

export async function importInventory(input: ImportInventoryInput): Promise<ImportInventoryResult> {
  await getProduct(input.productId);
  const cleaned = input.items
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (cleaned.length === 0) throw Errors.validation('没有可导入的库存内容');

  // de-dupe within this import
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const item of cleaned) {
    const fp = fingerprint(item);
    if (seen.has(fp)) continue;
    seen.add(fp);
    unique.push(item);
  }

  // de-dupe against existing inventory for this product
  const existing = await prisma.inventoryItem.findMany({
    where: { productId: input.productId, fingerprint: { in: unique.map(fingerprint) } },
    select: { fingerprint: true },
  });
  const existingFps = new Set(existing.map((e) => e.fingerprint));
  const toInsert = unique.filter((item) => !existingFps.has(fingerprint(item)));

  const skippedDuplicates = cleaned.length - toInsert.length;
  if (toInsert.length === 0) {
    throw Errors.conflict('所有库存项都已存在（重复）', { skippedDuplicates });
  }

  const batch = await prisma.inventoryBatch.create({
    data: { productId: input.productId, note: input.note ?? null, total: toInsert.length },
  });
  await prisma.inventoryItem.createMany({
    data: toInsert.map((item) => ({
      productId: input.productId,
      batchId: batch.id,
      payloadEnc: encryptPayload(item),
      fingerprint: fingerprint(item),
      status: 'available' as InventoryStatus,
    })),
  });

  return { batchId: batch.id, imported: toInsert.length, skippedDuplicates };
}

export interface InventorySummary {
  productId: string;
  total: number;
  available: number;
  reserved: number;
  delivered: number;
  invalid: number;
  refunded: number;
}

/** Mark all currently-available inventory of a product as invalid (e.g. pull a bad batch). */
export async function invalidateAvailable(productId: string): Promise<{ invalidated: number }> {
  await getProduct(productId);
  const res = await prisma.inventoryItem.updateMany({
    where: { productId, status: 'available' },
    data: { status: 'invalid' },
  });
  return { invalidated: res.count };
}

export async function inventorySummary(productId: string): Promise<InventorySummary> {
  await getProduct(productId);
  const grouped = await prisma.inventoryItem.groupBy({
    by: ['status'],
    where: { productId },
    _count: { _all: true },
  });
  const counts: Record<string, number> = {};
  let total = 0;
  for (const g of grouped) {
    counts[g.status] = g._count._all;
    total += g._count._all;
  }
  return {
    productId,
    total,
    available: counts.available ?? 0,
    reserved: counts.reserved ?? 0,
    delivered: counts.delivered ?? 0,
    invalid: counts.invalid ?? 0,
    refunded: counts.refunded ?? 0,
  };
}
