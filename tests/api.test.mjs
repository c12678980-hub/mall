// End-to-end API workflow test for JITENDRA STORE.
// Boots the real Express server against a throwaway data directory and walks the
// customer journey (browse -> coupon -> register -> order -> track) plus the
// admin journey (login -> stats -> product CRUD -> order status) and asserts that
// unconfigured integrations are reported honestly instead of faking success.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { integrationStatus } from '../server/config.js';

const ROOT = process.cwd();
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'jitendra-store-test-'));
const PORT = 39000 + Math.floor(Math.random() * 900);
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN_USER = 'jitendra';
// Deliberately an 8-character, digits-only password: the same shape as the owner's
// chosen password, proving the documented minimum is accepted end to end.
const ADMIN_PASS = '164315071';

const results = [];
function check(name, condition, detail = '') {
  results.push({ name, ok: Boolean(condition), detail });
  if (!condition) console.error(`FAIL  ${name}${detail ? ` -> ${detail}` : ''}`);
  else console.log(`ok    ${name}`);
}

function cookieFrom(res) {
  const raw = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  const first = raw[0] || res.headers.get('set-cookie') || '';
  return first.split(';')[0] || '';
}

async function call(method, route, { body, cookie } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (cookie) headers.cookie = cookie;
  const res = await fetch(`${BASE}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, json, cookie: cookieFrom(res) };
}

async function waitForServer() {
  const deadline = Date.now() + 25000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return true;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

const server = spawn(process.execPath, ['server/index.js'], {
  cwd: ROOT,
  env: {
    ...process.env,
    NODE_ENV: 'test',
    PORT: String(PORT),
    DATA_DIR,
    ADMIN_USERNAME: ADMIN_USER,
    ADMIN_PASSWORD: '',
    FIREBASE_API_KEY: '',
    RAZORPAY_KEY_ID: '',
    RAZORPAY_KEY_SECRET: '',
    MSG91_AUTH_KEY: '',
    TWILIO_ACCOUNT_SID: '',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
server.stdout.on('data', (d) => (serverLog += d.toString()));
server.stderr.on('data', (d) => (serverLog += d.toString()));

let exitCode = 0;
try {
  const up = await waitForServer();
  check('server boots and answers /api/health', up, up ? '' : serverLog.slice(-800));
  if (!up) throw new Error('server did not start');

  // ---------- Storefront: config and catalogue ----------
  const config = await call('GET', '/api/config');
  check('config returns storefront brand', config.json?.brand?.name === 'JITENDRA STORE', JSON.stringify(config.json?.brand));
  check(
    'config carries the required copyright notice',
    /© 2026 JITENDRA STORE\. All Rights Reserved\./.test(config.json?.brand?.copyright || ''),
    config.json?.brand?.copyright,
  );
  check('config exposes free shipping threshold 999', config.json?.shipping?.freeAbove === 999);
  check('cash on delivery is always offered', (config.json?.paymentMethods || []).includes('cod'));

  const list = await call('GET', '/api/products?limit=60');
  const products = list.json?.items || [];
  check('catalogue seeded with at least 20 demo products', (list.json?.total || 0) >= 20, `total=${list.json?.total}`);
  check('every product has an image, price and MRP', products.length > 0 && products.every((p) => p.images?.length > 0 && p.price > 0 && p.mrp >= p.price));
  check('every product exposes stock availability', products.every((p) => typeof p.stock === 'number' && typeof p.inStock === 'boolean'));

  const searched = await call('GET', '/api/products?q=earbuds');
  check('live search returns matching products', (searched.json?.total || 0) >= 1, `total=${searched.json?.total}`);

  const category = list.json?.facets?.categories?.[0]?.slug;
  const filtered = await call('GET', `/api/products?category=${encodeURIComponent(category || '')}&limit=60`);
  check(
    'category filter only returns that category',
    (filtered.json?.items || []).length > 0 && filtered.json.items.every((p) => p.category === category),
    category,
  );

  const asc = await call('GET', '/api/products?sort=price-asc&limit=60');
  const ascPrices = (asc.json?.items || []).map((p) => p.price);
  check('sort by lowest price is ordered', ascPrices.every((p, i) => i === 0 || ascPrices[i - 1] <= p));

  const desc = await call('GET', '/api/products?sort=price-desc&limit=60');
  const descPrices = (desc.json?.items || []).map((p) => p.price);
  check('sort by highest price is ordered', descPrices.every((p, i) => i === 0 || descPrices[i - 1] >= p));

  const cheap = await call('GET', '/api/products?maxPrice=2000&limit=60');
  check('price range filter is respected', (cheap.json?.items || []).every((p) => p.price <= 2000));

  const rated = await call('GET', '/api/products?minRating=4&limit=60');
  check('rating filter is respected', (rated.json?.items || []).every((p) => p.rating >= 4));

  const deals = await call('GET', '/api/products?tag=deals&limit=60');
  check('deals tag only returns discounted products', (deals.json?.items || []).every((p) => p.discountPercent >= 45));

  const paged = await call('GET', '/api/products?limit=5&page=2');
  check('pagination returns one page of results', (paged.json?.items || []).length === 5 && paged.json?.page === 2);
  check('pagination reports total pages', paged.json?.pages === Math.ceil((paged.json?.total || 0) / 5));

  const detail = await call('GET', `/api/products/${products[0].slug}`);
  check('product detail page data loads', detail.status === 200 && detail.json?.product?.slug === products[0].slug);
  check('product detail includes related products', Array.isArray(detail.json?.related) && detail.json.related.length > 0);
  check('product detail includes reviews payload', Array.isArray(detail.json?.reviews));

  // ---------- Coupons ----------
  const coupons = await call('GET', '/api/coupons');
  const coupon = (coupons.json?.coupons || []).find((c) => (c.minSubtotal || 0) <= 4000) || coupons.json?.coupons?.[0];
  check('store publishes active coupons', Boolean(coupon?.code), JSON.stringify(coupons.json?.coupons?.length));

  const couponCheck = await call('POST', '/api/coupons/validate', { body: { code: coupon.code, subtotal: 6000 } });
  check('valid coupon returns a real discount', couponCheck.status === 200 && couponCheck.json?.discount > 0, JSON.stringify(couponCheck.json));
  check(
    'coupon totals arithmetic is correct',
    couponCheck.json?.totals?.total === Math.max(0, 6000 - (couponCheck.json?.discount || 0)),
    JSON.stringify(couponCheck.json?.totals),
  );

  const badCoupon = await call('POST', '/api/coupons/validate', { body: { code: 'NOT-A-COUPON', subtotal: 6000 } });
  check('invalid coupon is rejected', badCoupon.status === 400 && badCoupon.json?.code === 'COUPON_INVALID');

  // ---------- Authentication ----------
  const email = `tester${Date.now()}@example.com`;
  const register = await call('POST', '/api/auth/register', {
    body: { name: 'Test Shopper', email, password: 'TestPass123' },
  });
  const userCookie = register.cookie;
  check('customer can register', register.status === 201 && register.json?.user?.email === email, JSON.stringify(register.json));
  check('registration issues an httpOnly session cookie', userCookie.startsWith('js_session='), userCookie.slice(0, 20));

  const me = await call('GET', '/api/auth/me', { cookie: userCookie });
  check('session restores the signed-in user', me.json?.user?.email === email);
  check('me reports integration status without faking it', me.json?.integrations?.razorpay === false);

  const dup = await call('POST', '/api/auth/register', { body: { name: 'Test Shopper', email, password: 'TestPass123' } });
  check('duplicate registration is rejected', dup.status === 409);

  const guestOrder = await call('POST', '/api/orders', { body: { items: [{ productId: products[0].id, qty: 1 }] } });
  check('guest cannot place an order', guestOrder.status === 401);

  // ---------- Cart -> checkout -> order ----------
  const cartItems = products
    .filter((p) => p.stock > 0)
    .slice(0, 2)
    .map((p) => ({ productId: p.id, qty: 1 }));
  const expectedSubtotal = cartItems.reduce((sum, line) => {
    const product = products.find((p) => p.id === line.productId);
    return sum + product.price * line.qty;
  }, 0);

  const customer = {
    fullName: 'Test Shopper',
    mobile: '9876543210',
    email,
    address: 'Flat 402, Sunrise Residency, MG Road',
    city: 'Pune',
    state: 'Maharashtra',
    pincode: '411001',
    landmark: 'Near Metro Station',
    notes: 'Please call before delivery',
  };

  const useCoupon = expectedSubtotal >= (coupon.minSubtotal || 0);
  const placed = await call('POST', '/api/orders', {
    cookie: userCookie,
    body: {
      items: cartItems,
      customer,
      paymentMethod: 'cod',
      couponCode: useCoupon ? coupon.code : undefined,
    },
  });
  const order = placed.json?.order;
  check('cash-on-delivery order is placed', placed.status === 201 && Boolean(order?.id), JSON.stringify(placed.json));
  check('order gets a human-readable order number', /^JS\d+$/.test(order?.orderNumber || ''), order?.orderNumber);
  check('order stores the delivery address', order?.customer?.pincode === '411001' && order?.customer?.city === 'Pune');
  check('order subtotal matches the cart', order?.pricing?.subtotal === expectedSubtotal, `${order?.pricing?.subtotal} vs ${expectedSubtotal}`);
  check(
    'order total equals subtotal minus discount plus shipping',
    order?.pricing?.total === order?.pricing?.subtotal - order?.pricing?.discount + order?.pricing?.shipping,
    JSON.stringify(order?.pricing),
  );
  check('COD payment is pending, not faked as paid', order?.payment?.method === 'cod' && order?.payment?.status === 'cod_pending');
  check('new order starts in placed status', order?.status === 'placed');
  check('order timeline records the first step', order?.timeline?.length === 1 && order.timeline[0].status === 'placed');

  const invalidOrder = await call('POST', '/api/orders', {
    cookie: userCookie,
    body: { items: cartItems, customer: { ...customer, pincode: '12' }, paymentMethod: 'cod' },
  });
  check('server rejects an invalid PIN code', invalidOrder.status === 400 && invalidOrder.json?.field === 'pincode');

  const razorpayOrder = await call('POST', '/api/orders', {
    cookie: userCookie,
    body: { items: cartItems, customer, paymentMethod: 'razorpay' },
  });
  check(
    'online payment is refused when Razorpay keys are absent',
    razorpayOrder.status === 503 && razorpayOrder.json?.code === 'PAYMENT_NOT_CONFIGURED',
    JSON.stringify(razorpayOrder.json),
  );

  // ---------- Order history and tracking ----------
  const history = await call('GET', '/api/orders', { cookie: userCookie });
  check('customer sees the order in order history', (history.json?.orders || []).some((o) => o.id === order.id));

  const tracking = await call('GET', `/api/orders/track/${order.orderNumber}`, { cookie: userCookie });
  check(
    'order tracking returns the current step',
    tracking.status === 200 &&
      tracking.json?.order?.id === order.id &&
      Array.isArray(tracking.json?.flow) &&
      tracking.json?.currentStep === tracking.json.flow.indexOf('placed'),
    JSON.stringify({ status: tracking.status, currentStep: tracking.json?.currentStep }),
  );

  // ---------- Database persistence ----------
  const dbFile = path.join(DATA_DIR, 'db.json');
  const db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  check('orders are persisted to the database file', (db.orders || []).some((o) => o.id === order.id));
  check('registered customer is persisted', (db.users || []).some((u) => u.email === email));
  check('passwords are stored hashed, never in plain text', db.users.every((u) => !u.passwordHash || !u.passwordHash.includes('TestPass123')));
  check('stock is reduced after a COD order', db.products.find((p) => p.id === cartItems[0].productId).stock < products.find((p) => p.id === cartItems[0].productId).stock);

  // ---------- Admin ----------
  const prevAdminPassword = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_PASSWORD = '82460193';
  check('an 8-character numeric admin password counts as configured', integrationStatus().adminConfigured === true);
  check('the admin password minimum is 8 characters', integrationStatus().adminPasswordMinLength === 8);
  process.env.ADMIN_PASSWORD = '8246019';
  check('a 7-character admin password is rejected as too short', integrationStatus().adminConfigured === false);
  if (prevAdminPassword === undefined) delete process.env.ADMIN_PASSWORD;
  else process.env.ADMIN_PASSWORD = prevAdminPassword;

  const noAdmin = await call('GET', '/api/admin/stats');
  check('admin stats are protected', noAdmin.status === 401);

  const removedSetup = await call('POST', '/api/admin/setup', { body: { username: 'someone', password: 'hijack-me-1' } });
  check('there is no public admin setup endpoint to claim the dashboard', removedSetup.status === 404, JSON.stringify(removedSetup.json));

  const wrongAdmin = await call('POST', '/api/admin/login', { body: { username: ADMIN_USER, password: 'wrong-password' } });
  check('admin login rejects a wrong password', wrongAdmin.status === 401);

  const wrongUser = await call('POST', '/api/admin/login', { body: { username: 'someone-else', password: ADMIN_PASS } });
  check('admin login rejects a wrong username', wrongUser.status === 401);

  const adminLogin = await call('POST', '/api/admin/login', { body: { username: ADMIN_USER, password: ADMIN_PASS } });
  const adminCookie = adminLogin.cookie;
  check('the built-in jitendra administrator signs in with the configured password', adminLogin.status === 200 && adminCookie.startsWith('js_admin='), JSON.stringify(adminLogin.json));
  check('the signed-in admin is identified as jitendra', adminLogin.json?.admin?.username === ADMIN_USER, JSON.stringify(adminLogin.json));

  const adminMe = await call('GET', '/api/admin/me', { cookie: adminCookie });
  check('the admin session is recognised on reload', adminMe.status === 200 && adminMe.json?.admin?.username === ADMIN_USER, JSON.stringify(adminMe.json));

  check('the built-in password is stored only as a scrypt digest, never as plain text', (() => {
    const source = fs.readFileSync(path.join(ROOT, 'server', 'auth.js'), 'utf8');
    const match = source.match(/BUILTIN_ADMIN_HASH =\s*\n?\s*'(scrypt:[^']+)'/);
    return Boolean(match) && !match[1].includes(ADMIN_PASS) && !source.includes(`'${ADMIN_PASS}'`);
  })());

  const stats = await call('GET', '/api/admin/stats', { cookie: adminCookie });
  check('admin dashboard stats load', stats.status === 200 && stats.json && Object.keys(stats.json).length > 0);

  const adminOrders = await call('GET', '/api/admin/orders', { cookie: adminCookie });
  check('admin sees all orders', (adminOrders.json?.orders || []).some((o) => o.id === order.id));

  const statusUpdate = await call('PATCH', `/api/admin/orders/${order.id}/status`, { cookie: adminCookie, body: { status: 'confirmed' } });
  check('admin can update order status', statusUpdate.status === 200, JSON.stringify(statusUpdate.json));

  const afterStatus = await call('GET', `/api/orders/${order.id}`, { cookie: userCookie });
  check('customer sees the updated order status', afterStatus.json?.order?.status === 'confirmed', afterStatus.json?.order?.status);

  // ---------- Store owner shopping while signed in at /admin ----------
  // The owner signs in at /admin and then buys in the same browser. That used to be
  // answered with "please sign in" and the order never reached the dashboard.
  const adminShopperMe = await call('GET', '/api/auth/me', { cookie: adminCookie });
  check(
    'the storefront recognises the admin sign-in as a signed-in shopper',
    adminShopperMe.json?.user?.viaAdmin === true,
    JSON.stringify(adminShopperMe.json?.user),
  );

  const adminPlaced = await call('POST', '/api/orders', {
    cookie: adminCookie,
    body: { items: cartItems, customer: { ...customer, fullName: 'Jitendra (Store Admin)' }, paymentMethod: 'cod' },
  });
  check(
    'the signed-in admin can place a storefront order',
    adminPlaced.status === 201 && Boolean(adminPlaced.json?.order?.id),
    JSON.stringify(adminPlaced.json),
  );

  const adminOrdersWithNew = await call('GET', '/api/admin/orders', { cookie: adminCookie });
  check(
    'that order shows up in the admin dashboard order list',
    (adminOrdersWithNew.json?.orders || []).some((o) => o.id === adminPlaced.json?.order?.id),
    JSON.stringify((adminOrdersWithNew.json?.orders || []).map((o) => o.id)),
  );

  const adminProfile = await call('PATCH', '/api/auth/profile', { cookie: adminCookie, body: { name: 'Jitendra' } });
  check(
    'the admin sign-in cannot overwrite a customer profile record',
    adminProfile.status === 400 && adminProfile.json?.code === 'ADMIN_SHOPPER_READONLY',
    JSON.stringify(adminProfile.json),
  );

  const created = await call('POST', '/api/admin/products', {
    cookie: adminCookie,
    body: {
      name: 'Test Product Wireless Speaker',
      category,
      price: 1499,
      mrp: 2999,
      stock: 12,
      description: 'A demo product created by the automated admin workflow test to prove product management works end to end.',
      images: [],
      specs: { Colour: 'Navy', Warranty: '1 year' },
    },
  });
  const newProduct = created.json?.product;
  check('admin can create a product', created.status === 201 && Boolean(newProduct?.id), JSON.stringify(created.json));

  const publicNew = await call('GET', `/api/products/${newProduct?.slug}`);
  check('new product is visible in the storefront', publicNew.status === 200 && publicNew.json?.product?.id === newProduct?.id);

  const updated = await call('PUT', `/api/admin/products/${newProduct?.id}`, { cookie: adminCookie, body: { price: 1299, stock: 3 } });
  check('admin can update price and stock', updated.status === 200 && updated.json?.product?.price === 1299 && updated.json?.product?.stock === 3, JSON.stringify(updated.json?.product));

  const deleted = await call('DELETE', `/api/admin/products/${newProduct?.id}?hard=1`, { cookie: adminCookie });
  check('admin can delete a product', deleted.status === 200);

  const goneProduct = await call('GET', `/api/products/${newProduct?.slug}`);
  check('deleted product disappears from the storefront', goneProduct.status === 404);

  const customers = await call('GET', '/api/admin/customers', { cookie: adminCookie });
  check('admin can list registered customers', (customers.json?.customers || []).some((c) => c.email === email));

  // ---------- Support forms ----------
  const newsletter = await call('POST', '/api/newsletter', { body: { email } });
  check('newsletter subscription works', newsletter.status === 201 || newsletter.status === 200, String(newsletter.status));

  const contact = await call('POST', '/api/contact', {
    body: { name: 'Test Shopper', email, subject: 'Order help', message: 'I would like to know when my order will be delivered.' },
  });
  check('contact form submission works', contact.status === 201 || contact.status === 200, String(contact.status));

  const badContact = await call('POST', '/api/contact', { body: { name: 'X', email: 'nope', message: 'hi' } });
  check('contact form validates input', badContact.status === 400);

  // ---------- Downloadable / installable app ----------
  const manifest = JSON.parse(
    fs.readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'),
  );
  const icons = manifest.icons || [];
  const iconFiles = icons.map((icon) => new URL(`../public${icon.src}`, import.meta.url));
  check('manifest declares app icons for installation', icons.length >= 2, JSON.stringify(icons));
  check(
    'every declared icon exists and is a real PNG',
    iconFiles.length > 0 &&
      iconFiles.every((file) => fs.existsSync(file) && fs.readFileSync(file).subarray(1, 4).toString() === 'PNG'),
    iconFiles.map((file) => file.pathname).join(', '),
  );
  check(
    'manifest launches the store standalone from /',
    manifest.display === 'standalone' && manifest.start_url === '/',
    `${manifest.display} ${manifest.start_url}`,
  );
  const downloadPage = fs.readFileSync(new URL('../src/pages/Download.tsx', import.meta.url), 'utf8');
  check('the download page offers the install action', downloadPage.includes('Install the app'));
  check(
    'the storefront links to the download page',
    fs.readFileSync(new URL('../src/components/Layout.tsx', import.meta.url), 'utf8').includes("to: '/download'"),
  );
  check(
    'the download route is registered',
    fs.readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8').includes('path="/download"'),
  );
} catch (error) {
  check('test run completed without exceptions', false, error.message);
} finally {
  server.kill('SIGTERM');
  await new Promise((r) => setTimeout(r, 300));
  try {
    fs.rmSync(DATA_DIR, { recursive: true, force: true });
  } catch {
    /* best effort */
  }
}

const failed = results.filter((r) => !r.ok);
const passed = results.length - failed.length;
console.log(`\n${passed}/${results.length} checks passed`);
if (failed.length > 0) {
  exitCode = 1;
  console.error(`\n${failed.length} check(s) failed:`);
  for (const f of failed) console.error(` - ${f.name}${f.detail ? ` (${f.detail})` : ''}`);
}
process.exit(exitCode);
