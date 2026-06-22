import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdminPage } from '@/lib/auth';
import { getProduct, type ProductWithStock } from '@/lib/services/product';
import { inventorySummary, listBatches } from '@/lib/services/inventory';
import { listCategories } from '@/lib/services/category';
import {
  bulkInvalidateInventoryAction,
  importInventoryAction,
  transitionProductAction,
  updateProductAction,
} from '@/app/actions';
import { ProductStatusBadge } from '@/components/badges';
import { fmtDate, yuan } from '@/lib/format';

export const dynamic = 'force-dynamic';

function TransitionButton({ id, action, label }: { id: string; action: string; label: string }) {
  return (
    <form action={transitionProductAction} style={{ display: 'inline' }}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value={action} />
      <button className="btn btn-sm" type="submit">
        {label}
      </button>
    </form>
  );
}

export default async function AdminProductDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ err?: string; msg?: string }>;
}) {
  await requireAdminPage();
  const { id } = await params;
  const { err, msg } = await searchParams;

  let product: ProductWithStock | undefined;
  try {
    product = await getProduct(id);
  } catch {
    product = undefined;
  }
  if (!product) notFound();
  const summary = await inventorySummary(product.id);
  const categories = await listCategories();
  const batches = await listBatches(product.id);

  return (
    <div className="container">
      <Link href="/admin/products" className="small muted">
        ← 商品列表
      </Link>
      <div className="row spread" style={{ marginTop: 8 }}>
        <h1 style={{ margin: 0 }}>{product.name}</h1>
        <ProductStatusBadge status={product.status} />
      </div>

      {err && <div className="notice error">{err}</div>}
      {msg && <div className="notice success">{msg}</div>}

      <div className="card">
        <div className="row">
          <TransitionButton id={product.id} action="publish" label="上架" />
          <TransitionButton id={product.id} action="unpublish" label="下架" />
          <TransitionButton id={product.id} action="archive" label="归档" />
          <Link className="btn btn-sm" href={`/p/${product.slug}`}>
            查看店面页 →
          </Link>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <div className="card">
          <h3>库存概况</h3>
          <table className="table">
            <tbody>
              <tr>
                <td>可用</td>
                <td className="right">{summary.available}</td>
              </tr>
              <tr>
                <td>已发货</td>
                <td className="right">{summary.delivered}</td>
              </tr>
              <tr>
                <td>已占用</td>
                <td className="right">{summary.reserved}</td>
              </tr>
              <tr>
                <td>无效 / 退款</td>
                <td className="right">
                  {summary.invalid} / {summary.refunded}
                </td>
              </tr>
              <tr>
                <td>
                  <strong>总计</strong>
                </td>
                <td className="right">
                  <strong>{summary.total}</strong>
                </td>
              </tr>
            </tbody>
          </table>
          {summary.available > 0 && (
            <form action={bulkInvalidateInventoryAction} style={{ marginTop: 8 }}>
              <input type="hidden" name="productId" value={product.id} />
              <button className="btn btn-sm btn-danger" type="submit">
                作废全部可用库存（{summary.available}）
              </button>
            </form>
          )}
        </div>

        <div className="card">
          <h3>编辑</h3>
          <form action={updateProductAction}>
            <input type="hidden" name="id" value={product.id} />
            <label className="label">名称</label>
            <input className="input" name="name" defaultValue={product.name} />
            <label className="label">价格（元）</label>
            <input
              className="input"
              name="price"
              type="number"
              step="0.01"
              min="0"
              defaultValue={(product.priceCents / 100).toFixed(2)}
            />
            <label className="label">低库存预警阈值（0 = 关闭）</label>
            <input className="input" name="lowStockThreshold" type="number" min="0" defaultValue={product.lowStockThreshold} />
            <label className="label">分类</label>
            <select className="select" name="categoryId" defaultValue={product.categoryId ?? ''}>
              <option value="">未分类</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <label className="label">描述</label>
            <textarea className="textarea" name="description" defaultValue={product.description ?? ''} />
            <div style={{ marginTop: 12 }}>
              <button className="btn btn-primary" type="submit">
                保存
              </button>
              <span className="muted small" style={{ marginLeft: 10 }}>
                当前价 {yuan(product.priceCents, product.currency)}
              </span>
            </div>
          </form>
        </div>
      </div>

      {batches.length > 0 && (
        <div className="card">
          <h3>库存批次</h3>
          <table className="table">
            <thead>
              <tr>
                <th>批次备注</th>
                <th>导入数</th>
                <th>剩余可用</th>
                <th>时间</th>
              </tr>
            </thead>
            <tbody>
              {batches.map((b) => (
                <tr key={b.id}>
                  <td>{b.note ?? '—'}</td>
                  <td>{b.total}</td>
                  <td>{b.available}</td>
                  <td className="muted small">{fmtDate(b.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="card">
        <h3>导入库存</h3>
        <p className="muted small">每行一条（卡密 / 账号 / 链接等）。重复内容会自动去重。</p>
        <form action={importInventoryAction}>
          <input type="hidden" name="productId" value={product.id} />
          <textarea
            className="textarea"
            name="items"
            placeholder={'CODE-AAAA-0001\nCODE-AAAA-0002\nCODE-AAAA-0003'}
            required
          />
          <label className="label">批次备注（可选）</label>
          <input className="input" name="note" placeholder="例如：2026-06 第一批" />
          <div style={{ marginTop: 12 }}>
            <button className="btn btn-primary" type="submit">
              导入
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
