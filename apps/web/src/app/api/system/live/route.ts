import { apiOk } from '@/lib/http';

export const dynamic = 'force-dynamic';

// Liveness: the process is up. No dependencies checked — always 200.
export function GET() {
  return apiOk({ status: 'alive' });
}
