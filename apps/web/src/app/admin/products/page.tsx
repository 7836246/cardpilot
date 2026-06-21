import Link from 'next/link';
import { requireAdminPage } from '@/lib/auth';
import { listProducts } from '@/lib/services/product';
import { createProductAction } from '@/app/actions';
import { ProductStatusBadge } from '@/components/badges';
import { yuan } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function AdminProducts({
  searchParams,
}: {
  searchParams: Promise<{ err?: string; msg?: string }>;
}) {
  await requireAdminPage();
  const { err, msg } = await searchParams;
  const products = await listProducts();

  return (
    <div className="container">
      <h1>商品</h1>
      {err && <div className="notice error">{err}</div>}
      {msg && <div className="notice success">{msg}</div>}

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>名称</th>
              <th>价格</th>
              <th>库存</th>
              <th>状态</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {products.length === 0 && (
              <tr>
                <td colSpan={5} className="muted">
                  还没有商品，使用下方表单创建。
                </td>
              </tr>
            )}
            {products.map((p) => (
              <tr key={p.id}>
                <td>
                  <Link href={`/admin/products/${p.id}`}>{p.name}</Link>
                  <div className="muted small mono">{p.slug}</div>
                </td>
                <td>{yuan(p.priceCents, p.currency)}</td>
                <td>{p.availableStock}</td>
                <td>
                  <ProductStatusBadge status={p.status} />
                </td>
                <td className="right">
                  <Link className="btn btn-sm" href={`/admin/products/${p.id}`}>
                    管理
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>新建商品</h3>
        <form action={createProductAction}>
          <label className="label">名称</label>
          <input className="input" name="name" required placeholder="例如：Netflix 兑换码" />
          <div className="row" style={{ gap: 16 }}>
            <div style={{ flex: 1 }}>
              <label className="label">价格（元）</label>
              <input className="input" name="price" type="number" step="0.01" min="0" defaultValue="9.90" />
            </div>
            <div style={{ flex: 1 }}>
              <label className="label">发货类型</label>
              <select className="select" name="deliveryType" defaultValue="card_key">
                <option value="card_key">卡密 card_key</option>
                <option value="account">账号 account</option>
                <option value="link">链接 link</option>
                <option value="text">文本 text</option>
                <option value="custom_payload">自定义 custom_payload</option>
              </select>
            </div>
          </div>
          <label className="label">描述</label>
          <textarea className="textarea" name="description" placeholder="商品说明（可选）" />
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
