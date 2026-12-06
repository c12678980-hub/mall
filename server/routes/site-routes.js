import { Router } from 'express';
import { getDb } from '../store.js';
import { findActiveCoupon, validateCouponForSubtotal, computeTotals } from '../pricing.js';
import { integrationStatus, firebaseWebConfig } from '../config.js';
import { createLimiter } from '../auth.js';
import { mutate, newId } from '../store.js';

const router = Router();
const formLimiter = createLimiter('form', 15, 10 * 60 * 1000);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

router.get('/health', (_req, res) => {
  const db = getDb();
  res.json({
    ok: true,
    products: db.products.length,
    orders: db.orders.length,
    users: db.users.length,
    uptimeSeconds: Math.round(process.uptime()),
  });
});

router.get('/config', (_req, res) => {
  const integrations = integrationStatus();
  const firebase = firebaseWebConfig();
  res.json({
    brand: {
      name: 'JITENDRA STORE',
      tagline: 'Your Trusted Online Shopping Destination.',
      copyright: '© 2026 JITENDRA STORE. All Rights Reserved.',
      owner: 'Jitendra',
      supportEmail: process.env.SUPPORT_EMAIL || 'support@jitendrastore.in',
      supportPhone: process.env.SUPPORT_PHONE || '+91 90000 00000',
    },
    integrations: {
      firebase: firebase.configured,
      razorpay: integrations.razorpay,
      razorpayKeyId: integrations.razorpayKeyId,
      sms: integrations.sms,
      adminConfigured: integrations.adminConfigured,
    },
    firebase,
    shipping: { freeAbove: 999, fee: 79 },
    paymentMethods: integrations.razorpay ? ['cod', 'razorpay'] : ['cod'],
  });
});

router.post('/coupons/validate', (req, res) => {
  const code = String(req.body?.code || '').trim();
  const subtotal = Math.max(0, Number(req.body?.subtotal) || 0);
  const db = getDb();
  const coupon = findActiveCoupon(db, code);
  const check = validateCouponForSubtotal(coupon, subtotal);
  if (!check.ok) return res.status(400).json({ error: check.error, code: 'COUPON_INVALID' });
  const totals = computeTotals({ subtotal, coupon });
  res.json({
    coupon: {
      code: coupon.code,
      description: coupon.description,
      type: coupon.type,
      value: coupon.value,
      minSubtotal: coupon.minSubtotal,
    },
    discount: totals.discount,
    totals,
  });
});

router.get('/coupons', (_req, res) => {
  const db = getDb();
  res.json({
    coupons: (db.coupons || [])
      .filter((c) => c.active !== false)
      .map((c) => ({ code: c.code, description: c.description, minSubtotal: c.minSubtotal, type: c.type, value: c.value })),
  });
});

router.post('/newsletter', formLimiter, (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  const db = getDb();
  if ((db.subscribers || []).some((s) => s.email === email)) {
    return res.json({ ok: true, message: 'You are already subscribed to JITENDRA STORE offers.' });
  }
  mutate((data) => {
    data.subscribers = data.subscribers || [];
    data.subscribers.push({ id: newId('sub'), email, createdAt: new Date().toISOString() });
  });
  res.status(201).json({ ok: true, message: 'Subscribed! Watch your inbox for exclusive offers.' });
});

router.post('/contact', formLimiter, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const subject = String(req.body?.subject || '').trim().slice(0, 140);
  const message = String(req.body?.message || '').trim();
  if (name.length < 2) return res.status(400).json({ error: 'Please enter your name.' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (message.length < 10) return res.status(400).json({ error: 'Please describe your query in at least 10 characters.' });
  mutate((data) => {
    data.messages = data.messages || [];
    data.messages.push({
      id: newId('msg'),
      name,
      email,
      subject: subject || 'General enquiry',
      message,
      status: 'open',
      createdAt: new Date().toISOString(),
    });
  });
  res.status(201).json({ ok: true, message: 'Thank you! Our support team will reply within 24 hours.' });
});

export default router;
