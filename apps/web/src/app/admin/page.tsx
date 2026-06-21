import Link from 'next/link';
import { prisma } from '@cardpilot/db';
import { requireAdminPage } from '@/lib/auth';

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
  const [products, published, orders, pending, delivered, available] = await Promise.all([
    prisma.product.count(),
    prisma.product.count({ where: { status: 'published' } }),
    prisma.order.count(),
    prisma.order.count({ where: { status: 'pending' } }),
    prisma.order.count({ where: { status: 'delivered' } }),
    prisma.inventoryItem.count({ where: { status: 'available' } }),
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
          <Link className="btn" href="/api/openapi.json">
            OpenAPI
          </Link>
        </div>
      </div>
    </div>
  );
}
