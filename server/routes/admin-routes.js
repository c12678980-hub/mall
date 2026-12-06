import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { getDb, mutate, newId, publicProduct, publicOrder, DATA_DIR } from '../store.js';
import {
  requireAdmin,
  createLimiter,
  checkAdminCredentials,
  createSession,
  destroySession,
  adminConfig,
  setAdminPassword,
  publicUser,
} from '../auth.js';
import { STATUS_FLOW } from './order-routes.js';

const router = Router();
const loginLimiter = createLimiter('admin-login', 8, 10 * 60 * 1000);
const setupLimiter = createLimiter('admin-setup', 5, 10 * 60 * 1000);
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ORDER_STATUSES = new Set([...STATUS_FLOW, 'cancelled']);
const STATUS_LABELS = {
  placed: 'Placed',
  confirmed: 'Confirmed',
  packed: 'Packed',
  shipped: 'Shipped',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

// First-run setup: creates the administrator password when none exists yet, so the
// dashboard is usable without editing server configuration. Closed after the first use.
router.post('/setup', setupLimiter, (req, res) => {
  const cfg = adminConfig();
  if (cfg.configured) {
    return res.status(409).json({
      error: 'An administrator password already exists. Sign in instead.',
      code: 'ADMIN_ALREADY_CONFIGURED',
    });
  }
  const { username, password } = req.body || {};
  const result = setAdminPassword({ username, password });
  if (!result.ok) {
    return res.status(result.code ? 409 : 400).json({ error: result.error, code: result.code || 'INVALID_ADMIN_PASSWORD' });
  }
  const session = createSession({ req, role: 'admin', adminUsername: result.username });
  res.setHeader('Set-Cookie', session.cookie);
  return res.status(201).json({ admin: { username: result.username, role: 'admin' }, expiresInSeconds: session.maxAge / 1000 });
});

router.post('/login', loginLimiter, (req, res) => {
  const cfg = adminConfig();
  if (!cfg.configured) {
    return res.status(503).json({
      error: 'No administrator password is set up yet. Create one on this page to unlock the dashboard.',
      code: 'ADMIN_NOT_CONFIGURED',
    });
  }
  const { username, password } = req.body || {};
  const result = checkAdminCredentials(username, password);
  if (!result.ok) {
    return res.status(401).json({ error: 'Invalid administrator username or password.', code: 'INVALID_CREDENTIALS' });
  }
  const session = createSession({ req, role: 'admin', adminUsername: cfg.username });
  res.setHeader('Set-Cookie', session.cookie);
  return res.json({ admin: { username: cfg.username, role: 'admin' }, expiresInSeconds: session.maxAge / 1000 });
});

router.get('/me', requireAdmin, (req, res) => {
  res.json({ admin: req.admin });
});

router.post('/logout', (req, res) => {
  res.setHeader('Set-Cookie', destroySession(req, 'admin'));
  res.json({ ok: true });
});

router.get('/stats', requireAdmin, (_req, res) => {
  const db = getDb();
  const orders = db.orders;
  const paidOrCod = orders.filter((o) => o.status !== 'cancelled');
  const revenue = paidOrCod.reduce((sum, o) => sum + (o.pricing?.total || 0), 0);
  const pending = orders.filter((o) => ['placed', 'confirmed', 'packed'].includes(o.status)).length;
  const shipped = orders.filter((o) => ['shipped', 'out_for_delivery'].includes(o.status)).length;
  const completed = orders.filter((o) => o.status === 'delivered').length;
  const cancelled = orders.filter((o) => o.status === 'cancelled').length;

  const days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() - i);
    const next = new Date(day.getTime() + 86400000);
    const dayOrders = paidOrCod.filter((o) => {
      const t = new Date(o.createdAt).getTime();
      return t >= day.getTime() && t < next.getTime();
    });
    days.push({
      date: day.toISOString().slice(0, 10),
      label: day.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      orders: dayOrders.length,
      sales: dayOrders.reduce((sum, o) => sum + (o.pricing?.total || 0), 0),
    });
  }

  const soldByProduct = new Map();
  for (const order of paidOrCod) {
    for (const item of order.items) {
      const entry = soldByProduct.get(item.productId) || { name: item.name, qty: 0, revenue: 0 };
      entry.qty += item.qty;
      entry.revenue += item.qty * item.price;
      soldByProduct.set(item.productId, entry);
    }
  }
  const topProducts = [...soldByProduct.entries()]
    .map(([id, v]) => ({ productId: id, ...v }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  const lowStock = db.products
    .filter((p) => p.active !== false && p.stock <= 8)
    .sort((a, b) => a.stock - b.stock)
    .slice(0, 6)
    .map((p) => ({ id: p.id, name: p.name, stock: p.stock, slug: p.slug }));

  res.json({
    totals: {
      products: db.products.length,
      activeProducts: db.products.filter((p) => p.active !== false).length,
      orders: orders.length,
      customers: db.users.length,
      sales: Math.round(revenue),
      pendingOrders: pending,
      shippedOrders: shipped,
      completedOrders: completed,
      cancelledOrders: cancelled,
      subscribers: (db.subscribers || []).length,
      openMessages: (db.messages || []).filter((m) => m.status === 'open').length,
      couponRedemptions: (db.coupons || []).reduce((sum, c) => sum + (c.usedCount || 0), 0),
    },
    last7Days: days,
    topProducts,
    lowStock,
    statusLabels: STATUS_LABELS,
    recentOrders: orders
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 6)
      .map((o) => publicOrder(o)),
  });
});

