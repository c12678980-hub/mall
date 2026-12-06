// Portable JSON document store with atomic writes.
// Keeps the whole app runnable on any Node 20+ host without native modules or an external DB server.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { PRODUCTS, CATEGORIES, COUPONS, REVIEW_SEED } from './seed-data.js';

const ROOT = process.cwd();

function resolveDataDir() {
  const candidates = [process.env.DATA_DIR, path.join(ROOT, 'data'), path.join('/tmp', 'jitendra-store-data')];
  for (const dir of candidates) {
    if (!dir) continue;
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch {
      /* try the next location */
    }
  }
  throw new Error('No writable data directory available');
}

export const DATA_DIR = resolveDataDir();
const DB_FILE = path.join(DATA_DIR, 'db.json');
const IMAGE_DIRS = [path.join(ROOT, 'dist', 'products'), path.join(ROOT, 'public', 'products')];

export function newId(prefix) {
  return `${prefix}_${crypto.randomBytes(9).toString('hex')}`;
}

function fileExists(name) {
  return IMAGE_DIRS.some((dir) => fs.existsSync(path.join(dir, name)));
}

function resolveImages(slug) {
  const out = [];
  for (const n of [1, 2, 3]) {
    if (fileExists(`${slug}-${n}.jpg`)) out.push(`/products/${slug}-${n}.jpg`);
    else if (fileExists(`${slug}-${n}.svg`)) out.push(`/products/${slug}-${n}.svg`);
  }
  if (!out.length) out.push('/products/placeholder.svg');
  return out;
}

function discountPercent(price, mrp) {
  if (!mrp || mrp <= price) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}

const DAY = 24 * 60 * 60 * 1000;

function buildSeed() {
  const now = Date.now();
  const products = PRODUCTS.map((p, i) => ({
    id: newId('prd'),
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    category: p.category,
    subcategory: p.subcategory,
    description: p.description,
    specs: p.specs,
    price: p.price,
    mrp: p.mrp,
    discountPercent: discountPercent(p.price, p.mrp),
    rating: p.rating,
    ratingCount: p.ratingCount,
    stock: p.stock,
    images: resolveImages(p.slug),
    trending: Boolean(p.trending),
    bestseller: Boolean(p.bestseller),
    isNew: Boolean(p.isNew),
    active: true,
    sold: 40 + ((i * 37) % 460),
    createdAt: new Date(now - (PRODUCTS.length - i) * 2 * DAY).toISOString(),
    updatedAt: new Date(now).toISOString(),
  }));

  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const reviews = REVIEW_SEED.map((r, i) => {
    const product = bySlug.get(r.productSlug);
    return {
      id: newId('rev'),
      productId: product ? product.id : null,
      userId: null,
      name: r.name,
      rating: r.rating,
      title: r.title,
      body: r.body,
      verified: true,
      createdAt: new Date(now - (i + 1) * 3 * DAY).toISOString(),
    };
  });

  return {
    version: 1,
    createdAt: new Date(now).toISOString(),
    products,
    categories: CATEGORIES,
    users: [],
    orders: [],
    coupons: COUPONS.map((c) => ({ ...c, usedCount: 0, createdAt: new Date(now).toISOString() })),
    reviews,
    sessions: [],
    subscribers: [],
    messages: [],
    counters: { orderSeq: 1000 },
    meta: { seededAt: new Date(now).toISOString() },
  };
}

let db = null;

function load() {
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.products) || parsed.products.length === 0) throw new Error('empty catalogue');
    return parsed;
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.warn('[store] database unreadable, backing it up and reseeding:', err.message);
      try {
        fs.renameSync(DB_FILE, `${DB_FILE}.corrupt-${Date.now()}`);
      } catch {
        /* ignore */
      }
    }
    const fresh = buildSeed();
    fs.writeFileSync(DB_FILE, JSON.stringify(fresh, null, 2));
    console.log(`[store] seeded ${fresh.products.length} demo products at ${DB_FILE}`);
    return fresh;
  }
}

export function getDb() {
  if (!db) db = load();
  return db;
}

export function save() {
  const data = getDb();
  const tmp = `${DB_FILE}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
    fs.renameSync(tmp, DB_FILE);
  } catch (err) {
    console.error('[store] failed to persist database:', err.message);
  }
}

/** Mutate the database and persist atomically. */
export function mutate(fn) {
  const data = getDb();
  const result = fn(data);
  save();
  return result;
}

export function nextOrderNumber() {
  const data = getDb();
  data.counters.orderSeq = (data.counters.orderSeq || 1000) + 1;
  return `JS${data.counters.orderSeq}`;
}

export function publicProduct(p) {
  if (!p) return null;
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    category: p.category,
    subcategory: p.subcategory,
    description: p.description,
    specs: p.specs || {},
    price: p.price,
    mrp: p.mrp,
    discountPercent: p.discountPercent,
    rating: p.rating,
    ratingCount: p.ratingCount,
    stock: p.stock,
    inStock: p.stock > 0,
    images: p.images,
    trending: Boolean(p.trending),
    bestseller: Boolean(p.bestseller),
    isNew: Boolean(p.isNew),
    sold: p.sold || 0,
    active: p.active !== false,
    createdAt: p.createdAt,
  };
}

export function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone || null,
    photoUrl: u.photoUrl || null,
    provider: u.provider,
    role: u.role,
    status: u.status,
    addresses: u.addresses || [],
    createdAt: u.createdAt,
    viaAdmin: Boolean(u.viaAdmin),
  };
}

export function publicOrder(o, { includeCustomer = true } = {}) {
  if (!o) return null;
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    userId: o.userId,
    items: o.items,
    pricing: o.pricing,
    coupon: o.coupon,
    payment: { method: o.payment.method, status: o.payment.status },
    status: o.status,
    timeline: o.timeline,
    customer: includeCustomer ? o.customer : { fullName: o.customer.fullName, city: o.customer.city },
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
}
