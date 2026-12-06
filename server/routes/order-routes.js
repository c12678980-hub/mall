import { Router } from 'express';
import { getDb, mutate, newId, nextOrderNumber, publicOrder } from '../store.js';
import { requireUser } from '../auth.js';
import { computeTotals, findActiveCoupon, validateCouponForSubtotal } from '../pricing.js';
import { MAX_ITEM_QTY, integrationStatus } from '../config.js';
import { createLimiter } from '../auth.js';

const router = Router();
const orderLimiter = createLimiter('order', 20, 10 * 60 * 1000);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const STATUS_FLOW = ['placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered'];
const CANCELLABLE = new Set(['placed', 'confirmed', 'packed']);

function validateCustomer(customer = {}) {
  const clean = {
    fullName: String(customer.fullName || '').trim(),
    mobile: String(customer.mobile || '').replace(/\D/g, ''),
    email: String(customer.email || '').trim().toLowerCase(),
    address: String(customer.address || '').trim(),
    city: String(customer.city || '').trim(),
    state: String(customer.state || '').trim(),
    pincode: String(customer.pincode || '').replace(/\D/g, ''),
    landmark: String(customer.landmark || '').trim().slice(0, 120),
    notes: String(customer.notes || '').trim().slice(0, 300),
  };
  if (clean.fullName.length < 3) return { error: 'Please enter your full name.', field: 'fullName' };
  if (clean.mobile.length !== 10) return { error: 'Enter a valid 10-digit mobile number.', field: 'mobile' };
  if (!EMAIL_RE.test(clean.email)) return { error: 'Enter a valid email address.', field: 'email' };
  if (clean.address.length < 10) return { error: 'Please enter your complete delivery address.', field: 'address' };
  if (clean.city.length < 2) return { error: 'Enter your city.', field: 'city' };
  if (clean.state.length < 2) return { error: 'Enter your state.', field: 'state' };
  if (!/^\d{6}$/.test(clean.pincode)) return { error: 'PIN code must be 6 digits.', field: 'pincode' };
  return { customer: clean };
}

router.post('/', requireUser, orderLimiter, (req, res) => {
  const { items, customer, paymentMethod, couponCode } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Your cart is empty.' });
  }
  if (items.length > 30) return res.status(400).json({ error: 'Too many distinct items in one order.' });

  const method = paymentMethod === 'razorpay' ? 'razorpay' : 'cod';
  if (method === 'razorpay' && !integrationStatus().razorpay) {
    return res.status(503).json({
      error: 'Online payment is not configured yet. Choose Cash on Delivery or ask the store owner to add Razorpay keys.',
      code: 'PAYMENT_NOT_CONFIGURED',
    });
  }

  const { customer: cleanCustomer, error, field } = validateCustomer(customer);
  if (error) return res.status(400).json({ error, field });

  const db = getDb();
  const lineItems = [];
  for (const raw of items) {
    const product = db.products.find((p) => p.id === raw?.productId && p.active !== false);
    if (!product) return res.status(400).json({ error: 'One of the products in your cart is no longer available.', code: 'PRODUCT_UNAVAILABLE' });
    const qty = Math.max(1, Math.min(MAX_ITEM_QTY, Math.floor(Number(raw?.qty) || 1)));
    if (product.stock < qty) {
      return res.status(409).json({ error: `Only ${product.stock} unit(s) of ${product.name} available.`, code: 'OUT_OF_STOCK' });
    }
    lineItems.push({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: product.images?.[0] || null,
      price: product.price,
      mrp: product.mrp,
      qty,
    });
  }

  const subtotal = lineItems.reduce((sum, i) => sum + i.price * i.qty, 0);
  let coupon = null;
  if (couponCode) {
    coupon = findActiveCoupon(db, couponCode);
    const check = validateCouponForSubtotal(coupon, subtotal);
    if (!check.ok) return res.status(400).json({ error: check.error, code: 'COUPON_INVALID' });
  }
  const totals = computeTotals({ subtotal, coupon });

  const now = new Date().toISOString();
  const order = {
    id: newId('ord'),
    orderNumber: nextOrderNumber(),
    userId: req.user.id,
    items: lineItems,
    customer: cleanCustomer,
    pricing: {
      subtotal: totals.subtotal,
      discount: totals.discount,
      shipping: totals.shipping,
      total: totals.total,
    },
    coupon: coupon ? { code: coupon.code, discount: totals.discount } : null,
    payment: {
      method,
      status: method === 'cod' ? 'cod_pending' : 'pending',
      razorpayOrderId: null,
      razorpayPaymentId: null,
    },
    status: 'placed',
    timeline: [{ status: 'placed', at: now, note: 'Order placed successfully.' }],
    createdAt: now,
    updatedAt: now,
  };

  mutate((data) => {
    data.orders.push(order);
    if (method === 'cod') {
      for (const item of lineItems) {
        const product = data.products.find((p) => p.id === item.productId);
        if (product) product.stock = Math.max(0, product.stock - item.qty);
      }
      if (coupon) {
        const target = data.coupons.find((c) => c.code === coupon.code);
        if (target) target.usedCount = (target.usedCount || 0) + 1;
      }
    }
  });

  res.status(201).json({ order: publicOrder(order) });
});

router.get('/', requireUser, (req, res) => {
  const db = getDb();
  const orders = db.orders
    .filter((o) => o.userId === req.user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((o) => publicOrder(o));
  res.json({ orders });
});

router.get('/track/:orderNumber', requireUser, (req, res) => {
  const order = getDb().orders.find(
    (o) => o.orderNumber === req.params.orderNumber && (o.userId === req.user.id || o.customer.email === req.user.email),
  );
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  res.json({
    order: publicOrder(order),
    flow: STATUS_FLOW,
    currentStep: STATUS_FLOW.indexOf(order.status),
  });
});

router.get('/:id', requireUser, (req, res) => {
  const order = getDb().orders.find((o) => o.id === req.params.id && o.userId === req.user.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  res.json({ order: publicOrder(order), flow: STATUS_FLOW });
});

router.post('/:id/cancel', requireUser, (req, res) => {
  const order = getDb().orders.find((o) => o.id === req.params.id && o.userId === req.user.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (!CANCELLABLE.has(order.status)) {
    return res.status(409).json({ error: 'This order can no longer be cancelled. Please contact support.' });
  }
  const now = new Date().toISOString();
  mutate((data) => {
    const target = data.orders.find((o) => o.id === order.id);
    target.status = 'cancelled';
    target.updatedAt = now;
    target.timeline.push({ status: 'cancelled', at: now, note: 'Cancelled by customer.' });
    if (target.payment.status === 'paid') target.payment.status = 'refund_pending';
    for (const item of target.items) {
      const product = data.products.find((p) => p.id === item.productId);
      if (product) product.stock += item.qty;
    }
  });
  res.json({ order: publicOrder(getDb().orders.find((o) => o.id === order.id)) });
});

export default router;
export { STATUS_FLOW };
