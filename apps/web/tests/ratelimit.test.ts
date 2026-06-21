import { describe, expect, it } from 'vitest';
import { rateLimit } from '../src/lib/ratelimit';

describe('rateLimit', () => {
  it('allows up to the limit, then blocks with a retryAfter', () => {
    const key = `t_${process.hrtime.bigint()}`;
    for (let i = 0; i < 3; i++) expect(rateLimit(key, 3, 10_000).ok).toBe(true);
    const blocked = rateLimit(key, 3, 10_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(0);
  });

  it('uses independent windows per key', () => {
    const a = `a_${process.hrtime.bigint()}`;
    const b = `b_${process.hrtime.bigint()}`;
    expect(rateLimit(a, 1, 10_000).ok).toBe(true);
    expect(rateLimit(a, 1, 10_000).ok).toBe(false);
    expect(rateLimit(b, 1, 10_000).ok).toBe(true);
  });
});
