'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import type { DeliveryType } from '@cardpilot/db';
import { AppError } from '@/lib/errors';
import {
  checkAdminCredentials,
  createAdminSession,
  destroyAdminSession,
  requireAdmin,
} from '@/lib/auth';
import { randomUUID } from 'node:crypto';
import { prisma } from '@cardpilot/db';
import { writeAudit } from '@/lib/audit';
import { bulkSetStatus, createProduct, setProductStatus, updateProduct } from '@/lib/services/product';
import { importInventory, invalidateAvailable } from '@/lib/services/inventory';
import { addOrderNote, cancelOrder, createOrder, markOrderPaid, refundOrder } from '@/lib/services/order';
import { createPayment, handleWebhook } from '@/lib/services/payment';
import { signMockEvent } from '@/lib/payments/mock';
import { updateSettings } from '@/lib/services/settings';
import { createApiKey, revokeApiKey } from '@/lib/services/apikeys';
import { createCoupon, setCouponActive } from '@/lib/services/coupon';
import { createSubscription, setSubscriptionActive } from '@/lib/services/webhooks';
import { createCategory } from '@/lib/services/category';

function errMsg(e: unknown, fallback: string): string {
  return e instanceof AppError ? e.message : fallback;
}

// ---------- auth ----------

export async function loginAction(formData: FormData) {
  const username = String(formData.get('username') ?? '');
  const password = String(formData.get('password') ?? '');
  if (!checkAdminCredentials(username, password)) {
    await writeAudit({ actorType: 'human', actorId: username, action: 'admin.login', ok: false });
    redirect('/admin/login?error=1');
  }
  await createAdminSession();
  await writeAudit({ actorType: 'human', actorId: username, action: 'admin.login', ok: true });
  redirect('/admin');
}

export async function logoutAction() {
  await destroyAdminSession();
  redirect('/admin/login');
}

// ---------- products ----------

export async function createProductAction(formData: FormData) {
  await requireAdmin();
  const name = String(formData.get('name') ?? '').trim();
  const priceYuan = Number(formData.get('price') ?? 0);
  const description = String(formData.get('description') ?? '').trim() || undefined;
  const deliveryType = (String(formData.get('deliveryType') ?? 'card_key') || 'card_key') as DeliveryType;

  let productId: string;
  try {
    const product = await createProduct({
      name,
      priceCents: Math.round(priceYuan * 100),
      description,
      deliveryType,
      lowStockThreshold: Number(formData.get('lowStockThreshold') ?? 0) || 0,
    });
    productId = product.id;
    await writeAudit({
      actorType: 'human',
      actorId: 'admin',
      action: 'product.create',
      resourceType: 'product',
      resourceId: product.id,
      riskLevel: 'medium',
    });
  } catch (e) {
    redirect(`/admin/products?err=${encodeURIComponent(errMsg(e, '创建商品失败'))}`);
  }
  revalidatePath('/admin/products');
  redirect(`/admin/products/${productId}`);
}

export async function updateProductAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const name = String(formData.get('name') ?? '').trim();
  const priceYuan = Number(formData.get('price') ?? 0);
  const description = String(formData.get('description') ?? '').trim() || null;
  try {
    await updateProduct(id, {
      name,
      priceCents: Math.round(priceYuan * 100),
      description,
      lowStockThreshold: Number(formData.get('lowStockThreshold') ?? 0) || 0,
      categoryId: String(formData.get('categoryId') ?? '') || null,
    });
    await writeAudit({
      actorType: 'human',
      actorId: 'admin',
      action: 'product.update',
      resourceType: 'product',
      resourceId: id,
      riskLevel: 'medium',
    });
  } catch (e) {
    redirect(`/admin/products/${id}?err=${encodeURIComponent(errMsg(e, '更新失败'))}`);
  }
  revalidatePath(`/admin/products/${id}`);
  redirect(`/admin/products/${id}?msg=${encodeURIComponent('已保存')}`);
}

export async function bulkProductAction(formData: FormData) {
  await requireAdmin();
  const ids = formData.getAll('ids').map(String).filter(Boolean);
  const action = String(formData.get('bulkAction') ?? '') as 'publish' | 'unpublish' | 'archive';
  if (ids.length === 0) redirect(`/admin/products?err=${encodeURIComponent('未选择商品')}`);
  let n = 0;
  try {
    n = await bulkSetStatus(ids, action);
    await writeAudit({ actorType: 'human', actorId: 'admin', action: `product.bulk_${action}`, riskLevel: 'medium', input: { count: ids.length } });
  } catch (e) {
    redirect(`/admin/products?err=${encodeURIComponent(errMsg(e, '批量操作失败'))}`);
  }
  revalidatePath('/admin/products');
  redirect(`/admin/products?msg=${encodeURIComponent(`已批量处理 ${n} 个商品`)}`);
}

