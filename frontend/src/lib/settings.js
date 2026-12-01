// Pengaturan toko (PRD §12). Nilai publik dipakai checkout; nilai admin
// hanya bisa diubah superadmin.

import { api } from './api.js';

/** Fallback bila GET /settings tidak tersedia (sama dengan config backend). */
export const DEFAULT_STORE_SETTINGS = {
  shipping_fee: 25000,
  qris_max_amount: 10000000,
  credit_card_service_fee_percent: 2.9,
  store_name: 'BuildWise PC Store',
  store_email: 'halo@buildwise.id',
  store_phone: '021-12345678',
  store_address: 'Jakarta, Indonesia',
};

export async function getPublicSettings() {
  const res = await api.get('/settings');
  return { ...DEFAULT_STORE_SETTINGS, ...(res.data || {}) };
}

export async function getAdminSettings() {
  const res = await api.get('/admin/settings');
  return res.data || {};
}

export async function updateAdminSettings(payload) {
  const res = await api.put('/admin/settings', { body: payload });
  return res.data || {};
}
