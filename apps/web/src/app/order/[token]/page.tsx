import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StoreHeader } from '@/components/headers';
import { OrderStatusBadge } from '@/components/badges';
import { getOrderByQueryToken, revealDeliveredPayloads } from '@/lib/services/order';
import { fmtDate, yuan } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function OrderResultPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  let order;
  try {
    order = await getOrderByQueryToken(token);
  } catch {
    order = undefined;
  }
  if (!order) notFound();

  const reveal =
    order.status === 'delivered'
      ? await revealDeliveredPayloads(order)
      : { items: [] as { id: string; payload: string }[] };

  return (
    <>
      <StoreHeader />
      <div className="container container-narrow">
        <div className="card">
          <div className="row spread">
            <h1 style={{ margin: 0 }}>订单 {order.orderNo}</h1>
            <OrderStatusBadge status={order.status} />
          </div>
          <table className="table" style={{ marginTop: 12 }}>
            <tbody>
              {order.items.map((it) => (
                <tr key={it.id}>
                  <td>{it.productName}</td>
                  <td className="muted">× {it.quantity}</td>
                  <td className="right">{yuan(it.unitCents * it.quantity, order.currency)}</td>
                </tr>
              ))}
              <tr>
                <td colSpan={2}>
                  <strong>合计</strong>
                </td>
                <td className="right">
                  <strong>{yuan(order.totalCents, order.currency)}</strong>
                </td>
              </tr>
            </tbody>
          </table>
          <p className="muted small">创建时间：{fmtDate(order.createdAt)}</p>
        </div>

        {order.status === 'pending' && (
          <div className="notice">
            订单待支付。本演示为手动支付：请由管理员在后台标记支付，支付后将自动发货，此页面会显示卡密。
          </div>
        )}

        {order.status === 'delivered' && (
          <div className="card">
            <h3>已发货内容</h3>
            <p className="muted small">请妥善保存。请勿泄露此页面链接（含查询令牌）。</p>
            {reveal.items.map((it) => (
              <div key={it.id} className="payload">
                {it.payload}
              </div>
            ))}
          </div>
        )}

        <Link href="/" className="small muted">
          ← 返回商店
        </Link>
      </div>
    </>
  );
}
