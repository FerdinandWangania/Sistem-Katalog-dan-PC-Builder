import { api } from './api.js';
import { checkoutIdentity } from './orders.js';

/** Mode pembayaran yang aktif menurut backend. */
export async function getPaymentConfig() {
  const res = await api.get('/payments/config');
  return res.data;
}

/** Minta Snap token untuk pesanan milik user/guest saat ini. */
export async function requestSnapToken(orderId) {
  return api.post(`/payments/${orderId}/snap-token`, { query: checkoutIdentity() });
}

/** Tanya status terbaru ke Midtrans lewat backend (tanpa webhook). */
export async function syncPayment(orderId) {
  return api.post(`/payments/${orderId}/sync`, { query: checkoutIdentity() });
}

let snapLoader = null;

/** Muat snap.js sekali per halaman, dengan client key dari backend. */
export function loadSnap(scriptUrl, clientKey) {
  if (window.snap) return Promise.resolve(window.snap);
  if (snapLoader) return snapLoader;

  snapLoader = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = scriptUrl;
    script.setAttribute('data-client-key', clientKey);
    script.onload = () => {
      if (window.snap) resolve(window.snap);
      else reject(new Error('Snap tidak tersedia setelah dimuat.'));
    };
    script.onerror = () => {
      snapLoader = null;
      reject(new Error('Gagal memuat halaman pembayaran Midtrans.'));
    };
    document.body.appendChild(script);
  });

  return snapLoader;
}
