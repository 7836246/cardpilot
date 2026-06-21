import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { verifyStripeSignature } from '../src/lib/payments/stripe';
import { listProviders, getProvider } from '../src/lib/payments/registry';

function sign(payload: string, secret: string, t = 1700000000): string {
  const v1 = createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex');
  return `t=${t},v1=${v1}`;
}

describe('stripe provider', () => {
  it('verifies a correct Stripe-Signature header and rejects tampering', () => {
    const payload = '{"id":"evt_1","type":"checkout.session.completed"}';
    const secret = 'whsec_test';
    const header = sign(payload, secret);
    expect(verifyStripeSignature(payload, header, secret)).toBe(true);
    expect(verifyStripeSignature(payload + 'x', header, secret)).toBe(false);
    expect(verifyStripeSignature(payload, header, 'wrong')).toBe(false);
  });

  it('is env-gated: stripe absent unless STRIPE_SECRET_KEY is set', () => {
    delete process.env.STRIPE_SECRET_KEY;
    expect(listProviders()).toEqual(['mock']);
    expect(() => getProvider('stripe')).toThrow();

    process.env.STRIPE_SECRET_KEY = 'sk_test_x';
    expect(listProviders()).toContain('stripe');
    expect(getProvider('stripe').name).toBe('stripe');
    delete process.env.STRIPE_SECRET_KEY;
  });
});
