import { prisma } from '@cardpilot/db';
import { apiOk, handleError } from '@/lib/http';
import { requireRead } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    await requireRead(req);
    const url = new URL(req.url);
    const take = Math.min(Number(url.searchParams.get('take') ?? 100), 500);
    const logs = await prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take });
    return apiOk({ logs });
  } catch (e) {
    return handleError(e);
  }
}
