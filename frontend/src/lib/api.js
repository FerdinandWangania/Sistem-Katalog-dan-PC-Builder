// Minimal API client for the Laravel backend (see backend/routes/api.php).
// Base URL via env, guest identity via session_id, login via user_id + Bearer.

import { getAuth, getSessionId } from './session.js';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || '/api';

export class ApiError extends Error {
  constructor(status, payload) {
    super(payload?.message || `Request failed (${status})`);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
    // Structured per-field errors for 422 responses
    this.fields = payload?.errors || null;
  }
}

/** Owner identity: { user_id } when logged in, { session_id } for guests. */
export function ownerParams() {
  const auth = getAuth();
  if (auth?.user_id) return { user_id: auth.user_id };
  return { session_id: getSessionId() };
}

function authHeaders() {
  const auth = getAuth();
  return auth?.token ? { Authorization: `Bearer ${auth.token}` } : {};
}

function buildUrl(path, query) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query || {})) {
    if (v !== undefined && v !== null && v !== '') qs.append(k, String(v));
  }
  const suffix = qs.toString();
  return `${BASE_URL}${path}${suffix ? `?${suffix}` : ''}`;
}

async function parseBody(res) {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

function redirectToVerification() {
  if (typeof window === 'undefined') return;
  if (window.location.pathname.startsWith('/verifikasi-email')) return;
  const email = getAuth()?.email;
  window.location.assign(`/verifikasi-email${email ? `?email=${encodeURIComponent(email)}` : ''}`);
}

export async function request(method, path, { query, body } = {}) {
  const res = await fetch(buildUrl(path, query), {
    method,
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const payload = await parseBody(res);
  if (!res.ok) {
    if (res.status === 403 && payload?.email_verified === false) redirectToVerification();
    throw new ApiError(res.status, payload);
  }
  return payload;
}

/**
 * Unduh respons biner (mis. CSV laporan keuangan) beserta nama file dari
 * header Content-Disposition. Token tetap dikirim via Bearer.
 */
export async function download(path, { query, fallbackName = 'unduhan.csv' } = {}) {
  const res = await fetch(buildUrl(path, query), { headers: authHeaders() });
  if (!res.ok) throw new ApiError(res.status, await parseBody(res));

  const disposition = res.headers.get('Content-Disposition') || '';
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  const filename = match ? decodeURIComponent(match[1]) : fallbackName;

  return { blob: await res.blob(), filename };
}

/** Multipart upload (biarkan browser menetapkan boundary Content-Type). */
export async function upload(path, formData) {
  const res = await fetch(buildUrl(path), {
    method: 'POST',
    headers: authHeaders(),
    body: formData,
  });
  const payload = await parseBody(res);
  if (!res.ok) {
    if (res.status === 403 && payload?.email_verified === false) redirectToVerification();
    throw new ApiError(res.status, payload);
  }
  return payload;
}

export const api = {
  get: (path, opts) => request('GET', path, opts),
  post: (path, opts) => request('POST', path, opts),
  put: (path, opts) => request('PUT', path, opts),
  patch: (path, opts) => request('PATCH', path, opts),
  delete: (path, opts) => request('DELETE', path, opts),
  upload,
  download,
  /** GET /api — backend health/info, no auth needed. */
  health: () => request('GET', ''),
};
