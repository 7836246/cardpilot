import { apiOk, handleError, readJson } from '@/lib/http';
import { createPayment } from '@/lib/services/payment';

export const dynamic = 'force-dynamic';

// Create a payment intent for an order (public — storefront checkout).
export async function POST(req: Request) {
  try {
    const { orderId, provider = 'mock' } = await readJson<{ orderId: string; provider?: string }>(req);
    const result = await createPayment(orderId, provider);
    return apiOk(result, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
