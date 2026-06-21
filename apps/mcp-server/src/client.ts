const BASE = process.env.CARDPILOT_API_BASE_URL ?? 'http://localhost:3100';
const KEY = process.env.CARDPILOT_API_KEY ?? '';

export interface ApiResult {
  httpStatus: number;
  ok: boolean;
  body: unknown;
}

/**
 * Thin read-only HTTP client to the CardPilot OpenAPI. The MCP server never
 * touches the database directly — it goes through the same controlled API as
 * any other client, presenting its API key.
 */
export async function apiGet(path: string): Promise<ApiResult> {
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      headers: KEY ? { authorization: `Bearer ${KEY}` } : {},
    });
  } catch (e) {
    return {
      httpStatus: 0,
      ok: false,
      body: { ok: false, code: 'NETWORK_ERROR', message: `无法连接 CardPilot API (${BASE})`, details: String(e) },
    };
  }
  const text = await res.text();
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    body = { raw: text };
  }
  return { httpStatus: res.status, ok: res.ok, body };
}

export function baseUrl(): string {
  return BASE;
}
