// Session, password and rate-limit helpers. Passwords use scrypt; sessions are opaque
// random tokens stored hashed in the database and delivered in httpOnly cookies.
import crypto from 'node:crypto';
import { ADMIN_PASSWORD_MIN } from './config.js';
import { getDb, mutate, newId, publicUser } from './store.js';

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

export function currentUser(req) {
  const session = sessionFrom(req, 'customer');
  if (!session || !session.userId) return null;
  const user = getDb().users.find((u) => u.id === session.userId);
  if (!user || user.status === 'blocked') return null;
  return user;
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

export function adminConfig() {
  const db = getDb();
  const stored = db.admin || null;
  const username = process.env.ADMIN_USERNAME || stored?.username || 'jitendra';
  const password = process.env.ADMIN_PASSWORD || '';
  const envConfigured = password.length >= ADMIN_PASSWORD_MIN;
  const hash = stored?.passwordHash || '';
  return {
    username,
    password,
    hash,
    configured: envConfigured || Boolean(hash),
    source: envConfigured ? 'environment' : hash ? 'dashboard' : 'none',
  };
}

/**
 * First-run admin password creation. Only allowed while no password exists, so an
 * existing administrator can never be replaced by an anonymous request.
 */
export function setAdminPassword({ username, password }) {
  const clean = String(password || '');
  if (clean.length < ADMIN_PASSWORD_MIN) {
    return { ok: false, error: `Administrator password must be at least ${ADMIN_PASSWORD_MIN} characters.` };
  }
  if (clean.length > 200) {
    return { ok: false, error: 'Administrator password is too long.' };
  }
  const cfg = adminConfig();
  if (cfg.configured) {
    return { ok: false, code: 'ADMIN_ALREADY_CONFIGURED', error: 'An administrator password already exists. Sign in instead.' };
  }
  const adminUsername = String(username || 'jitendra').trim().slice(0, 40) || 'jitendra';
  const passwordHash = hashPassword(clean);
  mutate((db) => {
    db.admin = { username: adminUsername, passwordHash, createdAt: new Date().toISOString() };
  });
  return { ok: true, username: adminUsername };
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
