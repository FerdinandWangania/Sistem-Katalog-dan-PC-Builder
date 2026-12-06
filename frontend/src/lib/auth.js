// Auth pembeli & admin helpers (FR-011 / FE-09 + FE-44).
// Token JWT disimpan di localStorage lewat session.js; user ringkas ikut disimpan
// agar guard UI tidak perlu memanggil GET /me di setiap render.

import { api } from './api.js';
import { clearAuth, getAuth, getSessionId, setAuth } from './session.js';

export const ADMIN_ROLES = ['admin', 'superadmin', 'keuangan'];
export const PASSWORD_MIN_LENGTH = 8;

function idOf(user) {
  return user?.id || user?._id;
}

/** Bentuk auth yang disimpan di localStorage dari objek user backend. */
export function authFromUser(user, token) {
  return {
    token,
    user_id: idOf(user),
    role: user?.role || 'customer',
    name: user?.name || '',
    email: user?.email || '',
    username: user?.username || '',
    phone: user?.phone || '',
    avatar: user?.avatar || '',
    password_set: user?.password_set !== false,
    must_change_password: !!user?.must_change_password,
    email_verified_at: user?.email_verified_at || null,
  };
}

export function isAdmin(auth = getAuth()) {
  return !!auth && ADMIN_ROLES.includes(auth.role);
}

export function isLoggedIn(auth = getAuth()) {
  return !!auth?.token;
}

/**
 * Username otomatis untuk alur yang tidak menampilkan field username.
 * Backend memakai unique sparse index yang masih bermasalah untuk nilai null.
 */
export function suggestUsername(email) {
  const base = String(email || '')
    .split('@')[0]
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '')
    .replace(/^[._]+|[._]+$/g, '')
    .slice(0, 22) || 'pengguna';
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base}.${suffix}`.slice(0, 30);
}

/** Set auth dari respons login/register/Google. */
function storeAuth(user, token) {
  const auth = authFromUser(user, token);
  setAuth(auth);
  return auth;
}

/** Ambil user terbaru dari server dan sinkronkan localStorage. */
export async function refreshMe() {
  const res = await api.get('/me');
  const current = getAuth();
  if (!current?.token) return res.data;
  const next = authFromUser(res.data, current.token);
  setAuth(next);
  return res.data;
}

export async function login(identifier, password) {
  const res = await api.post('/login', {
    body: { identifier: identifier.trim(), password, session_id: getSessionId() },
  });
  return storeAuth(res.data?.user, res.data?.token);
}

export async function register(payload) {
  const res = await api.post('/register', { body: { ...payload, session_id: getSessionId() } });
  const auth = storeAuth(res.data?.user, res.data?.token);
  return { auth, emailSent: res.data?.email_sent !== false, message: res.message };
}

export async function loginWithGoogle(idToken) {
  const res = await api.post('/login/google', { body: { id_token: idToken, session_id: getSessionId() } });
  return storeAuth(res.data?.user, res.data?.token);
}

export async function logout() {
  try {
    if (getAuth()?.token) await api.post('/logout');
  } catch {
    // Token mungkin sudah kedaluwarsa/dicabut; sesi lokal tetap dibersihkan.
  }
  clearAuth();
}

export async function updateMe(payload) {
  const res = await api.patch('/me', { body: payload });
  const current = getAuth();
  if (current?.token) setAuth(authFromUser(res.data, current.token));
  return res.data;
}

export async function changePassword(payload) {
  const res = await api.put('/me/password', { body: payload });
  const current = getAuth();
  if (current?.token) setAuth(authFromUser(res.data, current.token));
  return res.data;
}

export async function uploadAvatar(file) {
  const form = new FormData();
  form.append('file', file);
  const res = await api.upload('/uploads/avatar', form);
  return res.data?.url;
}

export async function verifyEmail({ email, otp }) {
  const res = await api.post('/verify-email', { body: { email, otp } });
  const current = getAuth();
  if (current?.token && current.email === email) {
    setAuth({ ...current, email_verified_at: new Date().toISOString() });
  }
  return res;
}

export async function resendVerification() {
  return api.post('/resend-verification');
}

export async function forgotPassword(email) {
  const res = await api.post('/forgot-password', { body: { email } });
  return { message: res.message, resetToken: res.data?.reset_token || null };
}

export async function resetPassword({ email, token, password }) {
  return api.post('/reset-password', { body: { email, token, password } });
}
