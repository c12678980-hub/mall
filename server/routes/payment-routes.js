// Razorpay integration. Nothing is marked paid unless Razorpay's HMAC signature verifies
// against the secret key held on the server.
import { Router } from 'express';
import crypto from 'node:crypto';
import { getDb, mutate, publicOrder } from '../store.js';
import { requireUser, createLimiter } from '../auth.js';
import { integrationStatus } from '../config.js';

const router = Router();
const payLimiter = createLimiter('payment', 25, 10 * 60 * 1000);

function credentials() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret, auth: Buffer.from(`${keyId}:${keySecret}`).toString('base64') };
}

router.get('/status', (_req, res) => {
  const s = integrationStatus();
  res.json({ razorpay: s.razorpay, keyId: s.razorpayKeyId, currency: 'INR', methods: s.razorpay ? ['cod', 'razorpay'] : ['cod'] });
});

router.post('/razorpay/order', requireUser, payLimiter, async (req, res) => {
  const creds = credentials();
  if (!creds) {
    return res.status(503).json({
      error: 'Razorpay is not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to enable online payments.',
      code: 'PAYMENT_NOT_CONFIGURED',
    });
  }
  const order = getDb().orders.find((o) => o.id === req.body?.orderId && o.userId === req.user.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (order.payment.status === 'paid') return res.status(409).json({ error: 'This order is already paid.' });

  try {
    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { authorization: `Basic ${creds.auth}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        amount: Math.round(order.pricing.total * 100),
        currency: 'INR',
        receipt: order.orderNumber,
        notes: { orderId: order.id, customer: order.customer.fullName },
      }),
    });
    const payload = await response.json();
    if (!response.ok) {
      console.error('[razorpay] order creation failed:', response.status, JSON.stringify(payload).slice(0, 300));
      return res.status(502).json({ error: payload?.error?.description || 'Razorpay could not create the payment order.' });
    }
    mutate((data) => {
      const target = data.orders.find((o) => o.id === order.id);
      target.payment.razorpayOrderId = payload.id;
      target.payment.status = 'awaiting_payment';
      target.updatedAt = new Date().toISOString();
    });
    return res.json({
      keyId: creds.keyId,
      razorpayOrderId: payload.id,
      amount: payload.amount,
      currency: payload.currency,
      orderNumber: order.orderNumber,
      name: 'JITENDRA STORE',
      description: `Order ${order.orderNumber}`,
      prefill: {
        name: order.customer.fullName,
        email: order.customer.email,
        contact: order.customer.mobile,
      },
    });
  } catch (err) {
    console.error('[razorpay] network error:', err.message);
    return res.status(502).json({ error: 'Could not reach Razorpay. Please try again.' });
  }
});

router.post('/razorpay/verify', requireUser, payLimiter, async (req, res) => {
  const creds = credentials();
  if (!creds) return res.status(503).json({ error: 'Razorpay is not configured.', code: 'PAYMENT_NOT_CONFIGURED' });

  const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  if (!orderId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ error: 'Incomplete payment confirmation payload.' });
  }
  const order = getDb().orders.find((o) => o.id === orderId && o.userId === req.user.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (order.payment.razorpayOrderId && order.payment.razorpayOrderId !== razorpay_order_id) {
    return res.status(400).json({ error: 'Payment does not belong to this order.' });
  }

  const expected = crypto
    .createHmac('sha256', creds.keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');
  const provided = String(razorpay_signature);
  const ok =
    expected.length === provided.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(provided));
  if (!ok) {
    mutate((data) => {
      const target = data.orders.find((o) => o.id === orderId);
      target.payment.status = 'failed';
      target.updatedAt = new Date().toISOString();
    });
    return res.status(400).json({ error: 'Payment signature verification failed. You have not been charged by us; contact support if money was deducted.', code: 'SIGNATURE_MISMATCH' });
  }

  // Confirm with Razorpay that the payment really is captured/authorized for this amount.
  try {
    const payRes = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpay_payment_id)}`, {
      headers: { authorization: `Basic ${creds.auth}` },
    });
    const payment = await payRes.json();
    const acceptable = ['captured', 'authorized'];
    if (!payRes.ok || !acceptable.includes(payment.status)) {
      mutate((data) => {
        const target = data.orders.find((o) => o.id === orderId);
        target.payment.status = 'failed';
        target.updatedAt = new Date().toISOString();
      });
      return res.status(402).json({ error: `Payment was not completed (status: ${payment?.status || 'unknown'}).`, code: 'PAYMENT_NOT_CAPTURED' });
    }
    if (Number(payment.amount) !== Math.round(order.pricing.total * 100)) {
      return res.status(400).json({ error: 'Paid amount does not match the order total.', code: 'AMOUNT_MISMATCH' });
    }
  } catch (err) {
    console.error('[razorpay] payment lookup failed:', err.message);
    return res.status(502).json({ error: 'Could not confirm the payment with Razorpay. Please retry in a moment.' });
  }

  const now = new Date().toISOString();
  mutate((data) => {
    const target = data.orders.find((o) => o.id === orderId);
    target.payment.status = 'paid';
    target.payment.razorpayPaymentId = razorpay_payment_id;
    target.payment.paidAt = now;
    target.status = 'confirmed';
    target.updatedAt = now;
    target.timeline.push({ status: 'confirmed', at: now, note: 'Payment verified by Razorpay. Order confirmed.' });
    for (const item of target.items) {
      const product = data.products.find((p) => p.id === item.productId);
      if (product) product.stock = Math.max(0, product.stock - item.qty);
    }
    if (target.coupon) {
      const coupon = data.coupons.find((c) => c.code === target.coupon.code);
      if (coupon) coupon.usedCount = (coupon.usedCount || 0) + 1;
    }
  });

  res.json({ order: publicOrder(getDb().orders.find((o) => o.id === orderId)), verified: true });
});

export default router;
