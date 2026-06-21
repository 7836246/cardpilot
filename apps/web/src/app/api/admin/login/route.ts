import { apiError, apiOk, handleError, readJson } from '@/lib/http';
import { checkAdminCredentials, createAdminSession } from '@/lib/auth';
import { enforceRateLimit } from '@/lib/ratelimit';
import { writeAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    enforceRateLimit(req, 'admin.login', 10, 60_000);
    const { username, password } = await readJson<{ username: string; password: string }>(req);
    if (!checkAdminCredentials(username ?? '', password ?? '')) {
      await writeAudit({ actorType: 'human', actorId: username, action: 'admin.login', ok: false, riskLevel: 'medium' });
      return apiError('UNAUTHORIZED', '用户名或密码错误', 401);
    }
    await createAdminSession();
    await writeAudit({ actorType: 'human', actorId: username, action: 'admin.login', ok: true, riskLevel: 'low' });
    return apiOk({ message: '登录成功' });
  } catch (e) {
    return handleError(e);
  }
}
