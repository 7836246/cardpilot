import Link from 'next/link';
import { StoreHeader } from '@/components/headers';
import { listProducts } from '@/lib/services/product';
import { yuan } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const products = await listProducts({ publishedOnly: true });
  return (
    <>
      <StoreHeader />
      <div className="container">
        <h1>商品</h1>
        <p className="muted">虚拟商品自动发货 · 支付后即时交付</p>
        {products.length === 0 ? (
          <div className="card muted">暂无已上架商品。</div>
        ) : (
          <div className="grid grid-cards" style={{ marginTop: 18 }}>
            {products.map((p) => (
              <Link key={p.id} href={`/p/${p.slug}`} className="card" style={{ display: 'block' }}>
                <div className="price">{yuan(p.priceCents, p.currency)}</div>
                <h3 style={{ margin: '8px 0 6px' }}>{p.name}</h3>
                <p className="muted small" style={{ minHeight: 38 }}>
                  {p.description ?? ''}
                </p>
                <span className={`badge ${p.availableStock > 0 ? 'accent' : 'danger'}`}>
                  {p.availableStock > 0 ? `库存 ${p.availableStock}` : '已售罄'}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
