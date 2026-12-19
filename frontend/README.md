# Frontend — BuildWise PC Store

React 19 + Vite + Tailwind v4 + React Router. Konsumsi API Laravel di `backend/`.
Jangan ngarang endpoint — acuan satu-satunya `backend/routes/api.php`.

## Menjalankan

```sh
npm install
cp .env.example .env   # VITE_API_BASE_URL=/api (default), VITE_USE_MOCK=false
npm run dev            # http://localhost:5173 (butuh backend di http://localhost:8000)
npm run build          # wajib lolos; butuh Node >= 20
```

Backend diharapkan jalan di `http://localhost:8000`; request `/api/*` di-proxy
otomatis (lihat `vite.config.js`). Tanpa proxy, isi `VITE_API_BASE_URL` dengan
URL backend penuh (mis. `http://localhost:8000/api`).

## Konfigurasi (`.env`)

| Var | Default | Keterangan |
|---|---|---|
| `VITE_API_BASE_URL` | `/api` | Base URL API (`VITE_API_URL` juga didukung sebagai fallback) |
| `VITE_GOOGLE_CLIENT_ID` | — | Wajib untuk login Google |
| `VITE_USE_MOCK` | `false` | `true` = data mock lokal bila backend tidak terjangkau |

## Auth

- Guest: `session_id` (UUID localStorage, lihat `src/lib/session.js`).
- Login: `user_id` + header `Authorization: Bearer <token>`.
- Tangani `401/403/422/429` terstruktur (`ApiError.status/.fields`, lihat `src/lib/api.js`).

## Aset gambar

- Foto produk per kategori: `public/products/<kategori>.svg` (+ `default.svg`).
  Backend menempel path ini saat seeding (`ProductSeeder::IMAGE_BY_CATEGORY`);
  kopi yang sama ada di `backend/public/products/` agar bisa disajikan backend.
- Banner promo: `public/banners/*.svg` (jangan pakai URL eksternal).
- Foto asli di-upload admin lewat `POST /api/uploads` (maks 5 MB) → field
  `image`/`images[]` produk (`src/components/admin/ImageDropzone.jsx`).
- Bila `product.image` kosong, `ProductCard` menampilkan fallback label kategori —
  jangan biarkan katalog kosong tanpa fallback ini.

## Aturan wajib (ringkas; lengkap di `AGENTS.md`)

- Styling hanya via utility Tailwind + token `src/styles/tokens.css`
  (bg `#ECE9F3`, accent `#C6F135`); tidak ada hex hardcode / file CSS baru.
- Ikon hanya `lucide-react`; tidak ada SVG mentah / library lain.
- Hanya ubah `frontend/`; jangan sentuh `backend/` dan `.github/`.
