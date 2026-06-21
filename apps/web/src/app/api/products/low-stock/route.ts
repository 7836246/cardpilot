import { apiOk, handleError } from '@/lib/http';
import { requireRead } from '@/lib/auth';
import { listLowStock } from '@/lib/services/product';
import { productDTO } from '@/lib/serialize';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    await requireRead(req);
    const products = await listLowStock();
    return apiOk({ products: products.map(productDTO) });
  } catch (e) {
    return handleError(e);
  }
}
