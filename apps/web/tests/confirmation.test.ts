import { describe, expect, it } from 'vitest';
import { issueConfirmation, verifyConfirmation } from '../src/lib/confirmation';

describe('confirmation tokens', () => {
  const action = 'product.create';
  const params = { name: 'A', priceCents: 1500 };

  it('accepts a token for the same action + params', () => {
    const token = issueConfirmation(action, params, 'medium');
    expect(verifyConfirmation(token, action, params)).toEqual({ ok: true });
  });

  it('rejects a token when params differ', () => {
    const token = issueConfirmation(action, params, 'medium');
    const v = verifyConfirmation(token, action, { name: 'A', priceCents: 9999 });
    expect(v.ok).toBe(false);
  });

  it('rejects a token for a different action', () => {
    const token = issueConfirmation(action, params, 'medium');
    expect(verifyConfirmation(token, 'product.publish', params).ok).toBe(false);
  });

  it('rejects a tampered token', () => {
    const token = issueConfirmation(action, params, 'medium');
    const tampered = token.slice(0, -2) + (token.endsWith('aa') ? 'bb' : 'aa');
    expect(verifyConfirmation(tampered, action, params).ok).toBe(false);
  });

  it('is insensitive to key ordering in params', () => {
    const token = issueConfirmation(action, { name: 'A', priceCents: 1500 }, 'medium');
    expect(verifyConfirmation(token, action, { priceCents: 1500, name: 'A' }).ok).toBe(true);
  });
});
