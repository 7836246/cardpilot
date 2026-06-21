import Link from 'next/link';
import type { OrderStatus } from '@cardpilot/db';
import { requireAdminPage } from '@/lib/auth';
import { countOrders, listOrders } from '@/lib/services/order';
import { OrderStatusBadge } from '@/components/badges';
import { Pager } from '@/components/pager';
import { fmtDate, yuan } from '@/lib/format';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 20;
const STATUSES: (OrderStatus | '')[] = [
  '',
  'pending',
  'paid',
  'delivering',
  'delivered',
  'failed',
  'cancelled',
  'refunded',
];

export default async function AdminOrders({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  await requireAdminPage();
  const sp = await searchParams;
  const q = sp.q?.trim() || undefined;
  const status = (sp.status as OrderStatus) || undefined;
  const page = Math.max(1, Number(sp.page ?? 1));

  const opts = { search: q, status };
  const [orders, total] = await Promise.all([
    listOrders({ ...opts, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    countOrders(opts),
  ]);

  return (
    <div className="container">
      <div className="row spread">
        <h1>订单</h1>
        <a className="btn btn-sm" href="/api/export/orders">
          导出 CSV
        </a>
      </div>
      <div className="card">
        <form method="get" className="row" style={{ marginBottom: 14 }}>
          <input className="input" name="q" defaultValue={q ?? ''} placeholder="搜索订单号 / 邮箱" style={{ flex: 1, minWidth: 180 }} />
          <select className="select" name="status" defaultValue={status ?? ''} style={{ width: 150 }}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s === '' ? '全部状态' : s}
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
              <th>订单号</th>
              <th>商品</th>
              <th>金额</th>
              <th>状态</th>
              <th>创建时间</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 && (
              <tr>
                <td colSpan={6} className="muted">
                  没有匹配的订单。
                </td>
              </tr>
            )}
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="mono">{o.orderNo}</td>
                <td>{o.items.map((it) => `${it.productName}×${it.quantity}`).join(', ')}</td>
                <td>{yuan(o.totalCents, o.currency)}</td>
                <td>
                  <OrderStatusBadge status={o.status} />
                </td>
                <td className="muted small">{fmtDate(o.createdAt)}</td>
                <td className="right">
                  <Link className="btn btn-sm" href={`/admin/orders/${o.id}`}>
                    详情
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pager page={page} pageSize={PAGE_SIZE} total={total} query={{ q, status }} />
      </div>
    </div>
  );
}
