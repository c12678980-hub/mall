// Firebase client SDK bridge. Loaded lazily so the bundle stays small and the app still works
// when Firebase credentials have not been configured yet.
import type { FirebaseWebConfig } from './types';

type AuthLike = any;
let cachedAuth: AuthLike | null = null;
let cachedKey = '';
let pendingAuth: Promise<AuthLike> | null = null;
const phoneConfirmations = new Map<string, any>();

function keyOf(cfg: FirebaseWebConfig): string {
  return [cfg.apiKey, cfg.authDomain, cfg.projectId, cfg.appId].join('|');
}

async function getAuthInstance(cfg: FirebaseWebConfig): Promise<AuthLike> {
  if (!cfg.configured || !cfg.apiKey) {
    throw new Error('Firebase is not configured. Add your Firebase web config on the server to enable Google and phone sign-in.');
  }
  const key = keyOf(cfg);
  if (cachedAuth && key === cachedKey) return cachedAuth;
  if (pendingAuth && key === cachedKey) return pendingAuth;

  cachedKey = key;
  pendingAuth = (async () => {
    const [{ initializeApp, getApps, getApp }, { getAuth }] = await Promise.all([
      import('firebase/app'),
      import('firebase/auth'),
    ]);
    const app = getApps().length ? getApp() : initializeApp({
      apiKey: cfg.apiKey,
      authDomain: cfg.authDomain,
      projectId: cfg.projectId,
      storageBucket: cfg.storageBucket,
      messagingSenderId: cfg.messagingSenderId,
      appId: cfg.appId,
    });
    cachedAuth = getAuth(app);
    return cachedAuth;
  })();
  return pendingAuth;
}

function friendlyFirebaseError(err: any): string {
  const code = String(err?.code || '');
  const map: Record<string, string> = {
    'auth/popup-closed-by-user': 'Google sign-in was cancelled.',
    'auth/cancelled-popup-request': 'Google sign-in was cancelled.',
    'auth/popup-blocked': 'Your browser blocked the Google sign-in popup. Allow popups and try again.',
    'auth/unauthorized-domain': 'This domain is not authorised in Firebase Authentication → Settings → Authorized domains.',
    'auth/invalid-phone-number': 'That mobile number was rejected by Firebase. Check the country code and number.',
    'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
    'auth/invalid-verification-code': 'That OTP is incorrect. Please check and try again.',
    'auth/code-expired': 'That OTP has expired. Request a new one.',
    'auth/quota-exceeded': 'Firebase SMS quota exceeded for this project.',
    'auth/captcha-check-failed': 'reCAPTCHA verification failed. Please retry.',
    'auth/operation-not-allowed': 'This sign-in method is disabled in your Firebase console. Enable it under Authentication → Sign-in method.',
    'auth/billing-not-enabled': 'Firebase phone authentication requires the Blaze (pay-as-you-go) plan for real SMS delivery.',
  };
  if (map[code]) return map[code];
  return err?.message || 'Firebase sign-in failed. Please try again.';
}

export async function firebaseGoogleIdToken(cfg: FirebaseWebConfig): Promise<string> {
  const auth = await getAuthInstance(cfg);
  const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const result = await signInWithPopup(auth, provider);
    return await result.user.getIdToken();
  } catch (err) {
    throw new Error(friendlyFirebaseError(err));
  }
}

export async function firebaseSendPhoneOtp(cfg: FirebaseWebConfig, e164: string, containerId: string): Promise<void> {
  const auth = await getAuthInstance(cfg);
  const { RecaptchaVerifier, signInWithPhoneNumber } = await import('firebase/auth');
  try {
    const verifier = new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
    const confirmation = await signInWithPhoneNumber(auth, e164, verifier);
    phoneConfirmations.set(e164, confirmation);
  } catch (err) {
    throw new Error(friendlyFirebaseError(err));
  }
}

export async function firebaseConfirmPhoneOtp(cfg: FirebaseWebConfig, e164: string, code: string): Promise<string> {
  const confirmation = phoneConfirmations.get(e164);
  if (!confirmation) throw new Error('Request an OTP before verifying it.');
  await getAuthInstance(cfg);
  try {
    const result = await confirmation.confirm(code);
    return await result.user.getIdToken();
  } catch (err) {
    throw new Error(friendlyFirebaseError(err));
  }
}

export async function firebaseSignOut(cfg: FirebaseWebConfig | null): Promise<void> {
  if (!cfg?.configured || !cachedAuth) return;
  try {
    const { signOut } = await import('firebase/auth');
    await signOut(cachedAuth);
  } catch {
    /* ignore */
  }
}
