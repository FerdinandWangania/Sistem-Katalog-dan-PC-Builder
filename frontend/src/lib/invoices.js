// Invoice pembayaran: unduh PDF & kirim ulang ke email pembeli.
import { api } from './api.js';
import { checkoutIdentity } from './orders.js';

/** Unduh invoice PDF pesanan ke perangkat pengguna. */
export async function downloadInvoice(orderId, orderNumber = null) {
  const fallbackName = `Invoice-${orderNumber || orderId}.pdf`;
  const { blob, filename } = await api.download(`/orders/${orderId}/invoice`, {
    query: checkoutIdentity(),
    fallbackName,
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);

  return { filename };
}

/** Minta backend mengirim ulang invoice ke email pembeli. */
export function sendInvoiceEmail(orderId) {
  return api.post(`/orders/${orderId}/invoice/send`, { query: checkoutIdentity() });
}
