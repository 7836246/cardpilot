import { apiOk, clientIp, handleError, readJson } from '@/lib/http';
import { requireWrite } from '@/lib/auth';
import { writeAudit } from '@/lib/audit';
import { getProduct, setProductStatus } from '@/lib/services/product';
import { productDTO } from '@/lib/serialize';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ idOrSlug: string }> };
type Action = 'publish' | 'unpublish' | 'archive';

export async function POST(req: Request, ctx: Ctx) {
  try {
    const actor = await requireWrite(req);
    const { idOrSlug } = await ctx.params;
    const { action } = await readJson<{ action: Action }>(req);
    const product = await getProduct(idOrSlug);
    const updated = await setProductStatus(product.id, action);
    const withStock = await getProduct(updated.id);
    await writeAudit({
      actorType: actor.type,
      actorId: actor.id,
      action: `product.${action}`,
      resourceType: 'product',
      resourceId: updated.id,
      riskLevel: 'medium',
      input: { action },
      ip: clientIp(req),
      userAgent: req.headers.get('user-agent'),
    });
    return apiOk({ product: productDTO(withStock) });
  } catch (e) {
    return handleError(e);
  }
}
