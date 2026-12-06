import { Router } from 'express';
import { getDb, mutate, newId, publicUser } from '../store.js';
import {
  hashPassword,
  verifyPassword,
  createSession,
  destroySession,
  createLimiter,
  currentUser,
  USER_COOKIE,
  ADMIN_COOKIE,
  parseCookies,
} from '../auth.js';
import { integrationStatus } from '../config.js';
import { verifyFirebaseIdToken } from '../firebase.js';
import { sendOtpSms } from '../sms.js';
import crypto from 'node:crypto';

const router = Router();
const loginLimiter = createLimiter('login', 12, 5 * 60 * 1000);
const registerLimiter = createLimiter('register', 8, 15 * 60 * 1000);
const otpLimiter = createLimiter('otp', 6, 10 * 60 * 1000);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_RESEND_MS = 30 * 1000;

function setSessionCookie(res, session) {
  res.setHeader('Set-Cookie', session.cookie);
}

function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8) return 'Password must be at least 8 characters long.';
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return 'Password must include a letter and a number.';
  return null;
}

export function normalizePhone(raw, countryCode = '+91') {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return null;
  const cc = String(countryCode || '+91').replace(/\D/g, '') || '91';
  let national = digits;
  if (digits.length > 10 && digits.startsWith(cc)) national = digits.slice(cc.length);
  if (national.length < 8 || national.length > 12) return null;
  return { e164: `+${cc}${national}`, national, countryCode: `+${cc}` };
}

router.get('/me', (req, res) => {
  const user = currentUser(req);
  const integrations = integrationStatus();
  const { configured: firebaseConfigured } = { configured: integrations.firebase };
  res.json({
    user: user ? publicUser(user) : null,
    integrations: {
      firebase: firebaseConfigured,
      razorpay: integrations.razorpay,
      sms: integrations.sms,
      adminConfigured: integrations.adminConfigured,
    },
  });
});

router.post('/register', registerLimiter, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (name.length < 2) return res.status(400).json({ error: 'Please enter your full name.', field: 'name' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.', field: 'email' });
  const pwError = validatePassword(password);
  if (pwError) return res.status(400).json({ error: pwError, field: 'password' });

  const db = getDb();
  if (db.users.some((u) => (u.email || '').toLowerCase() === email)) {
    return res.status(409).json({ error: 'An account with this email already exists. Please sign in.', field: 'email' });
  }

  const user = {
    id: newId('usr'),
    name,
    email,
    phone: null,
    photoUrl: null,
    provider: 'password',
    passwordHash: hashPassword(password),
    role: 'customer',
    status: 'active',
    addresses: [],
    recentlyViewed: [],
    createdAt: new Date().toISOString(),
  };
  mutate((data) => {
    data.users.push(user);
  });
  const session = createSession({ req, role: 'customer', userId: user.id });
  setSessionCookie(res, session);
  res.status(201).json({ user: publicUser(user) });
});

router.post('/login', loginLimiter, (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });

  const user = getDb().users.find((u) => (u.email || '').toLowerCase() === email);
  if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: 'Incorrect email or password.' });
  }
  if (user.status === 'blocked') {
    return res.status(403).json({ error: 'This account has been suspended. Please contact support.' });
  }
  const session = createSession({ req, role: 'customer', userId: user.id });
  setSessionCookie(res, session);
  res.json({ user: publicUser(user) });
});

router.post('/logout', (req, res) => {
  const cookie = destroySession(req, 'customer');
  res.setHeader('Set-Cookie', [cookie, `${ADMIN_COOKIE}=; Path=/; Max-Age=0`]);
  res.json({ ok: true });
});

