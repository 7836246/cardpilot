import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { prisma, hashApiKey, type ActorType } from '@cardpilot/db';
import { env } from './env';
import { Errors } from './errors';

const COOKIE = 'cardpilot_session';
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function sign(value: string): string {
  const mac = createHmac('sha256', env.sessionSecret).update(value).digest('base64url');
  return `${value}.${mac}`;
}

function verify(signed: string): string | null {
  const idx = signed.lastIndexOf('.');
  if (idx <= 0) return null;
  const value = signed.slice(0, idx);
  const expected = sign(value);
  const a = Buffer.from(signed);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return null;
  return timingSafeEqual(a, b) ? value : null;
}

export function checkAdminCredentials(username: string, password: string): boolean {
  const u = Buffer.from(username);
  const eu = Buffer.from(env.adminUsername);
  const p = Buffer.from(password);
  const ep = Buffer.from(env.adminPassword);
  const userOk = u.length === eu.length && timingSafeEqual(u, eu);
  const passOk = p.length === ep.length && timingSafeEqual(p, ep);
  return userOk && passOk;
}

export async function createAdminSession(): Promise<void> {
  const payload = `admin:${Date.now()}`;
  const c = await cookies();
  c.set(COOKIE, sign(payload), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE,
    secure: process.env.NODE_ENV === 'production',
  });
}

export async function destroyAdminSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  const v = (await cookies()).get(COOKIE)?.value;
  return v ? verify(v) !== null : false;
}

export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) throw Errors.unauthorized('需要管理员登录');
}

/** Page-level guard: redirect to the login page when not authenticated. */
export async function requireAdminPage(): Promise<void> {
  if (!(await isAdmin())) redirect('/admin/login');
}

export interface Actor {
  type: ActorType | 'anonymous';
  id: string;
  scope?: string;
}

/** An actor that has passed an auth guard — never anonymous. */
export interface AuthedActor {
  type: ActorType;
  id: string;
  scope?: string;
}

/**
 * Resolve who is calling: an admin (session cookie), an API key (Bearer /
 * X-API-Key header), or anonymous. API keys are surfaced as `mcp_agent`.
 */
export async function resolveActor(req: Request): Promise<Actor> {
  if (await isAdmin()) return { type: 'human', id: 'admin', scope: 'write' };

  const auth = req.headers.get('authorization');
  const raw = auth?.startsWith('Bearer ') ? auth.slice(7) : (req.headers.get('x-api-key') ?? '');
  if (raw) {
    const key = await prisma.apiKey.findUnique({ where: { keyHash: hashApiKey(raw) } });
    if (key && !key.revokedAt) {
      prisma.apiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } }).catch(() => {});
      return { type: 'mcp_agent', id: key.id, scope: key.scope };
    }
  }
  return { type: 'anonymous', id: 'anonymous' };
}

/** Read access: admin session OR any valid API key. */
export async function requireRead(req: Request): Promise<AuthedActor> {
  const actor = await resolveActor(req);
  if (actor.type === 'anonymous') throw Errors.unauthorized('需要管理员登录或有效的 API Key');
  return actor as AuthedActor;
}

/** Write access (MVP): admin only. API keys are read-only in this phase. */
export async function requireWrite(req: Request): Promise<AuthedActor> {
  const actor = await resolveActor(req);
  if (actor.type !== 'human') {
    throw Errors.forbidden('当前阶段写操作仅限管理员；API Key 为只读');
  }
  return actor as AuthedActor;
}
