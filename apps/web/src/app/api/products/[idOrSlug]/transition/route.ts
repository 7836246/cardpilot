import { apiOk, clientIp, handleError, readJson } from '@/lib/http';
import { authorizeWrite } from '@/lib/agentWrite';
import { writeAudit } from '@/lib/audit';
import { getProduct, setProductStatus } from '@/lib/services/product';
import { productDTO } from '@/lib/serialize';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ idOrSlug: string }> };
type Action = 'publish' | 'unpublish' | 'archive';

const RISK: Record<Action, 'medium' | 'high'> = {
  publish: 'medium',
  unpublish: 'medium',
  archive: 'high',
};

export async function POST(req: Request, ctx: Ctx) {
  try {
    const { idOrSlug } = await ctx.params;
    const body = await readJson<{ action: Action; confirmation_token?: string; dry_run?: boolean }>(req);
    const action = body.action;
    if (!RISK[action]) throw new Error('未知操作');

    const sig = { idOrSlug, action };
    const decision = await authorizeWrite(req, {
      action: `product.${action}`,
      risk: RISK[action],
      params: sig,
      confirmationToken: body.confirmation_token,
      dryRun: body.dry_run,
      preview: { willTransition: sig },
    });
    if (decision.mode === 'confirm') return decision.response;

    const product = await getProduct(idOrSlug);
    const updated = await setProductStatus(product.id, action);
    const withStock = await getProduct(updated.id);
    await writeAudit({
      actorType: decision.actor.type === 'anonymous' ? 'system' : decision.actor.type,
      actorId: decision.actor.id,
      action: `product.${action}`,
      resourceType: 'product',
      resourceId: updated.id,
      riskLevel: RISK[action],
      input: { action },
      ip: clientIp(req),
      userAgent: req.headers.get('user-agent'),
    });
    return apiOk({ product: productDTO(withStock) });
  } catch (e) {
    return handleError(e);
  }
}