// ---- Product management ----------------------------------------------------------
router.get('/products', requireAdmin, (_req, res) => {
  const db = getDb();
  const products = db.products
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map(publicProduct);
  res.json({ products, categories: db.categories });
});

function validateProductInput(input, { partial = false } = {}) {
  const out = {};
  const has = (k) => input[k] !== undefined && input[k] !== null && input[k] !== '';

  if (has('name') || !partial) {
    const name = String(input.name || '').trim();
    if (name.length < 3) return { error: 'Product name must be at least 3 characters.', field: 'name' };
    out.name = name.slice(0, 140);
  }
  if (has('category') || !partial) {
    const category = String(input.category || '').trim();
    const allowed = getDb().categories.map((c) => c.slug);
    if (!allowed.includes(category)) return { error: 'Choose a valid category.', field: 'category' };
    out.category = category;
  }
  if (has('price') || !partial) {
    const price = Math.round(Number(input.price));
    if (!Number.isFinite(price) || price <= 0) return { error: 'Selling price must be greater than 0.', field: 'price' };
    out.price = price;
  }
  if (has('mrp') || !partial) {
    const mrp = Math.round(Number(input.mrp));
    if (!Number.isFinite(mrp) || mrp < (out.price ?? Number(input.price))) {
      return { error: 'Original price (MRP) cannot be lower than the selling price.', field: 'mrp' };
    }
    out.mrp = mrp;
  }
  if (has('stock')) {
    const stock = Math.floor(Number(input.stock));
    if (!Number.isFinite(stock) || stock < 0) return { error: 'Stock cannot be negative.', field: 'stock' };
    out.stock = stock;
  } else if (!partial) {
    out.stock = 0;
  }
  if (has('description') || !partial) {
    const description = String(input.description || '').trim();
    if (description.length < 20) return { error: 'Description must be at least 20 characters.', field: 'description' };
    out.description = description.slice(0, 4000);
  }
  if (input.brand !== undefined) out.brand = String(input.brand || 'JITENDRA').trim().slice(0, 60) || 'JITENDRA';
  if (input.subcategory !== undefined) out.subcategory = String(input.subcategory || '').trim().slice(0, 60);
  if (input.images !== undefined) {
    if (!Array.isArray(input.images)) return { error: 'Images must be a list of URLs.', field: 'images' };
    out.images = input.images.filter((src) => typeof src === 'string' && src.length < 2000).slice(0, 6);
  }
  if (input.specs !== undefined) {
    const specs = input.specs && typeof input.specs === 'object' ? input.specs : {};
    out.specs = Object.fromEntries(
      Object.entries(specs)
        .filter(([k, v]) => k && v !== '' && v !== null && v !== undefined)
        .slice(0, 20)
        .map(([k, v]) => [String(k).slice(0, 60), String(v).slice(0, 200)]),
    );
  }
  for (const flag of ['trending', 'bestseller', 'isNew', 'active']) {
    if (input[flag] !== undefined) out[flag] = Boolean(input[flag]);
  }
  return { value: out };
}

function slugify(name) {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);
}

router.post('/products', requireAdmin, (req, res) => {
  const { value, error, field } = validateProductInput(req.body || {});
  if (error) return res.status(400).json({ error, field });
  const db = getDb();
  let slug = slugify(value.name);
  if (db.products.some((p) => p.slug === slug)) slug = `${slug}-${Date.now().toString().slice(-5)}`;
  const product = {
    id: newId('prd'),
    slug,
    name: value.name,
    brand: value.brand || 'JITENDRA',
    category: value.category,
    subcategory: value.subcategory || '',
    description: value.description,
    specs: value.specs || {},
    price: value.price,
    mrp: value.mrp,
    discountPercent: value.mrp > value.price ? Math.round(((value.mrp - value.price) / value.mrp) * 100) : 0,
    rating: 4.5,
    ratingCount: 0,
    stock: value.stock ?? 0,
    images: value.images && value.images.length ? value.images : ['/products/placeholder.svg'],
    trending: Boolean(value.trending),
    bestseller: Boolean(value.bestseller),
    isNew: true,
    active: value.active !== false,
    sold: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  mutate((data) => {
    data.products.push(product);
  });
  res.status(201).json({ product: publicProduct(product) });
});

router.put('/products/:id', requireAdmin, (req, res) => {
  const { value, error, field } = validateProductInput(req.body || {}, { partial: true });
  if (error) return res.status(400).json({ error, field });
  const db = getDb();
  const existing = db.products.find((p) => p.id === req.params.id);
  if (!existing) return res.status(404).json({ error: 'Product not found.' });
  mutate((data) => {
    const target = data.products.find((p) => p.id === req.params.id);
    Object.assign(target, value);
    target.updatedAt = new Date().toISOString();
    target.discountPercent = target.mrp > target.price ? Math.round(((target.mrp - target.price) / target.mrp) * 100) : 0;
    if (value.name && value.name !== existing.name) {
      const base = slugify(value.name);
      target.slug = data.products.some((p) => p.slug === base && p.id !== target.id)
        ? `${base}-${Date.now().toString().slice(-5)}`
        : base;
    }
  });
  res.json({ product: publicProduct(getDb().products.find((p) => p.id === req.params.id)) });
});

router.delete('/products/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const existing = db.products.find((p) => p.id === req.params.id);
  if (!existing) return res.status(404).json({ error: 'Product not found.' });
  const hard = req.query.hard === '1';
  if (hard) {
    mutate((data) => {
      data.products = data.products.filter((p) => p.id !== req.params.id);
    });
    return res.json({ ok: true, deleted: 'hard' });
  }
  mutate((data) => {
    const target = data.products.find((p) => p.id === req.params.id);
    target.active = false;
    target.updatedAt = new Date().toISOString();
  });
  return res.json({ ok: true, deleted: 'archived' });
});

