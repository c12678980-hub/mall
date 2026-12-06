import { SHIPPING } from './config.js';

export function couponDiscount(coupon, subtotal) {
  if (!coupon) return 0;
  if (coupon.type === 'percent') {
    const raw = (subtotal * coupon.value) / 100;
    const capped = coupon.maxDiscount ? Math.min(raw, coupon.maxDiscount) : raw;
    return Math.round(capped);
  }
  return Math.min(Math.round(coupon.value), subtotal);
}

export function findActiveCoupon(db, code) {
  const normalised = String(code || '').trim().toUpperCase();
  if (!normalised) return null;
  const coupon = (db.coupons || []).find((c) => c.code.toUpperCase() === normalised);
  if (!coupon || coupon.active === false) return null;
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) return null;
  return coupon;
}

export function computeTotals({ subtotal, coupon }) {
  const discount = couponDiscount(coupon, subtotal);
  const payable = Math.max(0, subtotal - discount);
  const shipping = payable === 0 || payable >= SHIPPING.freeAbove ? 0 : SHIPPING.fee;
  const total = payable + shipping;
  return {
    subtotal: Math.round(subtotal),
    discount,
    shipping,
    total: Math.round(total),
    freeShippingThreshold: SHIPPING.freeAbove,
    savings: Math.round(discount + shipping === 0 ? discount : discount),
  };
}

export function validateCouponForSubtotal(coupon, subtotal) {
  if (!coupon) return { ok: false, error: 'That coupon code is not valid or has expired.' };
  if (subtotal < (coupon.minSubtotal || 0)) {
    return {
      ok: false,
      error: `Add items worth ₹${Math.ceil(coupon.minSubtotal - subtotal).toLocaleString('en-IN')} more to use ${coupon.code}.`,
    };
  }
  const discount = couponDiscount(coupon, subtotal);
  if (discount <= 0) return { ok: false, error: 'This coupon does not apply to your current cart.' };
  return { ok: true, discount, coupon };
}
