import { apiOk, clientIp, handleError } from '@/lib/http';
import { requireWrite } from '@/lib/auth';
import { writeAudit } from '@/lib/audit';
import { withIdempotency } from '@/lib/idempotency';
import { getOrder, markOrderPaid } from '@/lib/services/order';
import { orderDTO } from '@/lib/serialize';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ idOrNo: string }> };

/**
 * Manually mark an order paid and trigger delivery (MVP has no real payment
 * gateway). Idempotent — calling twice never delivers twice.
 */
export async function POST(req: Request, ctx: Ctx) {
  try {
    const actor = await requireWrite(req);
    const { idOrNo } = await ctx.params;
    const order = await getOrder(idOrNo);
    return await withIdempotency(req, `/api/orders/${order.id}/pay`, async () => {
      await markOrderPaid(order.id);
      const fresh = await getOrder(order.id);
      await writeAudit({
        actorType: actor.type,
        actorId: actor.id,
        action: 'order.mark_paid',
        resourceType: 'order',
        resourceId: order.id,
        riskLevel: 'high',
        result: { status: fresh.status, delivered: Boolean(fresh.delivery) },
        ip: clientIp(req),
        userAgent: req.headers.get('user-agent'),
      });
      return { status: 200, body: { ok: true, order: orderDTO(fresh) } };
    });
  } catch (e) {
    return handleError(e);
  }
}
