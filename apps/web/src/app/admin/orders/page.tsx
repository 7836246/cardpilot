import Link from 'next/link';
import { requireAdminPage } from '@/lib/auth';
import { listOrders } from '@/lib/services/order';
import { OrderStatusBadge } from '@/components/badges';
import { fmtDate, yuan } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function AdminOrders() {
  await requireAdminPage();
  const orders = await listOrders();

  return (
    <div className="container">
      <h1>订单</h1>
      <div className="card">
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
                  暂无订单。
                </td>
              </tr>
            )}
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="mono">{o.orderNo}</td>
                <td>
                  {o.items.map((it) => `${it.productName}×${it.quantity}`).join(', ')}
                </td>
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
      </div>
    </div>
  );
}
