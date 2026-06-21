import { apiOk, handleError } from '@/lib/http';
import { enforceRateLimit } from '@/lib/ratelimit';
import { getOrderByQueryToken, revealDeliveredPayloads } from '@/lib/services/order';
import { orderDTO } from '@/lib/serialize';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ token: string }> };

/**
 * Public order lookup by query token. Returns status, and — only once the order
 * is delivered — the decrypted payloads, to the token holder (the buyer).
 */
export async function GET(req: Request, ctx: Ctx) {
  try {
    enforceRateLimit(req, 'orders.query', 60, 60_000);
    const { token } = await ctx.params;
    const order = await getOrderByQueryToken(token);
    const reveal =
      order.status === 'delivered'
        ? await revealDeliveredPayloads(order)
        : { items: [] as { id: string; payload: string }[] };
    return apiOk({ order: orderDTO(order), delivered: reveal.items });
  } catch (e) {
    return handleError(e);
  }
}