// Product image upload: accepts a small base64 data URL and stores it on disk.
router.post('/uploads', requireAdmin, (req, res) => {
  const dataUrl = String(req.body?.dataUrl || '');
  const match = /^data:image\/(png|jpe?g|webp|avif);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return res.status(400).json({ error: 'Upload a PNG, JPEG, WebP or AVIF image.' });
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 2.5 * 1024 * 1024) return res.status(413).json({ error: 'Image must be smaller than 2.5 MB.' });
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const filename = `upload-${Date.now()}-${newId('img').slice(-6)}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);
  res.status(201).json({ url: `/uploads/${filename}` });
});

// ---- Order management ------------------------------------------------------------
router.get('/orders', requireAdmin, (req, res) => {
  const db = getDb();
  const status = String(req.query.status || '');
  const search = String(req.query.search || '').trim().toLowerCase();
  let orders = db.orders.slice();
  if (status && status !== 'all') orders = orders.filter((o) => o.status === status);
  if (search) {
    orders = orders.filter((o) =>
      `${o.orderNumber} ${o.customer.fullName} ${o.customer.email} ${o.customer.mobile}`.toLowerCase().includes(search),
    );
  }
  orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ orders: orders.map((o) => publicOrder(o)), statuses: [...ORDER_STATUSES] });
});

router.patch('/orders/:id/status', requireAdmin, (req, res) => {
  const status = String(req.body?.status || '');
  if (!ORDER_STATUSES.has(status)) return res.status(400).json({ error: 'Unknown order status.' });
  const db = getDb();
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (order.status === 'cancelled') return res.status(409).json({ error: 'Cancelled orders cannot be updated.' });
  const now = new Date().toISOString();
  mutate((data) => {
    const target = data.orders.find((o) => o.id === req.params.id);
    if (status === 'cancelled' && target.status !== 'cancelled') {
      for (const item of target.items) {
        const product = data.products.find((p) => p.id === item.productId);
        if (product) product.stock += item.qty;
      }
      if (target.payment.status === 'paid') target.payment.status = 'refund_pending';
    }
    if (status === 'delivered' && target.payment.method === 'cod') target.payment.status = 'cod_collected';
    target.status = status;
    target.updatedAt = now;
    target.timeline.push({
      status,
      at: now,
      note: `Status updated to ${STATUS_LABELS[status] || status} by administrator.`,
    });
  });
  res.json({ order: publicOrder(getDb().orders.find((o) => o.id === req.params.id)) });
});

// ---- Customer management ---------------------------------------------------------
router.get('/customers', requireAdmin, (_req, res) => {
  const db = getDb();
  const customers = db.users
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((u) => {
      const orders = db.orders.filter((o) => o.userId === u.id);
      return {
        ...publicUser(u),
        orderCount: orders.length,
        spent: orders
          .filter((o) => o.status !== 'cancelled')
          .reduce((sum, o) => sum + (o.pricing?.total || 0), 0),
        lastOrderAt: orders.length
          ? orders.map((o) => o.createdAt).sort((a, b) => new Date(b) - new Date(a))[0]
          : null,
      };
    });
  res.json({ customers });
});

router.patch('/customers/:id/status', requireAdmin, (req, res) => {
  const status = String(req.body?.status || '');
  if (!['active', 'blocked'].includes(status)) return res.status(400).json({ error: 'Status must be active or blocked.' });
  const db = getDb();
  const user = db.users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'Customer not found.' });
  mutate((data) => {
    const target = data.users.find((u) => u.id === req.params.id);
    target.status = status;
  });
  res.json({ customer: publicUser(getDb().users.find((u) => u.id === req.params.id)) });
});

router.get('/customers/:id/orders', requireAdmin, (req, res) => {
  const db = getDb();
  const orders = db.orders
    .filter((o) => o.userId === req.params.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((o) => publicOrder(o));
  res.json({ orders });
});

router.get('/messages', requireAdmin, (_req, res) => {
  const db = getDb();
  res.json({ messages: (db.messages || []).slice().reverse() });
});

export default router;