// Verifies a Firebase ID token server-side with Google Identity Toolkit, then upserts the customer.
router.post('/firebase', loginLimiter, async (req, res) => {
  const idToken = String(req.body?.idToken || '');
  if (!idToken) return res.status(400).json({ error: 'Missing Firebase ID token.' });
  try {
    const profile = await verifyFirebaseIdToken(idToken);
    const email = (profile.email || '').toLowerCase();
    const db = getDb();
    let user = db.users.find(
      (u) =>
        (profile.uid && u.firebaseUid === profile.uid) ||
        (email && (u.email || '').toLowerCase() === email) ||
        (profile.phone && u.phone === profile.phone),
    );
    if (!user) {
      user = {
        id: newId('usr'),
        name: profile.name || email.split('@')[0] || 'JITENDRA STORE customer',
        email: email || null,
        phone: profile.phone || null,
        photoUrl: profile.photoUrl || null,
        provider: profile.providers.includes('phone') ? 'phone' : 'google',
        firebaseUid: profile.uid,
        role: 'customer',
        status: 'active',
        addresses: [],
        recentlyViewed: [],
        createdAt: new Date().toISOString(),
      };
      mutate((data) => {
        data.users.push(user);
      });
    } else {
      mutate((data) => {
        const target = data.users.find((u) => u.id === user.id);
        target.firebaseUid = profile.uid || target.firebaseUid;
        if (profile.photoUrl) target.photoUrl = profile.photoUrl;
        if (profile.name) target.name = profile.name;
        if (profile.phone) target.phone = profile.phone;
        if (!target.provider || target.provider === 'password') target.provider = email ? 'google' : 'phone';
      });
      user = getDb().users.find((u) => u.id === user.id);
    }
    if (user.status === 'blocked') {
      return res.status(403).json({ error: 'This account has been suspended. Please contact support.' });
    }
    const session = createSession({ req, role: 'customer', userId: user.id });
    setSessionCookie(res, session);
    return res.json({ user: publicUser(user) });
  } catch (err) {
    const status = err.status || 502;
    return res.status(status).json({
      error:
        err.message === 'FIREBASE_NOT_CONFIGURED'
          ? 'Google and phone sign-in require Firebase credentials on the server.'
          : err.message === 'INVALID_FIREBASE_TOKEN'
            ? 'That sign-in token could not be verified. Please try again.'
            : 'Could not reach Firebase to verify your sign-in. Please try again.',
      code: err.message,
    });
  }
});

// ---- Mobile OTP (server-generated, hashed, expiring) -------------------------------
router.post('/otp/send', otpLimiter, async (req, res) => {
  const phone = normalizePhone(req.body?.phone, req.body?.countryCode);
  if (!phone) return res.status(400).json({ error: 'Enter a valid mobile number (8-12 digits).' });

  const db = getDb();
  db.otps = db.otps || [];
  const existing = db.otps.find((o) => o.phone === phone.e164);
  if (existing && Date.now() - new Date(existing.sentAt).getTime() < OTP_RESEND_MS) {
    const wait = Math.ceil((OTP_RESEND_MS - (Date.now() - new Date(existing.sentAt).getTime())) / 1000);
    return res.status(429).json({ error: `Please wait ${wait}s before requesting another OTP.`, retryAfter: wait });
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const record = {
    id: newId('otp'),
    phone: phone.e164,
    codeHash: crypto.createHash('sha256').update(`${phone.e164}:${code}`).digest('hex'),
    attempts: 0,
    sentAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + OTP_TTL_MS).toISOString(),
  };
  mutate((data) => {
    data.otps = (data.otps || []).filter((o) => new Date(o.expiresAt).getTime() > Date.now() && o.phone !== phone.e164);
    data.otps.push(record);
  });

  const delivery = await sendOtpSms(phone.e164, code);
  if (!delivery.sent) {
    // No SMS gateway configured: the code is returned so the flow stays testable, and the UI
    // labels it explicitly as an unverified delivery channel. Verification itself is real.
    return res.json({
      sent: true,
      delivery: 'preview',
      previewCode: code,
      phone: phone.e164,
      expiresInSeconds: OTP_TTL_MS / 1000,
      notice: 'No SMS gateway is configured, so the code is shown here for testing. Add MSG91 or Twilio keys to deliver real SMS.',
    });
  }
  return res.json({
    sent: true,
    delivery: 'sms',
    phone: phone.e164,
    expiresInSeconds: OTP_TTL_MS / 1000,
    notice: `OTP sent to ${phone.e164}.`,
  });
});

