# Setup Backend — PC Store API (Laravel + MongoDB)

## Syarat
- PHP ^8.3 + extensi `mongodb`
- Composer
- MongoDB jalan di `mongodb://127.0.0.1:27017` (database `pc_store`)

## Langkah
```sh
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan db:setup-mongo --fresh   # migrate + seed katalog real BLESSING
php artisan storage:link             # agar /storage/uploads bisa diakses publik
php artisan serve --port=8000        # API di http://127.0.0.1:8000/api
```

## Upload gambar
- `POST /api/uploads` (admin/superadmin) untuk produk & banner, maks 5 MB.
- `POST /api/uploads/avatar` (semua user login) untuk foto profil, maks 2 MB.
- File disimpan di `storage/app/public/uploads`; jalankan `php artisan storage:link` sekali.

## Akun seed
| Role       | Email                 | Password      |
|------------|-----------------------|---------------|
| superadmin | superadmin@pcstore.id | super123!     |
| admin      | admin@pcstore.id      | admin123!     |
| keuangan   | keuangan@pcstore.id   | keuangan123!  |
| customer   | budi@mail.com         | password123   |
| customer   | siti@mail.com         | password123   |

## Env penting (lihat `.env.example`)
- `MONGODB_URI`, `MONGODB_DATABASE`
- `JWT_SECRET`, `JWT_TTL` — secret HS256 dan masa berlaku token (default 30 hari/43200 menit; fallback `APP_KEY`)
- `GOOGLE_CLIENT_ID` — wajib diisi untuk `POST /api/login/google` (OAuth Web dari Google Cloud Console)
- `PPN_RATE` — tarif PPN inklusif untuk laporan keuangan (default `11`)

## Endpoint P1
- Builder: `POST /api/builder/validate`, `POST /api/builder/add-to-cart`, `PUT /api/builder/builds/{build_id}`
- Manajemen Akun (superadmin): `POST|PUT|DELETE /api/admin/users[/{id}]`, `PATCH /api/users/{id}/role`
- Keuangan (keuangan/superadmin): `GET /api/admin/finance/profit-loss|tax|margin` (+ `&format=csv`)

## Alur API utama
- Auth: `POST /api/register|login|admin/login|logout|forgot-password|reset-password|verify-email|resend-verification`, `GET/PATCH /api/me`, `PUT /api/me/password`
- Katalog publik: `GET /api/products|packages|promotions`
- Admin (Bearer + role admin): tulis produk, `GET /api/users`, `PATCH /api/users/{id}/role`, `PATCH /api/orders/{id}/status`
- Cart & checkout: pakai `user_id` (wajib token milik sendiri) atau `session_id` (guest)
- Builder: `POST /api/builder/validate`, `POST /api/builder/add-to-cart`
- Order user: `GET /api/orders`, `POST /api/orders/{id}/cancel` (pending saja)

## Catatan
- Auth pakai token Bearer (30 hari, rotate tiap login). Header: `Authorization: Bearer <token>`.
- `APP_DEBUG=true` membocorkan token verifikasi/reset di response — matikan di produksi + sambungkan email beneran.
- Pembayaran: Midtrans Snap (`POST /api/payments/{order}/snap-token`, callback SHA512,
  `GET /api/payments/{order}/instructions`, `GET /api/payments/{order}/status`); isi `MIDTRANS_SERVER_KEY` +
  `MIDTRANS_CLIENT_KEY` sandbox di `.env`. Tidak ada jalur simulasi — order hanya lunas via Midtrans.
