import { createHmac } from 'node:crypto';

// Pluggable transports. The mock email logs; the webhook POSTs signed JSON to a
// merchant URL. Swap in real SMTP / providers later behind the same functions.

export async function sendEmailMock(to: string, subject: string, body: string): Promise<void> {
  console.log(`[notify:email → ${to}] ${subject}\n${body}`);
}

export async function sendWebhook(url: string, secret: string, payload: unknown): Promise<void> {
  const body = JSON.stringify(payload);
  const signature = createHmac('sha256', secret || 'unsigned').update(body).digest('hex');
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-cardpilot-signature': signature },
    body,
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`merchant webhook responded ${res.status}`);
}
