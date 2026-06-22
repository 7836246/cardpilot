import { describe, expect, it } from 'vitest';
import { prisma } from '@cardpilot/db';
import { createSubscription, dispatchEvent } from '../src/lib/services/webhooks';

describe('webhook subscriptions', () => {
  it('dispatches to matching active subs and records a delivery', async () => {
    await createSubscription('http://127.0.0.1:1/unreachable', ['order.delivered']);
    const r = await dispatchEvent('order.delivered', { orderNo: 'X1' });
    expect(r.delivered + r.failed).toBe(1); // unreachable → recorded as failed
    const logs = await prisma.webhookDelivery.findMany();
    expect(logs).toHaveLength(1);
    expect(logs[0]!.event).toBe('order.delivered');
  });

  it('skips events the subscription does not listen for', async () => {
    await createSubscription('http://127.0.0.1:1/unreachable', ['order.paid']);
    const r = await dispatchEvent('order.delivered', {});
    expect(r.delivered + r.failed).toBe(0);
    expect(await prisma.webhookDelivery.count()).toBe(0);
  });

  it('rejects an invalid url or empty events', async () => {
    await expect(createSubscription('not-a-url', ['order.delivered'])).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    await expect(createSubscription('https://ok.example.com', [])).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });
});
