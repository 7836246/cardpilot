import { requireAdminPage } from '@/lib/auth';
import { listCategories } from '@/lib/services/category';
import { createCategoryAction } from '@/app/actions';

export const dynamic = 'force-dynamic';

export default async function AdminCategories({
  searchParams,
}: {
  searchParams: Promise<{ err?: string; msg?: string }>;
}) {
  await requireAdminPage();
  const sp = await searchParams;
  const categories = await listCategories();

  return (
    <div className="container">
      <h1>商品分类</h1>
      {sp.err && <div className="notice error">{sp.err}</div>}
      {sp.msg && <div className="notice success">{sp.msg}</div>}

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>名称</th>
              <th>slug</th>
              <th>排序</th>
            </tr>
          </thead>
          <tbody>
            {categories.length === 0 && (
              <tr>
                <td colSpan={3} className="muted">
                  还没有分类。商品默认归入「未分类」。
                </td>
              </tr>
            )}
            {categories.map((c) => (
              <tr key={c.id}>
                <td>{c.name}</td>
                <td className="mono small">{c.slug}</td>
                <td>{c.sortOrder}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>新建分类</h3>
        <form action={createCategoryAction} className="row">
          <input className="input" name="name" placeholder="分类名称" required style={{ flex: 1, minWidth: 160 }} />
          <input className="input" name="sortOrder" type="number" defaultValue="0" style={{ width: 100 }} />
          <button className="btn btn-primary" type="submit">
            创建
          </button>
        </form>
        <p className="muted small" style={{ marginTop: 8 }}>
          在商品详情页可为商品选择分类。
        </p>
      </div>
    </div>
  );
}
