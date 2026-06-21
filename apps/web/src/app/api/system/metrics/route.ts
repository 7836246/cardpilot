import { prisma } from '@cardpilot/db';
import { apiOk, handleError } from '@/lib/http';
import { requireRead } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Operational metrics for monitoring. Read access (admin session or API key).
export async function GET(req: Request) {
  try {
    await requireRead(req);
    const start = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    const dbLatencyMs = Date.now() - start;

    const [products, publishedProducts, orders, pendingOrders, deliveredOrders, availableInventory, succeededPayments] =
      await Promise.all([
        prisma.product.count(),
        prisma.product.count({ where: { status: 'published' } }),
        prisma.order.count(),
        prisma.order.count({ where: { status: 'pending' } }),
        prisma.order.count({ where: { status: 'delivered' } }),
        prisma.inventoryItem.count({ where: { status: 'available' } }),
        prisma.payment.count({ where: { status: 'succeeded' } }),
      ]);

    return apiOk({
      service: 'cardpilot',
      version: '0.1.0',
      uptimeSec: Math.round(process.uptime()),
      node: process.version,
      dbLatencyMs,
      counts: {
        products,
        publishedProducts,
        orders,
        pendingOrders,
        deliveredOrders,
        availableInventory,
        succeededPayments,
      },
    });
  } catch (e) {
    return handleError(e);
  }
}
