// Re-export the generated Prisma client (types + enums + namespace) and a shared singleton.
export * from '../generated/client/index.js';
export * from './crypto.js';

import { PrismaClient } from '../generated/client/index.js';

const globalForPrisma = globalThis as unknown as { __cardpilotPrisma?: PrismaClient };

export const prisma: PrismaClient =
  globalForPrisma.__cardpilotPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__cardpilotPrisma = prisma;
}
