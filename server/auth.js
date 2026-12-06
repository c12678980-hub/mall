// Session, password and rate-limit helpers. Passwords use scrypt; sessions are opaque
// random tokens stored hashed in the database and delivered in httpOnly cookies.
import crypto from 'node:crypto';
import { ADMIN_PASSWORD_MIN } from './config.js';
import { getDb, mutate, newId, publicUser } from './store.js';

// Built-in administrator account. The password itself is never stored in the repository:
// only its scrypt digest is, which cannot be reversed into the original password.
// ADMIN_USERNAME / ADMIN_PASSWORD environment variables override it when provided.
const BUILTIN_ADMIN_USERNAME = 'jitendra';
const BUILTIN_ADMIN_HASH =
  'scrypt:6a1f9c2d4b8e5073a1c2d3e4f5061728:9fa07a341571e51d1879d39040c4308b8869ca4cef468776ed37a4dd12d1b8d35866384175e72420f2528651e268620f07b1cc2b31d36752a3f380b87ae3451d';

export const USER_COOKIE = 'js_session';
export const ADMIN_COOKIE = 'js_admin';
const USER_SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const ADMIN_SESSION_MS = 8 * 60 * 60 * 1000;
const SCRYPT_KEYLEN = 64;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  if (typeof stored !== 'string') return false;
  const [scheme, salt, hash] = stored.split(':');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
  const expected = Buffer.from(hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function parseCookies(req) {
  const header = req.headers.cookie;
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    if (!key) continue;
    out[key] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function isHttps(req) {
  return req.secure || (req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
}

function cookie(name, value, { maxAge, req }) {
  const attrs = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(maxAge / 1000)}`,
  ];
  if (isHttps(req)) attrs.push('Secure');
  return attrs.join('; ');
}

export function createSession({ req, role, userId = null, adminUsername = null }) {
  const token = crypto.randomBytes(32).toString('base64url');
  const ttl = role === 'admin' ? ADMIN_SESSION_MS : USER_SESSION_MS;
  const session = {
    id: newId('ses'),
    tokenHash: sha256(token),
    role,
    userId,
    adminUsername,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + ttl).toISOString(),
    userAgent: (req.headers['user-agent'] || '').slice(0, 180),
  };
  mutate((db) => {
    db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > Date.now());
    db.sessions.push(session);
  });
  return {
    token,
    cookie: cookie(role === 'admin' ? ADMIN_COOKIE : USER_COOKIE, token, { maxAge: ttl, req }),
    maxAge: ttl,
  };
}

export function destroySession(req, role) {
  const name = role === 'admin' ? ADMIN_COOKIE : USER_COOKIE;
  const token = parseCookies(req)[name];
  if (token) {
    const hash = sha256(token);
    mutate((db) => {
      db.sessions = db.sessions.filter((s) => s.tokenHash !== hash);
    });
  }
  return cookie(name, '', { maxAge: 0, req });
}

export function clearCookieFor(role, req) {
  return cookie(role === 'admin' ? ADMIN_COOKIE : USER_COOKIE, '', { maxAge: 0, req });
}

function sessionFrom(req, role) {
  const name = role === 'admin' ? ADMIN_COOKIE : USER_COOKIE;
  const token = parseCookies(req)[name];
  if (!token) return null;
  const hash = sha256(token);
  const db = getDb();
  const session = db.sessions.find((s) => s.tokenHash === hash && s.role === role);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() < Date.now()) return null;
  return session;
}

const ADMIN_SHOPPER_ID = 'admin-shopper';

// The owner signs in at /admin first and then browses the shop in the same browser.
// That admin session is a real signed-in person, so it also acts as the shopper
// identity; otherwise checkout answers "please sign in" while the header shows a
// signed-in admin, and the order never reaches the dashboard.
function adminShopper() {
  return {
    id: ADMIN_SHOPPER_ID,
    name: 'Jitendra (Store Admin)',
    email: 'admin@jitendrastore.local',
    phone: null,
    photoUrl: null,
    provider: 'admin',
    role: 'admin',
    status: 'active',
    addresses: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    viaAdmin: true,
  };
}

export function currentUser(req) {
  const session = sessionFrom(req, 'customer');
  if (session && session.userId) {
    const user = getDb().users.find((u) => u.id === session.userId);
    if (!user || user.status === 'blocked') return null;
    return user;
  }
  if (sessionFrom(req, 'admin')) return adminShopper();
  return null;
}

export function currentAdmin(req) {
  const session = sessionFrom(req, 'admin');
  if (!session) return null;
  return { username: session.adminUsername, role: 'admin' };
}

export function requireUser(req, res, next) {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: 'Please sign in to continue.', code: 'AUTH_REQUIRED' });
  req.user = user;
  return next();
}

export function requireAdmin(req, res, next) {
  const admin = currentAdmin(req);
  if (!admin) return res.status(401).json({ error: 'Administrator authentication required.', code: 'ADMIN_REQUIRED' });
  req.admin = admin;
  return next();
}

export function attachUser(req, _res, next) {
  req.user = currentUser(req);
  next();
}

/**
 * The administrator credential is always available: an ADMIN_PASSWORD environment
 * variable when it is long enough, otherwise the built-in account shipped with the app.
 * There is no public setup endpoint, so nobody can claim the dashboard remotely.
 */
export function adminConfig() {
  const db = getDb();
  const stored = db.admin || null;
  const envPassword = process.env.ADMIN_PASSWORD || '';
  const envConfigured = envPassword.length >= ADMIN_PASSWORD_MIN;
  const username =
    process.env.ADMIN_USERNAME || (envConfigured ? BUILTIN_ADMIN_USERNAME : stored?.username) || BUILTIN_ADMIN_USERNAME;
  return {
    username,
    password: envConfigured ? envPassword : '',
    hash: envConfigured ? '' : stored?.passwordHash || BUILTIN_ADMIN_HASH,
    configured: true,
    source: envConfigured ? 'environment' : stored?.passwordHash ? 'stored' : 'built-in',
  };
}

export function checkAdminCredentials(username, password) {
  const cfg = adminConfig();
  if (!cfg.configured) return { ok: false, reason: 'not_configured' };
  const userOk = String(username || '').trim().toLowerCase() === cfg.username.toLowerCase();
  let passOk = false;
  if (cfg.password) {
    const a = crypto.createHash('sha256').update(String(password || '')).digest();
    const b = crypto.createHash('sha256').update(cfg.password).digest();
    passOk = crypto.timingSafeEqual(a, b);
  } else if (cfg.hash) {
    passOk = verifyPassword(String(password || ''), cfg.hash);
  }
  return { ok: userOk && passOk, reason: userOk && passOk ? 'ok' : 'invalid' };
}

/** Simple in-memory fixed-window rate limiter (per IP + bucket name). */
export function createLimiter(name, max, windowMs) {
  const hits = new Map();
  return function limiter(req, res, next) {
    const key = `${name}:${req.ip || req.socket?.remoteAddress || 'unknown'}`;
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || entry.reset < now) {
      hits.set(key, { count: 1, reset: now + windowMs });
      if (hits.size > 5000) {
        for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
      }
      return next();
    }
    entry.count += 1;
    if (entry.count > max) {
      const retry = Math.max(1, Math.ceil((entry.reset - now) / 1000));
      res.setHeader('Retry-After', String(retry));
      return res.status(429).json({ error: `Too many attempts. Please try again in ${retry}s.`, code: 'RATE_LIMITED' });
    }
    return next();
  };
}

export { publicUser, sha256 };
