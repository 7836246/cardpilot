import type { Delivery, Order, OrderItem, Product } from '@cardpilot/db';
import type { ProductWithStock } from './services/product';

function money(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function productDTO(p: ProductWithStock) {
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    priceCents: p.priceCents,
    price: money(p.priceCents),
    currency: p.currency,
    status: p.status,
    deliveryType: p.deliveryType,
    sortOrder: p.sortOrder,
    availableStock: p.availableStock,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

type OrderWithRel = Order & { items: OrderItem[]; delivery: Delivery | null };

export function orderDTO(o: OrderWithRel) {
  return {
    id: o.id,
    orderNo: o.orderNo,
    email: o.email,
    status: o.status,
    totalCents: o.totalCents,
    total: money(o.totalCents),
    discountCents: o.discountCents,
    couponCode: o.couponCode,
    currency: o.currency,
    delivered: Boolean(o.delivery),
    deliveredCount: o.delivery?.itemIds.length ?? 0,
    items: o.items.map((it) => ({
      productId: it.productId,
      productName: it.productName,
      unitCents: it.unitCents,
      unit: money(it.unitCents),
      quantity: it.quantity,
    })),
    createdAt: o.createdAt,
    paidAt: o.paidAt,
    deliveredAt: o.deliveredAt,
  };
}
