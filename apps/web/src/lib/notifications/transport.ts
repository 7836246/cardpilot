import { createHmac } from 'node:crypto';
import nodemailer, { type Transporter } from 'nodemailer';

// Pluggable transports. Email uses real SMTP when SMTP_HOST is configured,
// otherwise logs (mock). The webhook transport POSTs signed JSON.

export function emailMode(): 'smtp' | 'mock' {
  return process.env.SMTP_HOST ? 'smtp' : 'mock';
}

let cached: Transporter | undefined;
function transporter(): Transporter {
  if (!cached) {
    const port = Number(process.env.SMTP_PORT ?? 587);
    cached = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
  }
  return cached;
}

export async function sendEmail(to: string, subject: string, body: string): Promise<void> {
  if (emailMode() === 'mock') {
    console.log(`[notify:email(mock) → ${to}] ${subject}\n${body}`);
    return;
  }
  await transporter().sendMail({
    from: process.env.SMTP_FROM ?? 'CardPilot <no-reply@cardpilot.local>',
    to,
    subject,
    text: body,
  });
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
