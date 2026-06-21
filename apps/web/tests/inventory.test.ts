import { describe, expect, it } from 'vitest';
import { importInventory, inventorySummary } from '../src/lib/services/inventory';
import { createProduct } from '../src/lib/services/product';
import { prisma, decryptPayload } from '@cardpilot/db';

describe('inventory import', () => {
  it('dedupes within an import and across imports', async () => {
    const p = await createProduct({ name: 'P', priceCents: 100, status: 'published' });

    const r1 = await importInventory({ productId: p.id, items: ['A', 'B', 'B', 'C'] });
    expect(r1.imported).toBe(3); // duplicate "B" collapsed
    expect(r1.skippedDuplicates).toBe(1);

    const r2 = await importInventory({ productId: p.id, items: ['C', 'D'] });
    expect(r2.imported).toBe(1); // "C" already exists

    const sum = await inventorySummary(p.id);
    expect(sum.total).toBe(4);
    expect(sum.available).toBe(4);
  });

  it('stores payloads encrypted at rest, not in plaintext', async () => {
    const p = await createProduct({ name: 'P', priceCents: 100, status: 'published' });
    await importInventory({ productId: p.id, items: ['SECRET-CODE-123'] });

    const item = await prisma.inventoryItem.findFirstOrThrow({ where: { productId: p.id } });
    expect(item.payloadEnc).not.toContain('SECRET-CODE-123');
    expect(decryptPayload(item.payloadEnc)).toBe('SECRET-CODE-123');
  });

  it('rejects an import with no usable items', async () => {
    const p = await createProduct({ name: 'P', priceCents: 100, status: 'published' });
    await expect(importInventory({ productId: p.id, items: ['', '   '] })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
  });
});
