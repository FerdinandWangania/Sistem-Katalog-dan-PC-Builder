// Auth pembeli (customer): login / register / logout.
// Kontrak backend (AuthController): POST /api/login { identifier|email, password },
// POST /api/register { name, email, username?, password, phone? } → { user, token }.

import { api } from './api.js';
import { clearAuth, getAuth, setAuth } from './session.js';

function toAuth(res) {
  const user = res.data?.user;
  const token = res.data?.token;
  if (!user || !token) throw new Error('Respons auth tidak lengkap.');
  const auth = {
    token,
    user_id: user._id || user.id,
    role: user.role,
    name: user.name,
    email: user.email,
  };
  setAuth(auth);
  return { auth, user, otp: res.data?.otp };
}

export function getBuyer() {
  const auth = getAuth();
  return auth && auth.role === 'customer' ? auth : null;
}

export async function loginBuyer(identifier, password) {
  const body = String(identifier || '').includes('@')
    ? { email: identifier.trim(), password }
    : { identifier: identifier.trim(), password };
  return toAuth(await api.post('/login', { body }));
}

export async function registerBuyer({ name, email, username, password, phone }) {
  return toAuth(
    await api.post('/register', {
      body: {
        name: name.trim(),
        email: email.trim(),
        ...(username?.trim() ? { username: username.trim() } : {}),
        password,
        ...(phone?.trim() ? { phone: phone.trim() } : {}),
      },
    }),
  );
}

export async function logoutBuyer() {
  try {
    await api.post('/logout');
  } catch {
    // Token mungkin sudah tidak valid; tetap bersihkan sesi lokal.
  }
  clearAuth();
}

/** POST /api/verify-email { email, otp } — publik, tanpa login. */
export async function verifyEmailOtp(email, otp) {
  return api.post('/verify-email', {
    body: { email: String(email || '').trim(), otp: String(otp || '').trim() },
  });
}

/** POST /api/resend-verification — wajib login (Bearer terkirim otomatis). */
export async function resendVerification() {
  return api.post('/resend-verification', {});
}
