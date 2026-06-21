import { prisma } from '@cardpilot/db';
import { handleError } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { csvResponse, toCsv } from '@/lib/csv';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requireAdmin();
    const orders = await prisma.order.findMany({ orderBy: { createdAt: 'desc' }, include: { items: true } });
    const csv = toCsv(
      ['orderNo', 'status', 'totalCents', 'currency', 'email', 'createdAt', 'paidAt', 'deliveredAt', 'items'],
      orders.map((o) => [
        o.orderNo,
        o.status,
        o.totalCents,
        o.currency,
        o.email ?? '',
        o.createdAt.toISOString(),
        o.paidAt?.toISOString() ?? '',
        o.deliveredAt?.toISOString() ?? '',
        o.items.map((i) => `${i.productName} x${i.quantity}`).join('; '),
      ]),
    );
    return csvResponse('orders.csv', csv);
  } catch (e) {
    return handleError(e);
  }
}
