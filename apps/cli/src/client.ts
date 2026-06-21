import { loadConfig, saveConfig } from './config.js';

export interface ApiResponse {
  status: number;
  ok: boolean;
  json: any;
}

export async function api(
  method: string,
  path: string,
  body?: unknown,
  opts: { preferCookie?: boolean } = {},
): Promise<ApiResponse> {
  const cfg = loadConfig();
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  // Writes prefer the admin session cookie; reads prefer the API key.
  if (opts.preferCookie) {
    if (cfg.cookie) headers['cookie'] = cfg.cookie;
    else if (cfg.apiKey) headers['authorization'] = `Bearer ${cfg.apiKey}`;
  } else {
    if (cfg.apiKey) headers['authorization'] = `Bearer ${cfg.apiKey}`;
    else if (cfg.cookie) headers['cookie'] = cfg.cookie;
  }

  const res = await fetch(cfg.baseUrl + path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, ok: res.ok, json };
}

export async function login(username: string, password: string): Promise<boolean> {
  const cfg = loadConfig();
  const res = await fetch(cfg.baseUrl + '/api/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) return false;
  const setCookie = res.headers.get('set-cookie');
  if (!setCookie) return false;
  const cookie = setCookie.split(';')[0]; // "cardpilot_session=...."
  saveConfig({ cookie });
  return true;
}

/** Exit non-zero and print a clean error when a call fails. */
export function fail(res: ApiResponse): never {
  const { code, message } = res.json ?? {};
  console.error(`✗ [${res.status}] ${code ?? 'ERROR'}: ${message ?? JSON.stringify(res.json)}`);
  process.exit(1);
}
