import { randomBytes, randomUUID } from 'node:crypto';

export function genOrderNo(): string {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = randomBytes(3).toString('hex').toUpperCase();
  return `CP${ymd}${rand}`;
}

export function genQueryToken(bytes = 16): string {
  return randomBytes(bytes).toString('hex');
}

export function genApiKey(): string {
  return `ck_${randomBytes(24).toString('base64url')}`;
}

export function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return base || `p-${randomUUID().slice(0, 8)}`;
}
