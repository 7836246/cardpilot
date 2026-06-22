import Link from 'next/link';
import { StoreHeader } from '@/components/headers';
import { publishedByCategory } from '@/lib/services/category';
import { yuan } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const groups = await publishedByCategory();
  const isEmpty = groups.length === 0;

  return (
    <>
      <StoreHeader />
      <div className="container">
        <h1>商品</h1>
        <p className="muted">虚拟商品自动发货 · 支付后即时交付</p>
        {isEmpty ? (
          <div className="card muted">暂无已上架商品。</div>
        ) : (
          groups.map((g) => (
            <section key={g.category?.id ?? 'uncat'} style={{ marginTop: 22 }}>
              <h3>{g.category?.name ?? '未分类'}</h3>
              <div className="grid grid-cards" style={{ marginTop: 12 }}>
                {g.products.map((p) => (
                  <Link key={p.id} href={`/p/${p.slug}`} className="card" style={{ display: 'block' }}>
                    <div className="price">{yuan(p.priceCents, p.currency)}</div>
                    <h3 style={{ margin: '8px 0 6px' }}>{p.name}</h3>
                    <span className={`badge ${p.availableStock > 0 ? 'accent' : 'danger'}`}>
                      {p.availableStock > 0 ? `库存 ${p.availableStock}` : '已售罄'}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </>
  );
}
