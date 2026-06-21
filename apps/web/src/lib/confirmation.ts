import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { env } from './env';

export type RiskLevel = 'low' | 'medium' | 'high' | 'dangerous';

const TTL_MS = 5 * 60 * 1000; // confirmation tokens are valid for 5 minutes

/** Deterministic JSON with sorted keys, so the same params always hash equally. */
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
}

export function paramsHash(params: unknown): string {
  return createHash('sha256').update(stableStringify(params)).digest('hex');
}

function sign(payload: string): string {
  return createHmac('sha256', env.sessionSecret).update(payload).digest('base64url');
}

/**
 * Issue a confirmation token bound to a specific (action, params, risk). It is
 * stateless: an HMAC over the encoded payload, valid for a short window.
 */
export function issueConfirmation(action: string, params: unknown, risk: RiskLevel): string {
  const body = { action, ph: paramsHash(params), risk, exp: Date.now() + TTL_MS };
  const payload = Buffer.from(JSON.stringify(body)).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function verifyConfirmation(
  token: string,
  action: string,
  params: unknown,
): { ok: boolean; reason?: string } {
  const dot = token.lastIndexOf('.');
  if (dot <= 0) return { ok: false, reason: '令牌格式错误' };
  const payload = token.slice(0, dot);
  const mac = token.slice(dot + 1);
  const expected = sign(payload);
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, reason: '签名无效' };

  let body: { action: string; ph: string; risk: RiskLevel; exp: number };
  try {
    body = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, reason: '令牌损坏' };
  }
  if (body.exp < Date.now()) return { ok: false, reason: '令牌已过期' };
  if (body.action !== action) return { ok: false, reason: '动作不匹配' };
  if (body.ph !== paramsHash(params)) return { ok: false, reason: '参数与令牌不匹配' };
  return { ok: true };
}
