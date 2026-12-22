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
    username: user.username || '',
    phone: user.phone || '',
    avatar: user.avatar || '',
    password_set: user.password_set !== false,
    must_change_password: !!user.must_change_password,
    email_verified_at: user.email_verified_at || null,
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

/** Mongo mengekspos `id`; fallback `_id` untuk respons lama/mock. */
export function entityId(entity) {
  return entity?.id || entity?._id || null;
}

export function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Makassar' });
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Makassar' });
}

// ---------- Laporan keuangan (FR-023 / FE-18) ----------

export function getProfitLoss(params) {
  return api.get('/admin/finance/profit-loss', { query: params });
}

export function getTaxReport(params) {
  return api.get('/admin/finance/tax', { query: params });
}

export function getMarginReport(params) {
  return api.get('/admin/finance/margin', { query: params });
}

export function getCashFlowReport(params) {
  return api.get('/admin/finance/cash-flow', { query: params });
}

export function getReconciliationReport(params) {
  return api.get('/admin/finance/reconciliation', { query: params });
}

export function getComparisonReport(params) {
  return api.get('/admin/finance/comparison', { query: params });
}

export function listFinanceAuditLogs(params) {
  return api.get('/admin/finance/audit-logs', { query: params });
}

export function listPeriodClosings() {
  return api.get('/admin/finance/closings');
}

export function closePeriod(payload) {
  return api.post('/admin/finance/closings', { body: payload });
}

export function reopenPeriod(id) {
  return api.delete(`/admin/finance/closings/${id}`);
}

const FINANCE_REPORT_PATHS = {
  'profit-loss': '/admin/finance/profit-loss',
  tax: '/admin/finance/tax',
  margin: '/admin/finance/margin',
  'cash-flow': '/admin/finance/cash-flow',
  reconciliation: '/admin/finance/reconciliation',
};

export function downloadFinanceReport(kind, params, format = 'csv') {
  const path = FINANCE_REPORT_PATHS[kind] || FINANCE_REPORT_PATHS['profit-loss'];
  return api.download(path, { query: { ...params, format } });
}

export function listOperatingExpenses(params) {
  return api.get('/admin/finance/expenses', { query: params });
}

export function createOperatingExpense(payload) {
  return api.post('/admin/finance/expenses', { body: payload });
}

export function updateOperatingExpense(id, payload) {
  return api.put(`/admin/finance/expenses/${id}`, { body: payload });
}

export function deleteOperatingExpense(id) {
  return api.delete(`/admin/finance/expenses/${id}`);
}

export function listPurchases(params) {
  return api.get('/admin/finance/purchases', { query: params });
}

export function createPurchase(payload) {
  return api.post('/admin/finance/purchases', { body: payload });
}

// ---------- Promosi (FR-015 / FE-17) ----------

export function listPromotions(params) {
  return api.get('/admin/promotions', { query: params });
}

export function createPromotion(payload) {
  return api.post('/promotions', { body: payload });
}

export function updatePromotion(id, payload) {
  return api.put(`/promotions/${id}`, { body: payload });
}

export function deletePromotion(id) {
  return api.delete(`/promotions/${id}`);
}

// ---------- Kode promo (FR-021 / FE-43) ----------

export function listPromoCodes(params) {
  return api.get('/admin/promo-codes', { query: params });
}

export function createPromoCode(payload) {
  return api.post('/promo-codes', { body: payload });
}

export function updatePromoCode(id, payload) {
  return api.put(`/promo-codes/${id}`, { body: payload });
}

export function deletePromoCode(id) {
  return api.delete(`/promo-codes/${id}`);
}

// ---------- Manajemen akun (FR-022 / FE-19) ----------

export function listUsers(params) {
  return api.get('/users', { query: params });
}

export function createUser(payload) {
  return api.post('/admin/users', { body: payload });
}

export function updateUser(id, payload) {
  return api.put(`/admin/users/${id}`, { body: payload });
}

export function deleteUser(id) {
  return api.delete(`/admin/users/${id}`);
}

// ---------- Kategori & brand (FR-018 / FE-41) ----------

export function listAdminCategories(params) {
  return api.get('/admin/categories', { query: params });
}

export function createCategory(payload) {
  return api.post('/categories', { body: payload });
}

export function updateCategory(id, payload) {
  return api.put(`/categories/${id}`, { body: payload });
}

export function deleteCategory(id) {
  return api.delete(`/categories/${id}`);
}

export function listAdminBrands(params) {
  return api.get('/admin/brands', { query: params });
}

export function createBrand(payload) {
  return api.post('/brands', { body: payload });
}

export function updateBrand(id, payload) {
  return api.put(`/brands/${id}`, { body: payload });
}

export function deleteBrand(id) {
  return api.delete(`/brands/${id}`);
}

// ---------- Log pembayaran & produk terlaris (FR-019 / FE-42) ----------

export function listPaymentLogs(params) {
  return api.get('/admin/payment-logs', { query: params });
}

export function getPaymentLog(id) {
  return api.get(`/admin/payment-logs/${id}`);
}

export function listTopProducts(params) {
  return api.get('/admin/top-products', { query: params });
}

// ---------- Dashboard admin (FR-012 / FE-11) ----------

export function getAdminStats() {
  return api.get('/admin/stats');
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
