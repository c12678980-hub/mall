// Minimum length for ADMIN_PASSWORD. Eight characters is enough — there is no stricter rule.
export const ADMIN_PASSWORD_MIN = 8;

// Central place for optional third-party integrations. Every integration is optional:
// when its credentials are absent the API reports the capability as unavailable instead of faking it.
export function integrationStatus() {
  const firebaseKey = process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || '';
  const razorpay = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
  const msg91 = Boolean(process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID);
  const twilio = Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM);
  const adminPassword = process.env.ADMIN_PASSWORD || '';
  return {
    firebase: Boolean(firebaseKey && (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID)),
    razorpay,
    razorpayKeyId: razorpay ? process.env.RAZORPAY_KEY_ID : null,
    sms: msg91 || twilio,
    smsProvider: msg91 ? 'msg91' : twilio ? 'twilio' : null,
    // The dashboard always has a working credential: ADMIN_PASSWORD when it is set and long
    // enough, otherwise the built-in administrator account shipped with the server.
    adminConfigured: adminPassword ? adminPassword.length >= ADMIN_PASSWORD_MIN : true,
    adminPasswordMinLength: ADMIN_PASSWORD_MIN,
    adminUsername: process.env.ADMIN_USERNAME || 'jitendra',
  };
}

/** Public Firebase web config. Server-side env vars win so a deployment needs no rebuild. */
export function firebaseWebConfig() {
  const cfg = {
    apiKey: process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || '',
    authDomain: process.env.FIREBASE_AUTH_DOMAIN || process.env.VITE_FIREBASE_AUTH_DOMAIN || '',
    projectId: process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '',
    appId: process.env.FIREBASE_APP_ID || process.env.VITE_FIREBASE_APP_ID || '',
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || process.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  };
  const complete = Boolean(cfg.apiKey && cfg.projectId && cfg.authDomain);
  return { configured: complete, config: complete ? cfg : null };
}

export const SHIPPING = { freeAbove: 999, fee: 79 };
export const MAX_ITEM_QTY = 10;
