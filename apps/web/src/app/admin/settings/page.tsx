import { requireAdminPage } from '@/lib/auth';
import { getSettings } from '@/lib/services/settings';
import { listApiKeys } from '@/lib/services/apikeys';
import {
  createApiKeyAction,
  revokeApiKeyAction,
  updateSettingsAction,
} from '@/app/actions';
import { fmtDate } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function AdminSettings({
  searchParams,
}: {
  searchParams: Promise<{ err?: string; msg?: string; newkey?: string }>;
}) {
  await requireAdminPage();
  const sp = await searchParams;
  const [settings, keys] = await Promise.all([getSettings(), listApiKeys()]);

  return (
    <div className="container">
      <h1>设置</h1>
      {sp.err && <div className="notice error">{sp.err}</div>}
      {sp.msg && <div className="notice success">{sp.msg}</div>}

      <div className="card">
        <h3>店铺信息</h3>
        <form action={updateSettingsAction}>
          <label className="label">店铺名称</label>
          <input className="input" name="storeName" defaultValue={settings.storeName} />
          <div className="row" style={{ gap: 16 }}>
            <div style={{ flex: 1 }}>
              <label className="label">默认币种</label>
              <input className="input" name="currency" defaultValue={settings.currency} />
            </div>
            <div style={{ flex: 1 }}>
              <label className="label">联系邮箱</label>
              <input className="input" name="contactEmail" defaultValue={settings.contactEmail ?? ''} />
            </div>
          </div>
          <label className="label">商户出站 Webhook URL（发货时回调，可选）</label>
          <input className="input" name="merchantWebhookUrl" defaultValue={settings.merchantWebhookUrl ?? ''} placeholder="https://your-system.example.com/cardpilot-hook" />
          <label className="label">Webhook 签名密钥（HMAC-SHA256，可选）</label>
          <input className="input" name="merchantWebhookSecret" defaultValue={settings.merchantWebhookSecret ?? ''} placeholder="留空则不签名" />
          <div style={{ marginTop: 14 }}>
            <button className="btn btn-primary" type="submit">
              保存
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h3>API Key</h3>
        <p className="muted small">
          供 MCP / CLI / 第三方调用。<strong>密钥只在创建时显示一次</strong>，请妥善保存；只存储其哈希。
        </p>

        {sp.newkey && (
          <div className="notice success">
            新密钥（请立即复制，仅显示这一次）：
            <div className="payload" style={{ marginTop: 6 }}>
              {sp.newkey}
            </div>
          </div>
        )}

        <table className="table">
          <thead>
            <tr>
              <th>名称</th>
              <th>权限</th>
              <th>前缀</th>
              <th>最近使用</th>
              <th>状态</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {keys.length === 0 && (
              <tr>
                <td colSpan={6} className="muted">
                  还没有 API Key。
                </td>
              </tr>
            )}
            {keys.map((k) => (
              <tr key={k.id}>
                <td>{k.name}</td>
                <td>
                  <span className={`badge ${k.scope === 'write' ? 'warn' : ''}`}>{k.scope}</span>
                </td>
                <td className="mono small">{k.prefix}…</td>
                <td className="muted small">{k.lastUsedAt ? fmtDate(k.lastUsedAt) : '—'}</td>
                <td>
                  {k.revokedAt ? (
                    <span className="badge danger">已吊销</span>
                  ) : (
                    <span className="badge ok">有效</span>
                  )}
                </td>
                <td className="right">
                  {!k.revokedAt && (
                    <form action={revokeApiKeyAction} style={{ display: 'inline' }}>
                      <input type="hidden" name="id" value={k.id} />
                      <button className="btn btn-sm btn-danger" type="submit">
                        吊销
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <form action={createApiKeyAction} className="row" style={{ marginTop: 14 }}>
          <input className="input" name="name" placeholder="密钥名称，如 my-agent" style={{ flex: 1, minWidth: 180 }} required />
          <select className="select" name="scope" defaultValue="read" style={{ width: 130 }}>
            <option value="read">read（只读）</option>
            <option value="write">write（可写）</option>
          </select>
          <button className="btn btn-primary" type="submit">
            创建
          </button>
        </form>
      </div>
    </div>
  );
}
