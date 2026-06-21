import Link from 'next/link';
import { getSettings } from '@/lib/services/settings';

export async function StoreHeader() {
  const settings = await getSettings();
  return (
    <div className="topbar">
      <Link href="/" className="brand">
        {settings.storeName}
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
