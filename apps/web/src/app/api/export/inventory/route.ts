import { prisma } from '@cardpilot/db';
import { handleError } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { csvResponse, toCsv } from '@/lib/csv';

export const dynamic = 'force-dynamic';

const STATUSES = ['available', 'reserved', 'delivered', 'invalid', 'refunded'] as const;

export async function GET() {
  try {
    await requireAdmin();
    const products = await prisma.product.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }] });
    const grouped = await prisma.inventoryItem.groupBy({
      by: ['productId', 'status'],
      _count: { _all: true },
    });
    const counts = new Map<string, Record<string, number>>();
    for (const g of grouped) {
      const row = counts.get(g.productId) ?? {};
      row[g.status] = g._count._all;
      counts.set(g.productId, row);
    }

    // NOTE: never export decrypted payloads — only aggregate counts.
    const csv = toCsv(
      ['productName', 'slug', 'priceCents', 'status', ...STATUSES, 'total'],
      products.map((p) => {
        const c = counts.get(p.id) ?? {};
        const per = STATUSES.map((s) => c[s] ?? 0);
        const total = per.reduce((a, b) => a + b, 0);
        return [p.name, p.slug, p.priceCents, p.status, ...per, total];
      }),
    );
    return csvResponse('inventory.csv', csv);
  } catch (e) {
    return handleError(e);
  }
}
