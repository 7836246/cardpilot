import { requireAdminPage } from '@/lib/auth';
import { listCoupons } from '@/lib/services/coupon';
import { createCouponAction, toggleCouponAction } from '@/app/actions';
import { fmtDate, yuan } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function AdminCoupons({
  searchParams,
}: {
  searchParams: Promise<{ err?: string; msg?: string }>;
}) {
  await requireAdminPage();
  const sp = await searchParams;
  const coupons = await listCoupons();

  return (
    <div className="container">
      <h1>优惠码</h1>
      {sp.err && <div className="notice error">{sp.err}</div>}
      {sp.msg && <div className="notice success">{sp.msg}</div>}

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>码</th>
              <th>类型</th>
              <th>优惠</th>
              <th>用量</th>
              <th>到期</th>
              <th>状态</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {coupons.length === 0 && (
              <tr>
                <td colSpan={7} className="muted">
                  还没有优惠码。
                </td>
              </tr>
            )}
            {coupons.map((c) => (
              <tr key={c.id}>
                <td className="mono">{c.code}</td>
                <td>{c.type === 'percent' ? '百分比' : '定额'}</td>
                <td>{c.type === 'percent' ? `${c.value}%` : yuan(c.value)}</td>
                <td>
                  {c.usedCount}
                  {c.maxUses !== null ? ` / ${c.maxUses}` : ''}
                </td>
                <td className="muted small">{c.expiresAt ? fmtDate(c.expiresAt) : '—'}</td>
                <td>
                  {c.active ? <span className="badge ok">启用</span> : <span className="badge">停用</span>}
                </td>
                <td className="right">
                  <form action={toggleCouponAction} style={{ display: 'inline' }}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="active" value={c.active ? '0' : '1'} />
                    <button className="btn btn-sm" type="submit">
                      {c.active ? '停用' : '启用'}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>新建优惠码</h3>
        <form action={createCouponAction}>
          <div className="row" style={{ gap: 16 }}>
            <div style={{ flex: 1 }}>
              <label className="label">码</label>
              <input className="input" name="code" placeholder="WELCOME10" required />
            </div>
            <div style={{ flex: 1 }}>
              <label className="label">类型</label>
              <select className="select" name="type" defaultValue="percent">
                <option value="percent">百分比（%）</option>
                <option value="fixed">定额（元）</option>
              </select>
            </div>
            <div style={{ flex: 1 }}>
              <label className="label">数值</label>
              <input className="input" name="value" type="number" step="0.01" min="0" defaultValue="10" />
            </div>
          </div>
          <div className="row" style={{ gap: 16 }}>
            <div style={{ flex: 1 }}>
              <label className="label">最大使用次数（0 = 不限）</label>
              <input className="input" name="maxUses" type="number" min="0" defaultValue="0" />
            </div>
            <div style={{ flex: 1 }}>
              <label className="label">到期时间（可选）</label>
              <input className="input" name="expiresAt" type="datetime-local" />
            </div>
          </div>
          <div style={{ marginTop: 14 }}>
            <button className="btn btn-primary" type="submit">
              创建
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
