import { apiOk, handleError } from '@/lib/http';
import { requireRead } from '@/lib/auth';
import { getOrder } from '@/lib/services/order';
import { orderDTO } from '@/lib/serialize';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ idOrNo: string }> };

// Read an order's metadata. Never returns decrypted payloads — those are only
// available to the buyer via the query-token endpoint.
export async function GET(req: Request, ctx: Ctx) {
  try {
    await requireRead(req);
    const { idOrNo } = await ctx.params;
    const order = await getOrder(idOrNo);
    return apiOk({ order: orderDTO(order) });
  } catch (e) {
    return handleError(e);
  }
}
