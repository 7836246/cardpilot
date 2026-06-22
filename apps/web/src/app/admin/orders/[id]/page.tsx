import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdminPage } from '@/lib/auth';
import { getOrder, listOrderNotes, revealDeliveredPayloads } from '@/lib/services/order';
import { listOrderNotifications } from '@/lib/services/notification';
import { addOrderNoteAction, cancelOrderAction, markPaidAction, refundOrderAction } from '@/app/actions';
import { OrderStatusBadge } from '@/components/badges';
import { fmtDate, yuan } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function AdminOrderDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ err?: string; msg?: string }>;
}) {
  await requireAdminPage();
  const { id } = await params;
  const { err, msg } = await searchParams;

  let order;
  try {
    order = await getOrder(id);
  } catch {
    order = undefined;
  }
  if (!order) notFound();

  const delivered =
    order.status === 'delivered' ? await revealDeliveredPayloads(order) : { items: [] };
  const notifications = await listOrderNotifications(order.id);
  const notes = await listOrderNotes(order.id);

  return (
    <div className="container">
      <Link href="/admin/orders" className="small muted">
        ← 订单列表
      </Link>
      <div className="row spread" style={{ marginTop: 8 }}>
        <h1 style={{ margin: 0 }} className="mono">
          {order.orderNo}
        </h1>
        <OrderStatusBadge status={order.status} />
      </div>

      {err && <div className="notice error">{err}</div>}
      {msg && <div className="notice success">{msg}</div>}

      <div className="card">
        <table className="table">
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
        <p className="muted small">
          邮箱：{order.email ?? '—'} · 创建：{fmtDate(order.createdAt)} · 支付：{fmtDate(order.paidAt)} ·
          发货：{fmtDate(order.deliveredAt)}
        </p>
      </div>

      {order.status === 'pending' && (
        <div className="card">
          <h3>手动支付确认</h3>
          <p className="muted small">
            标记为已支付将立即触发自动发货（占用库存、生成发货记录）。此操作幂等，重复点击不会重复发货。
          </p>
          <div className="row">
            <form action={markPaidAction}>
              <input type="hidden" name="orderId" value={order.id} />
              <button className="btn btn-primary" type="submit">
                标记已支付并发货
              </button>
            </form>
            <form action={cancelOrderAction}>
              <input type="hidden" name="orderId" value={order.id} />
              <button className="btn btn-danger" type="submit">
                取消订单
              </button>
            </form>
          </div>
        </div>
      )}

      {(order.status === 'delivered' || order.status === 'paid') && (
        <div className="card">
          <h3>退款</h3>
          <p className="muted small">
            退款后订单标记为已退款；已发货的卡密将标记为 refunded，<strong>不会重新回到可售库存</strong>（密钥已暴露给买家）。
          </p>
          <form action={refundOrderAction}>
            <input type="hidden" name="orderId" value={order.id} />
            <button className="btn btn-danger" type="submit">
              退款
            </button>
          </form>
        </div>
      )}

      {delivered.items.length > 0 && (
        <div className="card">
          <h3>已发货内容（管理员可见）</h3>
          {delivered.items.map((it) => (
            <div key={it.id} className="payload">
              {it.payload}
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <h3>备注</h3>
        {notes.length === 0 && <p className="muted small">暂无备注。</p>}
        {notes.map((n) => (
          <div key={n.id} style={{ borderBottom: '1px solid var(--border)', padding: '8px 0' }}>
            <div style={{ whiteSpace: 'pre-wrap' }}>{n.body}</div>
            <div className="muted small">
              {n.author} · {fmtDate(n.createdAt)}
            </div>
          </div>
        ))}
        <form action={addOrderNoteAction} style={{ marginTop: 10 }}>
          <input type="hidden" name="orderId" value={order.id} />
          <textarea className="textarea" name="body" placeholder="内部备注（仅管理员可见）" required style={{ minHeight: 70 }} />
          <div style={{ marginTop: 8 }}>
            <button className="btn btn-sm btn-primary" type="submit">
              添加备注
            </button>
          </div>
        </form>
      </div>

      {notifications.length > 0 && (
        <div className="card">
          <h3>通知</h3>
          <table className="table">
            <tbody>
              {notifications.map((n) => (
                <tr key={n.id}>
                  <td className="small">{n.channel}</td>
                  <td className="small mono">{n.target}</td>
                  <td>
                    <span className={`badge ${n.status === 'sent' ? 'ok' : n.status === 'failed' ? 'danger' : ''}`}>
                      {n.status}
                    </span>
                  </td>
                  <td className="muted small">{n.error ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
