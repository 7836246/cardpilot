import type { ActorType, RiskLevel } from '@cardpilot/db';
import { requireAdminPage } from '@/lib/auth';
import { countAuditLogs, listAuditLogs } from '@/lib/audit';
import { Pager } from '@/components/pager';
import { fmtDate } from '@/lib/format';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 50;
const ACTOR_TYPES: (ActorType | '')[] = ['', 'human', 'api_key', 'mcp_agent', 'cli', 'system', 'scheduled_task'];
const RISKS: (RiskLevel | '')[] = ['', 'low', 'medium', 'high', 'dangerous'];

const RISK_CLS: Record<string, string> = { low: '', medium: 'warn', high: 'danger', dangerous: 'danger' };

export default async function AdminAudit({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; actorType?: string; resourceType?: string; risk?: string; page?: string }>;
}) {
  await requireAdminPage();
  const sp = await searchParams;
  const filter = {
    action: sp.action,
    actorType: (sp.actorType as ActorType) || undefined,
    resourceType: sp.resourceType,
    riskLevel: (sp.risk as RiskLevel) || undefined,
  };
  const page = Math.max(1, Number(sp.page ?? 1));
  const [logs, total] = await Promise.all([
    listAuditLogs({ ...filter, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    countAuditLogs(filter),
  ]);

  return (
    <div className="container">
      <h1>审计日志</h1>
      <p className="muted small">所有管理与 Agent 操作都会记录。敏感内容（卡密、密钥）已脱敏。</p>

      <div className="card">
        <form method="get" className="row" style={{ marginBottom: 14, gap: 10 }}>
          <input className="input" name="action" defaultValue={sp.action ?? ''} placeholder="动作（如 product.create）" style={{ flex: 1, minWidth: 160 }} />
          <input className="input" name="resourceType" defaultValue={sp.resourceType ?? ''} placeholder="资源类型" style={{ width: 130 }} />
          <select className="select" name="actorType" defaultValue={sp.actorType ?? ''} style={{ width: 130 }}>
            {ACTOR_TYPES.map((a) => (
              <option key={a} value={a}>
                {a === '' ? '全部操作者' : a}
              </option>
            ))}
          </select>
          <select className="select" name="risk" defaultValue={sp.risk ?? ''} style={{ width: 120 }}>
            {RISKS.map((r) => (
              <option key={r} value={r}>
                {r === '' ? '全部风险' : r}
              </option>
            ))}
          </select>
          <button className="btn" type="submit">
            筛选
          </button>
        </form>

        <table className="table">
          <thead>
            <tr>
              <th>时间</th>
              <th>操作者</th>
              <th>动作</th>
              <th>资源</th>
              <th>风险</th>
              <th>结果</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 && (
              <tr>
                <td colSpan={6} className="muted">
                  没有匹配的日志。
                </td>
              </tr>
            )}
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="muted small">{fmtDate(l.createdAt)}</td>
                <td className="small">
                  {l.actorType}
                  {l.actorId ? `:${l.actorId}` : ''}
                </td>
                <td className="mono small">{l.action}</td>
                <td className="small">
                  {l.resourceType ?? '—'}
                  {l.resourceId ? (
                    <div className="muted mono" style={{ fontSize: 11 }}>
                      {l.resourceId}
                    </div>
                  ) : null}
                </td>
                <td>
                  <span className={`badge ${RISK_CLS[l.riskLevel] ?? ''}`}>{l.riskLevel}</span>
                </td>
                <td>{l.ok ? <span className="badge ok">ok</span> : <span className="badge danger">fail</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pager
          page={page}
          pageSize={PAGE_SIZE}
          total={total}
          query={{ action: sp.action, resourceType: sp.resourceType, actorType: sp.actorType, risk: sp.risk }}
        />
      </div>
    </div>
  );
}
