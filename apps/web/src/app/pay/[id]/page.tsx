import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@cardpilot/db';
import { StoreHeader } from '@/components/headers';
import { payMockAction } from '@/app/actions';
import { yuan } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function PayPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ err?: string }>;
}) {
  const { id } = await params;
  const { err } = await searchParams;

  const payment = await prisma.payment.findUnique({
    where: { id },
    include: { order: { include: { items: true } } },
  });
  if (!payment) notFound();
  const order = payment.order;

  // Already paid/delivered → straight to the order page.
  if (order.status !== 'pending') {
    return (
      <>
        <StoreHeader />
        <div className="container container-narrow">
          <div className="notice success">该订单已支付。</div>
          <Link className="btn btn-primary" href={`/order/${order.queryToken}`}>
            查看订单与卡密 →
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <StoreHeader />
      <div className="container container-narrow">
        <div className="card">
          <h1>支付订单</h1>
          <p className="muted small mono">{order.orderNo}</p>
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
                  <strong>应付</strong>
                </td>
                <td className="right">
                  <strong className="price">{yuan(order.totalCents, order.currency)}</strong>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {err && <div className="notice error">{err}</div>}

        <div className="card">
          <p className="muted small">
            这是<strong>演示用 Mock 支付渠道</strong>。点击下方按钮模拟支付结果——成功后将通过受签名的
            webhook 回调自动发货。接入真实渠道（Stripe / 易支付）后，这里会跳转到真正的收银台。
          </p>
          <div className="row">
            <form action={payMockAction}>
              <input type="hidden" name="paymentId" value={payment.id} />
              <button className="btn btn-primary" type="submit">
                模拟支付成功
              </button>
            </form>
            <form action={payMockAction}>
              <input type="hidden" name="paymentId" value={payment.id} />
              <input type="hidden" name="fail" value="1" />
              <button className="btn" type="submit">
                模拟支付失败
              </button>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
