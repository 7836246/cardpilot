import { describe, expect, it } from 'vitest';
import { emailMode } from '../src/lib/notifications/transport';

describe('email transport selection', () => {
  it('uses mock when SMTP_HOST is unset and smtp when set', () => {
    const prev = process.env.SMTP_HOST;
    delete process.env.SMTP_HOST;
    expect(emailMode()).toBe('mock');
    process.env.SMTP_HOST = 'smtp.example.com';
    expect(emailMode()).toBe('smtp');
    if (prev === undefined) delete process.env.SMTP_HOST;
    else process.env.SMTP_HOST = prev;
  });
});
