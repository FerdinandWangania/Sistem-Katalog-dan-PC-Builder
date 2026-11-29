// Admin auth + product API helpers (FR-013 / issue FE-12).
// Login admin memakai POST /login + gate role; BE-48 akan menggantinya
// dengan POST /admin/login tanpa mengubah pemanggil di bawah.

import { api } from './api.js';
import { clearAuth, getAuth, setAuth } from './session.js';

export const ADMIN_ROLES = ['admin', 'superadmin', 'keuangan'];
export const EDITOR_ROLES = ['admin', 'superadmin'];

export function getAdmin() {
  const auth = getAuth();
  return auth && ADMIN_ROLES.includes(auth.role) ? auth : null;
}

export function canEdit() {
  const auth = getAuth();
  return !!auth && EDITOR_ROLES.includes(auth.role);
}

export async function loginAdmin(email, password) {
  const res = await api.post('/login', { body: { email, password } });
  const user = res.data?.user;
  const token = res.data?.token;

  if (!user || !token) throw new Error('Respons login tidak lengkap.');

  if (!ADMIN_ROLES.includes(user.role)) {
    const err = new Error('Akun ini bukan admin, superadmin, atau keuangan.');
    err.status = 403;
    throw err;
  }

  const auth = {
    token,
    user_id: user._id || user.id,
    role: user.role,
    name: user.name,
    email: user.email,
  };
  setAuth(auth);
  return auth;
}

export async function logoutAdmin() {
  try {
    await api.post('/logout');
  } catch {
    // Token mungkin sudah tidak valid; tetap bersihkan sesi lokal.
  }
  clearAuth();
}

export function listProducts(params) {
  return api.get('/products', { query: params });
}

export function createProduct(payload) {
  return api.post('/products', { body: payload });
}

export function updateProduct(id, payload) {
  return api.put(`/products/${id}`, { body: payload });
}

export function deleteProduct(id) {
  return api.delete(`/products/${id}`);
}

export function listCategories() {
  return api.get('/categories');
}

export function listBrands(q) {
  return api.get('/brands', { query: q ? { q } : undefined });
}

export function listPackages() {
  return api.get('/packages', { query: { include_inactive: 1 } });
}

export function createPackage(payload) {
  return api.post('/packages', { body: payload });
}

export function updatePackage(id, payload) {
  return api.put(`/packages/${id}`, { body: payload });
}

export function deletePackage(id) {
  return api.delete(`/packages/${id}`);
}

/** Unggah satu foto produk (jpg/png/webp, maks 5 MB). Mengembalikan URL publik. */
export async function uploadProductImage(file) {
  const form = new FormData();
  form.append('file', file);
  const res = await api.upload('/uploads', form);
  return res.data?.url;
}

export function formatIDR(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

export function listOrders(params) {
  return api.get('/orders', { query: params });
}

export function getOrder(id) {
  return api.get(`/orders/${id}`);
}

export function updateOrderStatus(id, status) {
  return api.patch(`/orders/${id}/status`, { body: { status } });
}

export function listCustomers() {
  return api.get('/users', { query: { role: 'customer' } });
}

export function getUser(id) {
  return api.get(`/users/${id}`);
}
