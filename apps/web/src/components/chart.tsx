import type { DayBucket } from '@/lib/services/analytics';
import { yuan } from '@/lib/format';

/** Tiny dependency-free SVG bar chart of daily revenue. */
export function RevenueChart({ data }: { data: DayBucket[] }) {
  const max = Math.max(1, ...data.map((d) => d.revenueCents));
  const n = data.length;
  const slot = 100 / n;
  return (
    <svg viewBox="0 0 100 44" preserveAspectRatio="none" style={{ width: '100%', height: 160 }} role="img" aria-label="近 14 天营收">
      {data.map((d, i) => {
        const h = (d.revenueCents / max) * 38;
        return (
          <g key={d.date}>
            <rect
              x={i * slot + slot * 0.15}
              y={40 - h}
              width={slot * 0.7}
              height={Math.max(h, d.revenueCents > 0 ? 0.6 : 0)}
              fill="var(--accent)"
              rx="0.6"
            >
              <title>{`${d.date} · ${yuan(d.revenueCents)} · ${d.orderCount} 单`}</title>
            </rect>
          </g>
        );
      })}
      <line x1="0" y1="40" x2="100" y2="40" stroke="var(--border)" strokeWidth="0.3" />
    </svg>
  );
}
