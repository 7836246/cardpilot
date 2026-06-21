import type { OrderStatus } from '@cardpilot/db';
import { apiOk, clientIp, handleError, readJson } from '@/lib/http';
import { requireRead } from '@/lib/auth';
import { writeAudit } from '@/lib/audit';
import { withIdempotency } from '@/lib/idempotency';
import { enforceRateLimit } from '@/lib/ratelimit';
import { createOrder, listOrders } from '@/lib/services/order';
import { orderDTO } from '@/lib/serialize';

export const dynamic = 'force-dynamic';

// List orders — read access (admin or API key).
export async function GET(req: Request) {
  try {
    await requireRead(req);
    const status = new URL(req.url).searchParams.get('status') as OrderStatus | null;
    const orders = await listOrders(status ? { status } : {});
    return apiOk({ orders: orders.map(orderDTO) });
  } catch (e) {
    return handleError(e);
  }
}

interface CreateBody {
  items: { productId: string; quantity?: number }[];
  email?: string;
}

// Create order — public (storefront checkout).
export async function POST(req: Request) {
  try {
    enforceRateLimit(req, 'orders.create', 20, 60_000);
    const body = await readJson<CreateBody>(req);
    return await withIdempotency(req, '/api/orders', async () => {
      const order = await createOrder(body);
      await writeAudit({
        actorType: 'human',
        actorId: order.email ?? 'guest',
        action: 'order.create',
        resourceType: 'order',
        resourceId: order.id,
        riskLevel: 'low',
        input: body,
        ip: clientIp(req),
        userAgent: req.headers.get('user-agent'),
      });
      // queryToken is returned ONLY here so the buyer can look up their order.
      return {
        status: 201,
        body: { ok: true, order: orderDTO({ ...order, delivery: null }), queryToken: order.queryToken },
      };
    });
  } catch (e) {
    return handleError(e);
  }
}
