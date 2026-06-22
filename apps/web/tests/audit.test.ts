import { describe, expect, it } from 'vitest';
import { countAuditLogs, listAuditLogs, writeAudit } from '../src/lib/audit';

describe('audit log filters', () => {
  it('filters by action, actor type, resource and risk', async () => {
    await writeAudit({ actorType: 'human', action: 'product.create', resourceType: 'product', riskLevel: 'medium' });
    await writeAudit({ actorType: 'mcp_agent', action: 'order.create', resourceType: 'order', riskLevel: 'low' });
    await writeAudit({ actorType: 'human', action: 'order.refund', resourceType: 'order', riskLevel: 'high' });

    expect(await countAuditLogs({ action: 'product' })).toBe(1);
    expect(await countAuditLogs({ actorType: 'mcp_agent' })).toBe(1);
    expect(await countAuditLogs({ resourceType: 'order' })).toBe(2);
    expect(await countAuditLogs({ riskLevel: 'high' })).toBe(1);

    const all = await listAuditLogs({});
    expect(all.length).toBe(3);
  });
});