export async function bulkInvalidateInventoryAction(formData: FormData) {
  await requireAdmin();
  const productId = String(formData.get('productId') ?? '');
  try {
    const r = await invalidateAvailable(productId);
    await writeAudit({ actorType: 'human', actorId: 'admin', action: 'inventory.invalidate', resourceType: 'product', resourceId: productId, riskLevel: 'high', result: r });
    revalidatePath(`/admin/products/${productId}`);
    redirect(`/admin/products/${productId}?msg=${encodeURIComponent(`已作废 ${r.invalidated} 条可用库存`)}`);
  } catch (e) {
    if (e instanceof AppError) redirect(`/admin/products/${productId}?err=${encodeURIComponent(e.message)}`);
    throw e;
  }
}

export async function transitionProductAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const action = String(formData.get('action') ?? '') as 'publish' | 'unpublish' | 'archive';
  try {
    await setProductStatus(id, action);
    await writeAudit({
      actorType: 'human',
      actorId: 'admin',
      action: `product.${action}`,
      resourceType: 'product',
      resourceId: id,
      riskLevel: 'medium',
    });
  } catch (e) {
    redirect(`/admin/products/${id}?err=${encodeURIComponent(errMsg(e, '操作失败'))}`);
  }
  revalidatePath(`/admin/products/${id}`);
  revalidatePath('/admin/products');
  redirect(`/admin/products/${id}?msg=${encodeURIComponent('状态已更新')}`);
}

// ---------- inventory ----------

export async function importInventoryAction(formData: FormData) {
  await requireAdmin();
  const productId = String(formData.get('productId') ?? '');
  const text = String(formData.get('items') ?? '');
  const note = String(formData.get('note') ?? '').trim() || undefined;
  try {
    const result = await importInventory({ productId, items: text.split(/\r?\n/), note });
    await writeAudit({
      actorType: 'human',
      actorId: 'admin',
      action: 'inventory.import',
      resourceType: 'product',
      resourceId: productId,
      riskLevel: 'medium',
      result,
    });
    revalidatePath(`/admin/products/${productId}`);
    redirect(
      `/admin/products/${productId}?msg=${encodeURIComponent(
        `导入成功 ${result.imported} 条，跳过重复 ${result.skippedDuplicates} 条`,
      )}`,
    );
  } catch (e) {
    if (e instanceof AppError) {
      redirect(`/admin/products/${productId}?err=${encodeURIComponent(e.message)}`);
    }
    throw e;
  }
}

// ---------- orders ----------

export async function markPaidAction(formData: FormData) {
  await requireAdmin();
  const orderId = String(formData.get('orderId') ?? '');
  try {
    await markOrderPaid(orderId);
    await writeAudit({
      actorType: 'human',
      actorId: 'admin',
      action: 'order.mark_paid',
      resourceType: 'order',
      resourceId: orderId,
      riskLevel: 'high',
    });
  } catch (e) {
    redirect(`/admin/orders/${orderId}?err=${encodeURIComponent(errMsg(e, '操作失败'))}`);
  }
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath('/admin/orders');
  redirect(`/admin/orders/${orderId}?msg=${encodeURIComponent('已标记支付并发货')}`);
}

// ---------- storefront ----------

export async function createOrderAction(formData: FormData) {
  const productId = String(formData.get('productId') ?? '');
  const slug = String(formData.get('slug') ?? '');
  const quantity = Math.max(1, Number(formData.get('quantity') ?? 1));
  const email = String(formData.get('email') ?? '').trim() || undefined;
  const couponCode = String(formData.get('couponCode') ?? '').trim() || undefined;
  let paymentId: string;
  try {
    const order = await createOrder({ items: [{ productId, quantity }], email, couponCode });
    await writeAudit({
      actorType: 'human',
      actorId: email ?? 'guest',
      action: 'order.create',
      resourceType: 'order',
      resourceId: order.id,
      riskLevel: 'low',
    });
    const provider = process.env.DEFAULT_PAYMENT_PROVIDER || 'mock';
    const payment = await createPayment(order.id, provider);
    paymentId = payment.paymentId;
  } catch (e) {
    redirect(`/p/${slug}?err=${encodeURIComponent(errMsg(e, '下单失败'))}`);
  }
  redirect(`/pay/${paymentId}`);
}

