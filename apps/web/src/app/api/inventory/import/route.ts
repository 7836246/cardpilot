import { apiOk, clientIp, handleError, readJson } from '@/lib/http';
import { requireWrite } from '@/lib/auth';
import { writeAudit } from '@/lib/audit';
import { withIdempotency } from '@/lib/idempotency';
import { importInventory } from '@/lib/services/inventory';

export const dynamic = 'force-dynamic';

interface Body {
  productId: string;
  items?: string[];
  text?: string;
  note?: string;
}

export async function POST(req: Request) {
  try {
    const actor = await requireWrite(req);
    const body = await readJson<Body>(req);
    const items = body.items ?? (body.text ? body.text.split(/\r?\n/) : []);
    return await withIdempotency(req, '/api/inventory/import', async () => {
      const result = await importInventory({ productId: body.productId, items, note: body.note });
      await writeAudit({
        actorType: actor.type,
        actorId: actor.id,
        action: 'inventory.import',
        resourceType: 'product',
        resourceId: body.productId,
        riskLevel: 'medium',
        input: { productId: body.productId, count: items.length, note: body.note },
        result,
        ip: clientIp(req),
        userAgent: req.headers.get('user-agent'),
      });
      return { status: 201, body: { ok: true, ...result } };
    });
  } catch (e) {
    return handleError(e);
  }
}
