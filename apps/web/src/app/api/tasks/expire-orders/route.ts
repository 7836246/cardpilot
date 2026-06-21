import { apiOk, clientIp, handleError, readJson } from '@/lib/http';
import { requireWrite } from '@/lib/auth';
import { writeAudit } from '@/lib/audit';
import { expireStaleOrders } from '@/lib/services/order';

export const dynamic = 'force-dynamic';

/** Cancel unpaid orders older than `minutes` (default 30). Admin only; idempotent. */
export async function POST(req: Request) {
  try {
    const actor = await requireWrite(req);
    const body = await readJson<{ minutes?: number }>(req).catch(() => ({}) as { minutes?: number });
    const minutes = Number(body.minutes ?? 30);
    const result = await expireStaleOrders(minutes > 0 ? minutes : 30);
    await writeAudit({
      actorType: actor.type,
      actorId: actor.id,
      action: 'task.expire_orders',
      riskLevel: 'medium',
      result,
      ip: clientIp(req),
    });
    return apiOk(result);
  } catch (e) {
    return handleError(e);
  }
}
