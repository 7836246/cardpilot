import Link from 'next/link';

export function Pager({
  page,
  pageSize,
  total,
  query,
}: {
  page: number;
  pageSize: number;
  total: number;
  query: Record<string, string | undefined>;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) if (v) q.set(k, v);
    q.set('page', String(p));
    return `?${q.toString()}`;
  };
  return (
    <div className="row spread" style={{ marginTop: 12 }}>
      <span className="muted small">
        共 {total} 条 · 第 {page}/{pages} 页
      </span>
      <span className="row">
        {page > 1 ? (
          <Link className="btn btn-sm" href={href(page - 1)}>
            ← 上一页
          </Link>
        ) : (
          <span className="btn btn-sm" style={{ opacity: 0.4 }}>
            ← 上一页
          </span>
        )}
        {page < pages ? (
          <Link className="btn btn-sm" href={href(page + 1)}>
            下一页 →
          </Link>
        ) : (
          <span className="btn btn-sm" style={{ opacity: 0.4 }}>
            下一页 →
          </span>
        )}
      </span>
    </div>
  );
}
