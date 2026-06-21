import { prisma } from '@cardpilot/db';
import { requireAdminPage } from '@/lib/auth';
import { fmtDate } from '@/lib/format';

export const dynamic = 'force-dynamic';

const RISK_CLS: Record<string, string> = {
  low: '',
  medium: 'warn',
  high: 'danger',
  dangerous: 'danger',
};

export default async function AdminAudit() {
  await requireAdminPage();
  const logs = await prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 200 });

  return (
    <div className="container">
      <h1>审计日志</h1>
      <p className="muted small">所有管理与 Agent 操作都会记录在此。敏感内容（卡密、密钥）已脱敏。</p>
      <div className="card">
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
                  暂无日志。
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
                  {l.resourceType ? `${l.resourceType}` : '—'}
                  {l.resourceId ? (
                    <div className="muted mono" style={{ fontSize: 11 }}>
                      {l.resourceId}
                    </div>
                  ) : null}
                </td>
                <td>
                  <span className={`badge ${RISK_CLS[l.riskLevel] ?? ''}`}>{l.riskLevel}</span>
                </td>
                <td>
                  {l.ok ? <span className="badge ok">ok</span> : <span className="badge danger">fail</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
