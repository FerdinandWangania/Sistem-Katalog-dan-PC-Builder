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

/** Stok paket = stok terkecil komponennya. */
export function packageStock(pkg) {
  const stocks = (pkg?.items || [])
    .map((item) => Number(item.product?.stock))
    .filter((stock) => Number.isFinite(stock));

  if (stocks.length === 0) return 0;
  return Math.min(...stocks);
}

export function packageComponentCount(pkg) {
  return (pkg?.items || []).length;
}

export const TAG_LABEL = {
  gaming: 'Gaming',
  workstation: 'Workstation',
};
