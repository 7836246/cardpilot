import { requireAdminPage } from '@/lib/auth';
import { WEBHOOK_EVENTS, listSubscriptions, recentDeliveries } from '@/lib/services/webhooks';
import { createWebhookSubAction, toggleWebhookSubAction } from '@/app/actions';
import { fmtDate } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function AdminWebhooks({
  searchParams,
}: {
  searchParams: Promise<{ err?: string; msg?: string }>;
}) {
  await requireAdminPage();
  const sp = await searchParams;
  const [subs, deliveries] = await Promise.all([listSubscriptions(), recentDeliveries(30)]);

  return (
    <div className="container">
      <h1>Webhook 订阅</h1>
      <p className="muted small">系统会把事件以签名 JSON 推送给已启用的订阅地址。</p>
      {sp.err && <div className="notice error">{sp.err}</div>}
      {sp.msg && <div className="notice success">{sp.msg}</div>}

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>地址</th>
              <th>事件</th>
              <th>状态</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {subs.length === 0 && (
              <tr>
                <td colSpan={4} className="muted">
                  还没有订阅。
                </td>
              </tr>
            )}
            {subs.map((s) => (
              <tr key={s.id}>
                <td className="mono small">{s.url}</td>
                <td className="small">{s.events.join(', ')}</td>
                <td>
                  {s.active ? <span className="badge ok">启用</span> : <span className="badge">停用</span>}
                </td>
                <td className="right">
                  <form action={toggleWebhookSubAction} style={{ display: 'inline' }}>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="active" value={s.active ? '0' : '1'} />
                    <button className="btn btn-sm" type="submit">
                      {s.active ? '停用' : '启用'}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>新建订阅</h3>
        <form action={createWebhookSubAction}>
          <label className="label">回调 URL</label>
          <input className="input" name="url" placeholder="https://your-system.example.com/hook" required />
          <label className="label">签名密钥（可选，HMAC-SHA256）</label>
          <input className="input" name="secret" placeholder="留空则不签名" />
          <label className="label">订阅事件</label>
          <div className="row">
            {WEBHOOK_EVENTS.map((e) => (
              <label key={e} className="row" style={{ gap: 6 }}>
                <input type="checkbox" name="events" value={e} defaultChecked={e === 'order.delivered'} />
                <span className="small mono">{e}</span>
              </label>
            ))}
          </div>
          <div style={{ marginTop: 14 }}>
            <button className="btn btn-primary" type="submit">
              创建
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h3>最近投递</h3>
        <table className="table">
          <thead>
            <tr>
              <th>时间</th>
              <th>事件</th>
              <th>地址</th>
              <th>结果</th>
            </tr>
          </thead>
          <tbody>
            {deliveries.length === 0 && (
              <tr>
                <td colSpan={4} className="muted">
                  暂无投递记录。
                </td>
              </tr>
            )}
            {deliveries.map((d) => (
              <tr key={d.id}>
                <td className="muted small">{fmtDate(d.createdAt)}</td>
                <td className="small mono">{d.event}</td>
                <td className="small mono">{d.subscription.url}</td>
                <td>
                  <span className={`badge ${d.status === 'success' ? 'ok' : d.status === 'failed' ? 'danger' : ''}`}>
                    {d.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