router.post('/otp/verify', loginLimiter, (req, res) => {
  const phone = normalizePhone(req.body?.phone, req.body?.countryCode);
  const code = String(req.body?.code || '').replace(/\D/g, '');
  if (!phone) return res.status(400).json({ error: 'Enter a valid mobile number.' });
  if (code.length !== 6) return res.status(400).json({ error: 'Enter the 6-digit OTP.' });

  const db = getDb();
  const record = (db.otps || []).find((o) => o.phone === phone.e164);
  if (!record) return res.status(400).json({ error: 'No OTP was requested for this number. Please request a new one.' });
  if (new Date(record.expiresAt).getTime() < Date.now()) {
    mutate((data) => {
      data.otps = (data.otps || []).filter((o) => o.phone !== phone.e164);
    });
    return res.status(400).json({ error: 'This OTP has expired. Please request a new one.' });
  }
  if (record.attempts >= 5) {
    return res.status(429).json({ error: 'Too many incorrect attempts. Please request a new OTP.' });
  }
  const expected = crypto.createHash('sha256').update(`${phone.e164}:${code}`).digest('hex');
  const ok = expected.length === record.codeHash.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(record.codeHash));
  if (!ok) {
    mutate((data) => {
      const target = (data.otps || []).find((o) => o.phone === phone.e164);
      if (target) target.attempts += 1;
    });
    const left = 4 - record.attempts;
    return res.status(400).json({ error: `Incorrect OTP. ${left > 0 ? `${left} attempt(s) left.` : 'Please request a new OTP.'}` });
  }

  let user = db.users.find((u) => u.phone === phone.e164);
  if (!user) {
    user = {
      id: newId('usr'),
      name: `Customer ${phone.national.slice(-4)}`,
      email: null,
      phone: phone.e164,
      photoUrl: null,
      provider: 'phone',
      role: 'customer',
      status: 'active',
      addresses: [],
      recentlyViewed: [],
      createdAt: new Date().toISOString(),
    };
    mutate((data) => {
      data.users.push(user);
      data.otps = (data.otps || []).filter((o) => o.phone !== phone.e164);
    });
  } else {
    mutate((data) => {
      data.otps = (data.otps || []).filter((o) => o.phone !== phone.e164);
    });
  }
  if (user.status === 'blocked') {
    return res.status(403).json({ error: 'This account has been suspended. Please contact support.' });
  }
  const session = createSession({ req, role: 'customer', userId: user.id });
  setSessionCookie(res, session);
  return res.json({ user: publicUser(user) });
});

function sanitizeAddress(input = {}) {
  const digits = (value) => String(value || '').replace(/\D/g, '');
  return {
    id: String(input.id || newId('adr')).slice(0, 40),
    label: String(input.label || 'Home').trim().slice(0, 30),
    fullName: String(input.fullName || '').trim().slice(0, 80),
    mobile: digits(input.mobile).slice(-10),
    address: String(input.address || '').trim().slice(0, 300),
    city: String(input.city || '').trim().slice(0, 60),
    state: String(input.state || '').trim().slice(0, 60),
    pincode: digits(input.pincode).slice(0, 6),
    landmark: String(input.landmark || '').trim().slice(0, 120),
  };
}

router.patch('/profile', (req, res) => {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: 'Please sign in to continue.', code: 'AUTH_REQUIRED' });

  const updates = {};
  if (req.body?.name !== undefined) {
    const name = String(req.body.name).trim();
    if (name.length < 2) return res.status(400).json({ error: 'Name must be at least 2 characters.', field: 'name' });
    updates.name = name.slice(0, 80);
  }
  if (req.body?.addresses !== undefined) {
    if (!Array.isArray(req.body.addresses)) return res.status(400).json({ error: 'Addresses must be a list.' });
    if (req.body.addresses.length > 10) return res.status(400).json({ error: 'You can save up to 10 addresses.' });
    updates.addresses = req.body.addresses.map(sanitizeAddress);
  }

  if (user.viaAdmin) {
    return res.status(400).json({
      error: 'You are signed in with the store-admin account. Create a customer account to save a profile and addresses.',
      code: 'ADMIN_SHOPPER_READONLY',
    });
  }

  mutate((data) => {
    const target = data.users.find((u) => u.id === user.id);
    Object.assign(target, updates);
  });
  res.json({ user: publicUser(getDb().users.find((u) => u.id === user.id)) });
});

router.get('/debug/cookies', (req, res) => {
  if (process.env.NODE_ENV === 'production') return res.status(404).json({ error: 'Not found' });
  const cookies = parseCookies(req);
  res.json({ hasUserCookie: Boolean(cookies[USER_COOKIE]), hasAdminCookie: Boolean(cookies[ADMIN_COOKIE]) });
});

export default router;
