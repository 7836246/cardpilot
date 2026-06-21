import { apiOk, handleError } from '@/lib/http';
import { requireRead } from '@/lib/auth';
import { listCoupons } from '@/lib/services/coupon';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    await requireRead(req);
    const coupons = await listCoupons();
    return apiOk({ coupons });
  } catch (e) {
    return handleError(e);
  }
}
