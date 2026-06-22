import Link from 'next/link';
import { isAdmin } from '@/lib/auth';
import { logoutAction } from '@/app/actions';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await isAdmin();
  return (
    <>
      <div className="topbar">
        <Link href={admin ? '/admin' : '/'} className="brand">
          Card<span>Pilot</span> 管理
        </Link>
        {admin && (
          <nav>
            <Link href="/admin">概览</Link>
            <Link href="/admin/products">商品</Link>
            <Link href="/admin/categories">分类</Link>
            <Link href="/admin/orders">订单</Link>
            <Link href="/admin/coupons">优惠码</Link>
            <Link href="/admin/webhooks">Webhook</Link>
            <Link href="/admin/audit">审计</Link>
            <Link href="/admin/settings">设置</Link>
          </nav>
        )}
        {admin && (
          <form action={logoutAction}>
            <button className="btn btn-sm" type="submit">
              退出
            </button>
          </form>
        )}
      </div>
      {children}
    </>
  );
}
