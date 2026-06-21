export function yuan(cents: number, currency = 'CNY'): string {
  const symbol = currency === 'CNY' ? '¥' : '';
  return `${symbol}${(cents / 100).toFixed(2)}`;
}

export function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return '—';
  const date = typeof d === 'string' ? new Date(d) : d;
  return date.toLocaleString('zh-CN', { hour12: false });
}
