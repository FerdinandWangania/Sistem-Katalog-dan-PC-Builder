# Sistem Katalog dan PC Builder — BuildWise PC Store

Monorepo e-commerce PC: katalog 3.802 produk real (dataset BLESSING), PC Builder
dengan cek kompatibilitas, checkout + Midtrans Snap, dashboard admin/keuangan,
laporan keuangan + export CSV.

| Folder | Isi | Detail |
|---|---|---|
| `backend/` | Laravel 12 API + MongoDB (`pc_store`) | `backend/SETUP.md` |
| `frontend/` | React 19 + Vite + Tailwind v4, konsumsi API backend | `frontend/README.md` |

Status implementasi: `PRD_CHECKLIST.md` (backend P1/P2/P3 selesai, frontend menyusul).

## Prasyarat

- PHP `^8.3` + ekstensi `mongodb` (`php -m | grep -i mongo`)
- Composer
- MongoDB jalan di `mongodb://127.0.0.1:27017` (database `pc_store`)
- Node `>= 20` + npm (`node -v` — Node 18 **gagal** build Tailwind v4, lihat Troubleshooting)
- Port bebas: `8000` (backend), `5173` (frontend)

## Setup backend (AI: jalankan berurutan)

```sh
cd backend
composer install
cp .env.example .env        # lewati bila .env sudah ada; pastikan JWT_*, PPN_RATE, MIDTRANS_*, ORDER_* terisi
php artisan key:generate    # lewati bila APP_KEY sudah ada
php artisan db:setup-mongo --fresh   # migrate + seed katalog real (butuh MongoDB aktif)
php artisan storage:link             # agar /storage/uploads & /banners bisa diakses publik
php artisan serve --port=8000        # API di http://127.0.0.1:8000/api
```

## Setup frontend (terminal kedua)

```sh
cd frontend
cp .env.example .env   # VITE_API_BASE_URL=/api (di-proxy ke http://localhost:8000, lihat vite.config.js)
npm install
npm run dev            # http://localhost:5173
npm run build          # wajib lolos sebelum dianggap selesai
```

## Akun seed (password bawaan)

| Role | Email | Password |
|---|---|---|
| superadmin | superadmin@pcstore.id | super123! |
| admin | admin@pcstore.id | admin123! |
| keuangan | keuangan@pcstore.id | keuangan123! |
| customer | budi@mail.com | password123 |
| customer | siti@mail.com | password123 |

Login admin: `POST /api/admin/login`. Login customer: `POST /api/login`.

## Verifikasi

```sh
cd backend
php artisan route:list --path=api
php artisan test            # butuh MongoDB aktif: ekspektasi 121 passed
vendor/bin/pint --dirty     # gaya kode harus bersih
```

```sh
cd frontend
npm run build               # wajib lolos (butuh Node >= 20)
```

Skenario manual minimal (sudah lolos dengan data seeder):

1. `POST /api/builder/validate` socket `"LGA 1700"` vs `"LGA1700"` → kompatibel.
2. PSU 750W untuk total 660W → `errors` RULE-03; `ignore_psu_warning=true` → lolos.
3. Tambah rakitan ke cart, ubah socket CPU, checkout → `422` + `build_id`.
4. Login `keuangan`: bisa `GET /api/admin/finance/profit-loss`, `POST /api/products` → `403`.
5. Katalog menampilkan foto per kategori (`/products/*.svg`); promo aktif tampil di hero;
   paket prebuilt, kode promo aktif, dan dashboard admin terisi.

## Foto produk & data admin

- Foto katalog: placeholder per kategori di `frontend/public/products/*.svg`
  (disalin ke `backend/public/products/` agar bisa disajikan backend juga).
  `ProductSeeder` menempel `image` otomatis per kategori saat seed.
- Foto asli: upload via `POST /api/uploads` (admin, maks 5 MB) lalu
  `PUT /api/products/{id}` dengan `image`/`images[]`; atau via halaman admin
  Produk (ImageDropzone).
- Banner promo lokal: `frontend/public/banners/*.svg` (jangan pakai URL luar
  agar tidak pecah saat offline).
- Data admin terisi dari seed: 2 promo aktif, 2 kode promo aktif
  (`HARBOLNAS10`, `GAMING15`), 2 paket prebuilt dinamis dari katalog real,
  234 brand, 45 kategori, akun semua role. Jangan nonaktifkan semuanya —
  dashboard/admin terlihat kosong tanpanya.

## Troubleshooting

| Gejala | Penyebab & solusi |
|---|---|
| `php artisan test` banyak gagal (`No servers yet eligible`, topology Single) | MongoDB tidak jalan. Nyalakan `mongod` dulu, lalu ulangi. |
| `npm run build` gagal `Cannot find native binding` / engine warning | Node < 20. Install Node 20+ (Tailwind v4 butuh), hapus `node_modules`, `npm install` ulang. Jangan commit perubahan `package-lock.json` akibat versi npm lama. |
| Gambar `/storage/*` 404 | Belum `php artisan storage:link`. |
| Frontend 404 ke API | Backend belum jalan di `:8000`, atau `VITE_API_BASE_URL` salah. Dev default `/api` memakai proxy `vite.config.js`. |
| `APP_DEBUG=true` membocorkan token verifikasi/reset di respons | Set `false` di production + sambungkan SMTP asli. |
| Midtrans 500 / snap-token gagal | Isi `MIDTRANS_SERVER_KEY` + `MIDTRANS_CLIENT_KEY` sandbox di `.env`. Tanpa itu hanya simulasi lokal. |
| `GET /api/...` 401/403/422/429 | Auth: `Authorization: Bearer <token>` + `user_id` milik sendiri; guest kirim `session_id` (UUID). Lihat `frontend/src/lib/session.js`. |

## Alur kerja AI agent di repo ini

1. Baca file ini + `backend/SETUP.md` + `frontend/README.md` + `frontend/AGENTS.md`
   (design tokens, ikon lucide-only, batasan `frontend/` saja) + `PRD_CHECKLIST.md`.
2. Jangan ubah `backend/` + `.github/` saat mengerjakan `frontend/` (dan sebaliknya
   kecuali diminta eksplisit).
3. Pakai endpoint real dari `backend/routes/api.php` saja — jangan ngarang endpoint.
4. Setiap selesai: backend `php artisan test` + `vendor/bin/pint --dirty`;
   frontend `npm run build` harus lolos.
