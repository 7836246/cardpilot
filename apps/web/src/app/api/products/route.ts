import type { ProductStatus } from '@cardpilot/db';
import { apiOk, clientIp, handleError, readJson } from '@/lib/http';
import { resolveActor } from '@/lib/auth';
import { authorizeWrite } from '@/lib/agentWrite';
import { writeAudit } from '@/lib/audit';
import { withIdempotency } from '@/lib/idempotency';
import { createProduct, listProducts } from '@/lib/services/product';
import { productDTO } from '@/lib/serialize';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const actor = await resolveActor(req);
    const status = new URL(req.url).searchParams.get('status') as ProductStatus | null;
    const products =
      actor.type === 'anonymous'
        ? await listProducts({ publishedOnly: true })
        : await listProducts(status ? { status } : {});
    return apiOk({ products: products.map(productDTO) });
  } catch (e) {
    return handleError(e);
  }
}

interface CreateBody {
  name: string;
  description?: string;
  priceCents: number;
  currency?: string;
  deliveryType?: string;
  slug?: string;
  sortOrder?: number;
  status?: ProductStatus;
  confirmation_token?: string;
  dry_run?: boolean;
}

export async function POST(req: Request) {
  try {
    const body = await readJson<CreateBody>(req);
    // Params the confirmation token binds to (exclude control fields).
    const sig = {
      name: body.name,
      priceCents: body.priceCents,
      description: body.description ?? null,
      currency: body.currency ?? null,
      deliveryType: body.deliveryType ?? null,
    };
    const decision = await authorizeWrite(req, {
      action: 'product.create',
      risk: 'medium',
      params: sig,
      confirmationToken: body.confirmation_token,
      dryRun: body.dry_run,
      preview: { willCreate: sig },
    });
    if (decision.mode === 'confirm') return decision.response;

    return await withIdempotency(req, '/api/products', async () => {
      const product = await createProduct(body as never);
      await writeAudit({
        actorType: decision.actor.type === 'anonymous' ? 'system' : decision.actor.type,
        actorId: decision.actor.id,
        action: 'product.create',
        resourceType: 'product',
        resourceId: product.id,
        riskLevel: 'medium',
        input: body,
        ip: clientIp(req),
        userAgent: req.headers.get('user-agent'),
      });
      return { status: 201, body: { ok: true, product: productDTO({ ...product, availableStock: 0 }) } };
    });
  } catch (e) {
    return handleError(e);
  }
}
