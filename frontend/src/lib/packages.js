import { api, ownerParams } from './api.js';

export function listPackages() {
  return api.get('/packages');
}

export function getPackage(id) {
  return api.get(`/packages/${id}`);
}

export function addPackageToCart(id) {
  return api.post(`/packages/${id}/add-to-cart`, { query: ownerParams() });
}

/** Stok paket = stok terkecil dibagi qty komponennya. */
export function packageStock(pkg) {
  const values = (pkg?.items || [])
    .map((item) => {
      const stock = Number(item.product?.stock);
      const qty = Math.max(1, Number(item.qty) || 1);
      return Number.isFinite(stock) ? Math.floor(stock / qty) : null;
    })
    .filter((value) => value !== null);

  if (values.length === 0) return 0;
  return Math.min(...values);
}

export function packageComponentCount(pkg) {
  return (pkg?.items || []).length;
}

export const TAG_LABEL = {
  gaming: 'Gaming',
  workstation: 'Workstation',
};
