// Server-side verification of Firebase ID tokens via Google Identity Toolkit.
export async function verifyFirebaseIdToken(idToken) {
  const key = process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY;
  if (!key) {
    const err = new Error('FIREBASE_NOT_CONFIGURED');
    err.status = 503;
    throw err;
  }
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ idToken }),
  });
  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (!res.ok || !Array.isArray(data.users) || data.users.length === 0) {
    const err = new Error('INVALID_FIREBASE_TOKEN');
    err.status = 401;
    throw err;
  }
  const u = data.users[0];
  return {
    uid: u.localId,
    email: u.email || null,
    name: u.displayName || null,
    phone: u.phoneNumber || null,
    photoUrl: u.photoUrl || null,
    providers: (u.providerUserInfo || []).map((p) => p.providerId),
  };
}