export async function cancelOrderAction(formData: FormData) {
  await requireAdmin();
  const orderId = String(formData.get('orderId') ?? '');
  try {
    await cancelOrder(orderId);
    await writeAudit({ actorType: 'human', actorId: 'admin', action: 'order.cancel', resourceType: 'order', resourceId: orderId, riskLevel: 'high' });
  } catch (e) {
    redirect(`/admin/orders/${orderId}?err=${encodeURIComponent(errMsg(e, '取消失败'))}`);
  }
  revalidatePath(`/admin/orders/${orderId}`);
  redirect(`/admin/orders/${orderId}?msg=${encodeURIComponent('订单已取消')}`);
}

export async function addOrderNoteAction(formData: FormData) {
  await requireAdmin();
  const orderId = String(formData.get('orderId') ?? '');
  const body = String(formData.get('body') ?? '');
  try {
    await addOrderNote(orderId, body);
    await writeAudit({ actorType: 'human', actorId: 'admin', action: 'order.note', resourceType: 'order', resourceId: orderId, riskLevel: 'low' });
  } catch (e) {
    redirect(`/admin/orders/${orderId}?err=${encodeURIComponent(errMsg(e, '添加备注失败'))}`);
  }
  revalidatePath(`/admin/orders/${orderId}`);
  redirect(`/admin/orders/${orderId}?msg=${encodeURIComponent('备注已添加')}`);
}

export async function refundOrderAction(formData: FormData) {
  await requireAdmin();
  const orderId = String(formData.get('orderId') ?? '');
  try {
    await refundOrder(orderId);
    await writeAudit({ actorType: 'human', actorId: 'admin', action: 'order.refund', resourceType: 'order', resourceId: orderId, riskLevel: 'high' });
  } catch (e) {
    redirect(`/admin/orders/${orderId}?err=${encodeURIComponent(errMsg(e, '退款失败'))}`);
  }
  revalidatePath(`/admin/orders/${orderId}`);
  redirect(`/admin/orders/${orderId}?msg=${encodeURIComponent('订单已退款')}`);
}

// ---------- coupons ----------

export async function createCouponAction(formData: FormData) {
  await requireAdmin();
  const type = String(formData.get('type') ?? 'percent') === 'fixed' ? 'fixed' : 'percent';
  const rawValue = Number(formData.get('value') ?? 0);
  // percent uses the number as-is; fixed is entered in yuan → cents
  const value = type === 'fixed' ? Math.round(rawValue * 100) : Math.round(rawValue);
  const maxUsesRaw = Number(formData.get('maxUses') ?? 0);
  const expiresRaw = String(formData.get('expiresAt') ?? '').trim();
  try {
    await createCoupon({
      code: String(formData.get('code') ?? ''),
      type,
      value,
      maxUses: maxUsesRaw > 0 ? maxUsesRaw : null,
      expiresAt: expiresRaw ? new Date(expiresRaw) : null,
    });
    await writeAudit({ actorType: 'human', actorId: 'admin', action: 'coupon.create', riskLevel: 'medium' });
  } catch (e) {
    redirect(`/admin/coupons?err=${encodeURIComponent(errMsg(e, '创建失败'))}`);
  }
  redirect(`/admin/coupons?msg=${encodeURIComponent('优惠码已创建')}`);
}

export async function toggleCouponAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const active = String(formData.get('active') ?? '') === '1';
  try {
    await setCouponActive(id, active);
  } catch (e) {
    redirect(`/admin/coupons?err=${encodeURIComponent(errMsg(e, '操作失败'))}`);
  }
  redirect(`/admin/coupons?msg=${encodeURIComponent(active ? '已启用' : '已停用')}`);
}

export async function createCategoryAction(formData: FormData) {
  await requireAdmin();
  try {
    await createCategory(String(formData.get('name') ?? ''), Number(formData.get('sortOrder') ?? 0) || 0);
    await writeAudit({ actorType: 'human', actorId: 'admin', action: 'category.create', riskLevel: 'low' });
  } catch (e) {
    redirect(`/admin/categories?err=${encodeURIComponent(errMsg(e, '创建失败'))}`);
  }
  redirect(`/admin/categories?msg=${encodeURIComponent('分类已创建')}`);
}

// ---------- webhook subscriptions ----------

