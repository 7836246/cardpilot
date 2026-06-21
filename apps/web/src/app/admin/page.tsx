import Link from 'next/link';
import { prisma } from '@cardpilot/db';
import { requireAdminPage } from '@/lib/auth';
import { listLowStock } from '@/lib/services/product';
import { yuan } from '@/lib/format';

export const dynamic = 'force-dynamic';

function Stat({ n, l }: { n: number | string; l: string }) {
  return (
    <div className="card stat">
      <div className="n">{n}</div>
      <div className="l">{l}</div>
    </div>
  );
}

export default async function Dashboard() {
  await requireAdminPage();
  const [products, published, orders, pending, delivered, available, lowStock] = await Promise.all([
    prisma.product.count(),
    prisma.product.count({ where: { status: 'published' } }),
    prisma.order.count(),
    prisma.order.count({ where: { status: 'pending' } }),
    prisma.order.count({ where: { status: 'delivered' } }),
    prisma.inventoryItem.count({ where: { status: 'available' } }),
    listLowStock(),
  ]);

  return (
    <div className="container">
      <h1>概览</h1>
      <div className="grid grid-stats" style={{ marginTop: 16 }}>
        <Stat n={products} l={`商品（${published} 已上架）`} />
        <Stat n={available} l="可用库存" />
        <Stat n={orders} l="订单总数" />
        <Stat n={pending} l="待支付订单" />
        <Stat n={delivered} l="已发货订单" />
      </div>

      {lowStock.length > 0 && (
        <div className="card" style={{ borderColor: 'rgba(241,196,15,0.4)' }}>
          <h3>
            <span className="badge warn">库存预警</span> {lowStock.length} 个商品需补货
          </h3>
          <table className="table">
            <tbody>
              {lowStock.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link href={`/admin/products/${p.id}`}>{p.name}</Link>
                  </td>
                  <td>{yuan(p.priceCents, p.currency)}</td>
                  <td className="right">
                    <span className="badge danger">
                      可用 {p.availableStock} ≤ 阈值 {p.lowStockThreshold}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="card" style={{ marginTop: 8 }}>
        <h3>快捷入口</h3>
        <div className="row">
          <Link className="btn" href="/admin/products">
            管理商品
          </Link>
          <Link className="btn" href="/admin/orders">
            管理订单
          </Link>
          <Link className="btn" href="/admin/audit">
            审计日志
          </Link>
          <Link className="btn" href="/docs">
            API 文档
          </Link>
          <Link className="btn" href="/api/openapi.json">
            OpenAPI JSON
          </Link>
        </div>
      </div>
    </div>
  );
}
