import type { ProductStatus } from '@cardpilot/db';
import { apiOk, clientIp, handleError, readJson } from '@/lib/http';
import { resolveActor, requireWrite } from '@/lib/auth';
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
}

export async function POST(req: Request) {
  try {
    const actor = await requireWrite(req);
    const body = await readJson<CreateBody>(req);
    return await withIdempotency(req, '/api/products', async () => {
      const product = await createProduct(body as never);
      await writeAudit({
        actorType: actor.type,
        actorId: actor.id,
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
