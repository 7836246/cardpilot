import { apiOk, clientIp, handleError, readJson } from '@/lib/http';
import { authorizeWrite } from '@/lib/agentWrite';
import { writeAudit } from '@/lib/audit';
import { withIdempotency } from '@/lib/idempotency';
import { importInventory } from '@/lib/services/inventory';

export const dynamic = 'force-dynamic';

interface Body {
  productId: string;
  items?: string[];
  text?: string;
  note?: string;
  confirmation_token?: string;
  dry_run?: boolean;
}

export async function POST(req: Request) {
  try {
    const body = await readJson<Body>(req);
    const items = body.items ?? (body.text ? body.text.split(/\r?\n/) : []);
    const sig = { productId: body.productId, note: body.note ?? null, items };
    const decision = await authorizeWrite(req, {
      action: 'inventory.import',
      risk: 'medium',
      params: sig,
      confirmationToken: body.confirmation_token,
      dryRun: body.dry_run,
      preview: { productId: body.productId, count: items.filter((s) => s.trim()).length, note: body.note ?? null },
    });
    if (decision.mode === 'confirm') return decision.response;

    return await withIdempotency(req, '/api/inventory/import', async () => {
      const result = await importInventory({ productId: body.productId, items, note: body.note });
      await writeAudit({
        actorType: decision.actor.type === 'anonymous' ? 'system' : decision.actor.type,
        actorId: decision.actor.id,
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
