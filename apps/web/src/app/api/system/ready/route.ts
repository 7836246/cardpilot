import { prisma } from '@cardpilot/db';
import { apiError, apiOk } from '@/lib/http';

export const dynamic = 'force-dynamic';

// Readiness: dependencies (DB) are reachable. 503 when not — for load balancers
// to stop routing traffic without killing the pod.
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return apiOk({ ready: true });
  } catch {
    return apiError('NOT_READY', '数据库不可用', 503, { ready: false });
  }
}
