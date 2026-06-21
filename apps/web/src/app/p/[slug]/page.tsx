import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StoreHeader } from '@/components/headers';
import { createOrderAction } from '@/app/actions';
import { getProduct, type ProductWithStock } from '@/lib/services/product';
import { yuan } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ err?: string }>;
}) {
  const { slug } = await params;
  const { err } = await searchParams;

  let product: ProductWithStock | undefined;
  try {
    product = await getProduct(slug);
  } catch {
    product = undefined;
  }
  if (!product || product.status !== 'published') notFound();

  const soldOut = product.availableStock <= 0;

  return (
    <>
      <StoreHeader />
      <div className="container container-narrow">
        <Link href="/" className="small muted">
          ← 返回商店
        </Link>
        <div className="card" style={{ marginTop: 12 }}>
          <h1>{product.name}</h1>
          <div className="price">{yuan(product.priceCents, product.currency)}</div>
          <p className="muted" style={{ whiteSpace: 'pre-wrap' }}>
            {product.description ?? ''}
          </p>
          <span className={`badge ${soldOut ? 'danger' : 'accent'}`}>
            {soldOut ? '已售罄' : `库存 ${product.availableStock}`}
          </span>
        </div>

        {err && <div className="notice error">{err}</div>}

        {!soldOut && (
          <form action={createOrderAction} className="card">
            <h3>下单</h3>
            <input type="hidden" name="productId" value={product.id} />
            <input type="hidden" name="slug" value={product.slug} />
            <label className="label">数量</label>
            <input
              className="input"
              type="number"
              name="quantity"
              defaultValue={1}
              min={1}
              max={product.availableStock}
            />
            <label className="label">邮箱（选填,用于接收订单凭据）</label>
            <input className="input" type="email" name="email" placeholder="you@example.com" />
            <label className="label">优惠码（选填）</label>
            <input className="input" name="couponCode" placeholder="如有优惠码请填写" />
            <div style={{ marginTop: 16 }}>
              <button className="btn btn-primary" type="submit">
                创建订单
              </button>
            </div>
            <p className="muted small" style={{ marginTop: 10 }}>
              下单后将进入订单页。本演示为手动支付确认（由管理员标记支付后自动发货）。
            </p>
          </form>
        )}
      </div>
    </>
  );
}
