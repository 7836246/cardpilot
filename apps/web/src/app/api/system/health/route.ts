import { prisma } from '@cardpilot/db';
import { apiOk, apiError } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return apiOk({
      service: 'cardpilot',
      status: 'healthy',
      db: 'up',
      version: '0.1.0',
      time: new Date().toISOString(),
    });
  } catch {
    return apiError('DB_UNAVAILABLE', '数据库不可用', 503, { db: 'down' });
  }
}
