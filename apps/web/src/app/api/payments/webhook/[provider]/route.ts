import { apiOk, handleError } from '@/lib/http';
import { handleWebhook } from '@/lib/services/payment';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ provider: string }> };

// Provider → CardPilot payment callback. Signature-verified and idempotent.
export async function POST(req: Request, ctx: Ctx) {
  try {
    const { provider } = await ctx.params;
    const rawBody = await req.text();
    // Stripe signs via `stripe-signature`; the mock provider uses our own header.
    const signature =
      req.headers.get('stripe-signature') ?? req.headers.get('x-cardpilot-signature');
    const result = await handleWebhook(provider, rawBody, signature);
    return apiOk(result);
  } catch (e) {
    return handleError(e);
  }
}
