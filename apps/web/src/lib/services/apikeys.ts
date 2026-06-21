import { prisma, hashApiKey } from '@cardpilot/db';
import { Errors } from '../errors';
import { genApiKey } from '../ids';

export async function listApiKeys() {
  return prisma.apiKey.findMany({ orderBy: { createdAt: 'desc' } });
}

export interface CreatedApiKey {
  id: string;
  name: string;
  scope: string;
  /** The raw key — shown ONCE; only its hash is stored. */
  rawKey: string;
}

export async function createApiKey(name: string, scope: 'read' | 'write'): Promise<CreatedApiKey> {
  if (!name.trim()) throw Errors.validation('请填写名称');
  if (scope !== 'read' && scope !== 'write') throw Errors.validation('scope 必须是 read 或 write');
  const rawKey = genApiKey();
  const key = await prisma.apiKey.create({
    data: { name: name.trim(), keyHash: hashApiKey(rawKey), prefix: rawKey.slice(0, 10), scope },
  });
  return { id: key.id, name: key.name, scope: key.scope, rawKey };
}

export async function revokeApiKey(id: string) {
  const key = await prisma.apiKey.findUnique({ where: { id } });
  if (!key) throw Errors.notFound('API Key 不存在');
  return prisma.apiKey.update({ where: { id }, data: { revokedAt: new Date() } });
}
