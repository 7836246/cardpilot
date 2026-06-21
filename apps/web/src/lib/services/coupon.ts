import { prisma, type Coupon, type CouponType } from '@cardpilot/db';
import { Errors } from '../errors';

export function computeDiscount(coupon: Pick<Coupon, 'type' | 'value'>, subtotalCents: number): number {
  if (coupon.type === 'percent') {
    return Math.min(subtotalCents, Math.floor((subtotalCents * coupon.value) / 100));
  }
  return Math.min(coupon.value, subtotalCents); // fixed cents, never below 0 total
}

/** Validate a coupon for a given subtotal. Throws on invalid; returns discount. */
export async function validateCoupon(
  code: string,
  subtotalCents: number,
): Promise<{ coupon: Coupon; discountCents: number }> {
  const coupon = await prisma.coupon.findUnique({ where: { code: code.trim().toUpperCase() } });
  if (!coupon || !coupon.active) throw Errors.validation('优惠码无效');
  if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) throw Errors.validation('优惠码已过期');
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) throw Errors.validation('优惠码已用完');
  return { coupon, discountCents: computeDiscount(coupon, subtotalCents) };
}

export async function listCoupons() {
  return prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
}

export interface CreateCouponInput {
  code: string;
  type: CouponType;
  value: number;
  maxUses?: number | null;
  expiresAt?: Date | null;
}

export async function createCoupon(input: CreateCouponInput) {
  const code = input.code.trim().toUpperCase();
  if (!code) throw Errors.validation('请填写优惠码');
  if (input.type === 'percent' && (input.value < 1 || input.value > 100)) {
    throw Errors.validation('百分比折扣需在 1-100 之间');
  }
  if (input.type === 'fixed' && input.value < 1) throw Errors.validation('定额折扣需大于 0');
  const exists = await prisma.coupon.findUnique({ where: { code } });
  if (exists) throw Errors.conflict('优惠码已存在');
  return prisma.coupon.create({
    data: {
      code,
      type: input.type,
      value: input.value,
      maxUses: input.maxUses ?? null,
      expiresAt: input.expiresAt ?? null,
    },
  });
}

export async function setCouponActive(id: string, active: boolean) {
  return prisma.coupon.update({ where: { id }, data: { active } });
}
