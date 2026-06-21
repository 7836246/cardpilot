import { apiOk, handleError } from '@/lib/http';
import { destroyAdminSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    await destroyAdminSession();
    return apiOk({ message: '已退出登录' });
  } catch (e) {
    return handleError(e);
  }
}
