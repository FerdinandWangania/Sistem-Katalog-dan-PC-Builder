// Ulasan produk (FR-016 / FE-39): list publik, tulis oleh user login,
// hapus oleh admin. Satu ulasan per pengguna per produk (ditegakkan backend).

import { api } from './api.js';

export function listReviews(params) {
  return api.get('/reviews', { query: params });
}

export function createReview(payload) {
  return api.post('/reviews', { body: payload });
}

export function deleteReview(id) {
  return api.delete(`/reviews/${id}`);
}
