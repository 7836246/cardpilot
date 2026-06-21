import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="container container-narrow" style={{ textAlign: 'center', paddingTop: 80 }}>
      <div style={{ fontSize: 64, fontWeight: 800, color: 'var(--accent)' }}>404</div>
      <h1>页面不存在</h1>
      <p className="muted">你访问的页面不存在，或已被移动。</p>
      <Link className="btn btn-primary" href="/">
        返回首页
      </Link>
    </div>
  );
}
