import type { OrderStatus, ProductStatus } from '@cardpilot/db';

const PRODUCT: Record<ProductStatus, { label: string; cls: string }> = {
  draft: { label: '草稿', cls: '' },
  published: { label: '已上架', cls: 'ok' },
  unpublished: { label: '已下架', cls: 'warn' },
  archived: { label: '已归档', cls: 'danger' },
};

const ORDER: Record<OrderStatus, { label: string; cls: string }> = {
  pending: { label: '待支付', cls: 'warn' },
  paid: { label: '已支付', cls: 'accent' },
  delivering: { label: '发货中', cls: 'accent' },
  delivered: { label: '已发货', cls: 'ok' },
  failed: { label: '失败', cls: 'danger' },
  cancelled: { label: '已取消', cls: '' },
  refunded: { label: '已退款', cls: '' },
};

export function ProductStatusBadge({ status }: { status: ProductStatus }) {
  const s = PRODUCT[status];
  return <span className={`badge ${s.cls}`}>{s.label}</span>;
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const s = ORDER[status];
  return <span className={`badge ${s.cls}`}>{s.label}</span>;
}
