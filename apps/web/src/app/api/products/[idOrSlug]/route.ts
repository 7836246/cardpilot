import { apiOk, clientIp, handleError, readJson } from '@/lib/http';
import { requireWrite } from '@/lib/auth';
import { writeAudit } from '@/lib/audit';
import { getProduct, updateProduct } from '@/lib/services/product';
import { productDTO } from '@/lib/serialize';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ idOrSlug: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const { idOrSlug } = await ctx.params;
    const product = await getProduct(idOrSlug);
    return apiOk({ product: productDTO(product) });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const actor = await requireWrite(req);
    const { idOrSlug } = await ctx.params;
    const body = await readJson<Record<string, unknown>>(req);
    const product = await updateProduct(idOrSlug, body as never);
    const withStock = await getProduct(product.id);
    await writeAudit({
      actorType: actor.type,
      actorId: actor.id,
      action: 'product.update',
      resourceType: 'product',
      resourceId: product.id,
      riskLevel: 'medium',
      input: body,
      ip: clientIp(req),
      userAgent: req.headers.get('user-agent'),
    });
    return apiOk({ product: productDTO(withStock) });
  } catch (e) {
    return handleError(e);
  }
}
