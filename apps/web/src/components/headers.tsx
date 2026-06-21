import Link from 'next/link';

export function StoreHeader() {
  return (
    <div className="topbar">
      <Link href="/" className="brand">
        Card<span>Pilot</span>
      </Link>
      <nav>
        <Link href="/">商店</Link>
      </nav>
      <Link href="/admin" className="small muted">
        管理后台 →
      </Link>
    </div>
  );
}