export async function createWebhookSubAction(formData: FormData) {
  await requireAdmin();
  const url = String(formData.get('url') ?? '');
  const events = formData.getAll('events').map(String);
  const secret = String(formData.get('secret') ?? '') || undefined;
  try {
    await createSubscription(url, events, secret);
    await writeAudit({ actorType: 'human', actorId: 'admin', action: 'webhook.subscribe', riskLevel: 'medium', input: { url, events } });
  } catch (e) {
    redirect(`/admin/webhooks?err=${encodeURIComponent(errMsg(e, '创建失败'))}`);
  }
  redirect(`/admin/webhooks?msg=${encodeURIComponent('订阅已创建')}`);
}

export async function toggleWebhookSubAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const active = String(formData.get('active') ?? '') === '1';
  try {
    await setSubscriptionActive(id, active);
  } catch (e) {
    redirect(`/admin/webhooks?err=${encodeURIComponent(errMsg(e, '操作失败'))}`);
  }
  redirect(`/admin/webhooks?msg=${encodeURIComponent(active ? '已启用' : '已停用')}`);
}

// ---------- settings & api keys ----------

export async function updateSettingsAction(formData: FormData) {
  await requireAdmin();
  try {
    await updateSettings({
      storeName: String(formData.get('storeName') ?? ''),
      currency: String(formData.get('currency') ?? ''),
      contactEmail: String(formData.get('contactEmail') ?? ''),
      merchantWebhookUrl: String(formData.get('merchantWebhookUrl') ?? ''),
      merchantWebhookSecret: String(formData.get('merchantWebhookSecret') ?? ''),
    });
    await writeAudit({ actorType: 'human', actorId: 'admin', action: 'settings.update', riskLevel: 'low' });
  } catch (e) {
    redirect(`/admin/settings?err=${encodeURIComponent(errMsg(e, '保存失败'))}`);
  }
  redirect(`/admin/settings?msg=${encodeURIComponent('设置已保存')}`);
}

export async function createApiKeyAction(formData: FormData) {
  await requireAdmin();
  const name = String(formData.get('name') ?? '');
  const scope = String(formData.get('scope') ?? 'read') === 'write' ? 'write' : 'read';
  let rawKey: string;
  try {
    const created = await createApiKey(name, scope);
    rawKey = created.rawKey;
    await writeAudit({
      actorType: 'human',
      actorId: 'admin',
      action: 'apikey.create',
      resourceType: 'api_key',
      resourceId: created.id,
      riskLevel: 'high',
    });
  } catch (e) {
    redirect(`/admin/settings?err=${encodeURIComponent(errMsg(e, '创建失败'))}`);
  }
  // Show the raw key once (it is not recoverable later).
  redirect(`/admin/settings?newkey=${encodeURIComponent(rawKey)}`);
}

export async function revokeApiKeyAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  try {
    await revokeApiKey(id);
    await writeAudit({
      actorType: 'human',
      actorId: 'admin',
      action: 'apikey.revoke',
      resourceType: 'api_key',
      resourceId: id,
      riskLevel: 'high',
    });
  } catch (e) {
    redirect(`/admin/settings?err=${encodeURIComponent(errMsg(e, '吊销失败'))}`);
  }
  redirect(`/admin/settings?msg=${encodeURIComponent('已吊销')}`);
}

/** Buyer pastes a query token or full order link; normalize and go to the order page. */
export async function lookupOrderAction(formData: FormData) {
  const raw = String(formData.get('token') ?? '').trim();
  // Accept a full /order/<token> link or a bare token.
  const m = raw.match(/order\/([a-f0-9]+)/i);
  const token = (m?.[1] ?? raw).replace(/[^a-f0-9]/gi, '');
  if (!token) redirect('/lookup?err=1');
  redirect(`/order/${token}`);
}

/** Simulate the buyer completing (or failing) a mock payment, then land them on the order page. */
export async function payMockAction(formData: FormData) {
  const paymentId = String(formData.get('paymentId') ?? '');
  const fail = String(formData.get('fail') ?? '') === '1';
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) redirect('/');

  const body = JSON.stringify({
    eventId: `evt_${randomUUID()}`,
    orderId: payment.orderId,
    paymentId: payment.id,
    status: fail ? 'failed' : 'succeeded',
  });
  try {
    await handleWebhook('mock', body, signMockEvent(body));
  } catch (e) {
    redirect(`/pay/${paymentId}?err=${encodeURIComponent(errMsg(e, '支付处理失败'))}`);
  }
  const order = await prisma.order.findUnique({ where: { id: payment.orderId } });
  redirect(order ? `/order/${order.queryToken}` : '/');
}
