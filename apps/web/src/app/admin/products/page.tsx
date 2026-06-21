import Link from 'next/link';
import type { ProductStatus } from '@cardpilot/db';
import { requireAdminPage } from '@/lib/auth';
import { countProducts, listProducts } from '@/lib/services/product';
import { bulkProductAction, createProductAction } from '@/app/actions';
import { ProductStatusBadge } from '@/components/badges';
import { Pager } from '@/components/pager';
import { yuan } from '@/lib/format';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 20;
const STATUSES: (ProductStatus | '')[] = ['', 'draft', 'published', 'unpublished', 'archived'];

export default async function AdminProducts({
  searchParams,
}: {
  searchParams: Promise<{ err?: string; msg?: string; q?: string; status?: string; page?: string }>;
}) {
  await requireAdminPage();
  const sp = await searchParams;
  const q = sp.q?.trim() || undefined;
  const status = (sp.status as ProductStatus) || undefined;
  const page = Math.max(1, Number(sp.page ?? 1));

  const opts = { search: q, status };
  const [products, total] = await Promise.all([
    listProducts({ ...opts, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    countProducts(opts),
  ]);

  return (
    <div className="container">
      <div className="row spread">
        <h1>商品</h1>
        <a className="btn btn-sm" href="/api/export/inventory">
          导出库存 CSV
        </a>
      </div>
      {sp.err && <div className="notice error">{sp.err}</div>}
      {sp.msg && <div className="notice success">{sp.msg}</div>}

      <div className="card">
        <form method="get" className="row" style={{ marginBottom: 14 }}>
          <input className="input" name="q" defaultValue={q ?? ''} placeholder="搜索名称 / slug" style={{ flex: 1, minWidth: 180 }} />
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

        <form action={bulkProductAction}>
          <table className="table">
            <thead>
              <tr>
                <th></th>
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
                  <td colSpan={6} className="muted">
                    没有匹配的商品。
                  </td>
                </tr>
              )}
              {products.map((p) => (
                <tr key={p.id}>
                  <td>
                    <input type="checkbox" name="ids" value={p.id} aria-label={`选择 ${p.name}`} />
                  </td>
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
          {products.length > 0 && (
            <div className="row" style={{ marginTop: 10 }}>
              <span className="muted small">选中后批量：</span>
              <select className="select" name="bulkAction" defaultValue="publish" style={{ width: 130 }}>
                <option value="publish">上架</option>
                <option value="unpublish">下架</option>
                <option value="archive">归档</option>
              </select>
              <button className="btn btn-sm" type="submit">
                应用
              </button>
            </div>
          )}
        </form>
        <Pager page={page} pageSize={PAGE_SIZE} total={total} query={{ q, status }} />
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
          <label className="label">低库存预警阈值（0 = 关闭）</label>
          <input className="input" name="lowStockThreshold" type="number" min="0" defaultValue="0" />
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
