import { StoreHeader } from '@/components/headers';
import { lookupOrderAction } from '@/app/actions';

export const dynamic = 'force-dynamic';

export default async function LookupPage({
  searchParams,
}: {
  searchParams: Promise<{ err?: string }>;
}) {
  const { err } = await searchParams;
  return (
    <>
      <StoreHeader />
      <div className="container container-narrow">
        <div className="card">
          <h1>订单查询</h1>
          <p className="muted small">输入下单后获得的查询令牌（或粘贴订单链接），查看订单状态与卡密。</p>
          {err && <div className="notice error">请输入有效的查询令牌或订单链接。</div>}
          <form action={lookupOrderAction}>
            <label className="label">查询令牌 / 订单链接</label>
            <input className="input" name="token" placeholder="如 a1b2c3… 或 http://…/order/a1b2c3…" required />
            <div style={{ marginTop: 14 }}>
              <button className="btn btn-primary" type="submit">
                查询
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
