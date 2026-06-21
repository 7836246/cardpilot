import { apiError, apiOk, handleError } from '@/lib/http';
import { requireRead } from '@/lib/auth';
import { inventorySummary } from '@/lib/services/inventory';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    await requireRead(req);
    const productId = new URL(req.url).searchParams.get('productId');
    if (!productId) return apiError('VALIDATION_ERROR', '缺少 productId', 422);
    const summary = await inventorySummary(productId);
    return apiOk({ summary });
  } catch (e) {
    return handleError(e);
  }
}
