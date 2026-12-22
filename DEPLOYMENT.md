# Panduan Deploy BuildWise (Vercel + Railway/Render + MongoDB Atlas)

Arsitektur yang dipakai:

```text
Frontend React/Vite  -> Vercel (static + SPA rewrite)
Backend Laravel 13   -> Railway atau Render (Dockerfile di backend/Dockerfile)
Database MongoDB     -> MongoDB Atlas (cloud)
```

Kenapa tidak semua di Vercel: Vercel tidak menjalankan Laravel/PHP secara native, filesystem-nya ephemeral, dan MongoDB lokal tidak bisa dijangkau dari cloud. Backend perlu host yang mendukung container/PHP.

File konfigurasi yang sudah disiapkan:

- `frontend/vercel.json` - rewrite SPA ke `/index.html` agar refresh `/katalog`, `/admin/...`, dll tidak 404.
- `frontend/.env.production.example` - contoh env Vercel.
- `backend/Dockerfile` + `backend/docker-entrypoint.sh` - image PHP 8.4 + Apache + ekstensi `mongodb`, siap untuk Railway/Render/VPS.
- `backend/.dockerignore` - mengecualikan `vendor`, `.env`, foto produk duplikat (`public/products`, `public/banners`, `public/packages`) agar image ringan.
- `backend/railway.json` - konfigurasi Railway (Dockerfile + healthcheck `/api`).
- `render.yaml` - Blueprint Render untuk web service backend.
- `backend/.env.production.example` - daftar environment variable produksi.

## Status deployment aktif

| Bagian | Lokasi / konfigurasi |
| --- | --- |
| Frontend | <https://buildwise-beige.vercel.app> — Vercel project `buildwise`, Root Directory `frontend`, Production Branch `main`, GitHub terhubung (auto-deploy saat push ke `main`) |
| Backend | <https://backend-production-be346a41.up.railway.app> — Railway project `buildwise`, service `backend`, source GitHub `main`, Root Directory `backend`, auto-deploy aktif |
| Volume upload | `backend-volume` di Railway, mount `/var/www/html/storage`, `FILESYSTEM_DISK=public` |
| Database | Service `MongoDB` di project Railway yang sama (`/data/db`), parameter `indexBuildMinAvailableDiskSpaceMB=10` untuk plan trial 500 MB |
| Email OTP | Mailer `gmail_api` (Gmail API OAuth2 via HTTPS 443) karena Railway memblokir port SMTP keluar; refresh token OAuth app masih berstatus Testing (berlaku 7 hari) |
| Pembayaran | Midtrans sandbox aktif (`MIDTRANS_IS_PRODUCTION=false`) |

Catatan: image `php:8.4-apache` di Railway dapat memuat MPM ganda saat runtime; `backend/docker-entrypoint.sh` sudah menonaktifkan `mpm_event`/`mpm_worker` dan mengaktifkan `mpm_prefork` sebelum Apache start. Push/merge ke branch `main` otomatis men-deploy frontend (Vercel) dan backend (Railway).

---

## 1. Siapkan MongoDB Atlas

1. Buat akun/cluster di https://www.mongodb.com/cloud/atlas (M0 Free cukup).
2. Buat database user (mis. `buildwise`) dengan password kuat.
3. Network Access: izinkan akses dari host backend. Untuk demo bisa `0.0.0.0/0`; untuk produksi batasi sesuai IP egress platform.
4. Salin connection string, contoh:
   `mongodb+srv://buildwise:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`
5. Database yang dipakai: `MONGODB_DATABASE=pc_store`.

Data awal bisa di-seed ulang dari kode (lihat langkah 2.5). Jika ingin data demo yang sama persis dengan lokal (12 order, dll), ekspor/impor koleksi lewat MongoDB Compass atau `mongodump`/`mongorestore`.

---

## 2. Deploy Backend (pilih Railway atau Render)

### Opsi A - Railway (disarankan untuk demo)

1. Push repo ke GitHub, lalu di Railway: **New Project -> Deploy from GitHub repo**.
2. Buka Settings service:
   - **Root Directory**: `backend`
   - Build memakai `backend/Dockerfile` dan `backend/railway.json` (healthcheck `/api`).
3. Isi **Variables** (lihat `backend/.env.production.example`):
   - `APP_NAME=BuildWise`, `APP_ENV=production`, `APP_DEBUG=false`
   - `APP_KEY` - generate lokal: `php artisan key:generate --show` (format `base64:...`)
   - `JWT_SECRET` - string acak minimal 32 karakter
   - `APP_URL` - domain Railway yang didapat setelah **Generate Domain**, contoh `https://buildwise-api.up.railway.app`
   - `FRONTEND_URL` - domain Vercel (isi setelah langkah 3)
   - `DB_CONNECTION=mongodb`, `MONGODB_URI=<connection string Atlas>`, `MONGODB_DATABASE=pc_store`
   - `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`, `MIDTRANS_IS_PRODUCTION=false`, `MIDTRANS_FINISH_URL=https://<domain-vercel>/`
   - `MAIL_MAILER=log` (atau SMTP jika ingin OTP/reset email tampil)
   - `FILESYSTEM_DISK=public`
4. (Opsional, agar upload admin/avatar tidak hilang saat redeploy) tambahkan **Volume** dan mount ke `/var/www/html/storage`.
5. Generate domain di Settings -> Networking (target port mengikuti `PORT` yang diberikan Railway; container default 8080).
6. Cek `https://<domain-backend>/api` harus mengembalikan JSON status success.

### Opsi B - Render (Blueprint)

1. Render Dashboard -> **New -> Blueprint** -> pilih repo GitHub. Render membaca `render.yaml`.
2. Isi env yang `sync: false`: `APP_KEY`, `JWT_SECRET`, `MONGODB_URI`, `APP_URL`, `FRONTEND_URL`, `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`, `MIDTRANS_FINISH_URL`, `MAIL_FROM_ADDRESS` (opsional `GOOGLE_CLIENT_ID`).
3. Catatan paket free Render: service tidur setelah idle dan bangun lambat (cold start) saat pertama diakses.
4. Untuk upload persisten di Render: tambahkan Disk ke service dengan mount path `/var/www/html/storage` (paket berbayar), atau terima bahwa file upload lokal hilang saat redeploy.
5. Bisa juga membuat **Cron Job** terpisah (Docker, Docker Context `backend`, Dockerfile `backend/Dockerfile`, jadwal `* * * * *`, command `php artisan schedule:run`) dengan env yang sama, untuk menjalankan `orders:expire`.

### 2.5 Inisialisasi database (sekali saja, setelah deploy pertama)

Buka shell service (Railway: service -> Shell/Exec; Render: Shell) lalu jalankan:

```sh
php artisan db:setup-mongo --fresh
php artisan db:seed --class=ProductPhotoSeeder
php artisan db:seed --class=DemoPackageSeeder
php artisan db:seed --class=DemoPromotionSeeder
php artisan db:seed --class=PromoBannerSeeder
php artisan db:seed --class=DemoPromoCodeSeeder
php artisan db:seed --class=DemoPurchaseSeeder
php artisan db:seed --class=DemoOperatingExpenseSeeder
```

Peringatan:

- `db:setup-mongo --fresh` dan `ProductSeeder` melakukan drop/truncate produk. Jalankan hanya untuk database baru/kosong, jangan di database yang sudah berisi order.
- Database seed tidak membuat order/payment demo. Untuk data order seperti lokal, impor koleksi dari MongoDB lokal atau buat transaksi lewat Midtrans sandbox.
- `ProductPhotoSeeder` hanya mengubah path foto produk ke `/products/photos/{sku}.webp`; file fotonya dilayani oleh frontend (Vercel) dari `frontend/public/products/photos`.

### 2.6 Scheduler `orders:expire`

Laravel menjadwalkan `orders:expire` tiap menit (`backend/routes/console.php`). Di cloud, jalankan cron terpisah:

- Railway: buat service kedua dari repo yang sama, lalu set Custom Start Command `php artisan schedule:work` dan env yang sama.
- Render: Cron Job seperti langkah Opsi B nomor 5.
- VPS: tambahkan ke crontab `* * * * * cd /path/backend && php artisan schedule:run >> /dev/null 2>&1`.

---

## 3. Deploy Frontend ke Vercel

1. Vercel Dashboard -> **Add New -> Project** -> pilih repo GitHub.
2. Atur:
   - **Root Directory**: `frontend`
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Tambah **Environment Variables** (Production):
   - `VITE_API_BASE_URL=https://<domain-backend>/api`
   - `VITE_USE_MOCK=false`
   - `VITE_GOOGLE_CLIENT_ID=` (opsional)
4. Deploy. Setelah selesai, salin domain Vercel (mis. `https://buildwise.vercel.app`).
5. Kembali ke backend: set `FRONTEND_URL=https://<domain-vercel>` dan `MIDTRANS_FINISH_URL=https://<domain-vercel>/`, lalu restart/redeploy backend.
6. Jika mengubah env frontend, **redeploy** karena Vite menanam nilainya saat build.

`frontend/vercel.json` sudah menangani rewrite SPA, sehingga refresh di `/katalog`, `/produk/:id`, `/admin/keuangan` tidak 404 dan aset di `/assets`, `/products`, `/banners`, `/packages` tetap dilayani langsung.

---

## 4. Konfigurasi layanan pihak ketiga

- **Midtrans (sandbox)**: isi `MIDTRANS_SERVER_KEY` & `MIDTRANS_CLIENT_KEY` sandbox. Di dashboard Midtrans, set Payment Notification URL ke `https://<domain-backend>/api/payments/callback`. `PAYMENT_STATUS_SYNC_ENABLED=true` tetap menjadi jaring pengaman.
- **Google Login** (opsional): di Google Cloud Console -> OAuth Client (Web), tambahkan `https://<domain-vercel>` ke Authorized JavaScript origins. Isi `VITE_GOOGLE_CLIENT_ID` (frontend) dan `GOOGLE_CLIENT_ID` (backend) dengan nilai yang sama.
- **Email OTP/reset password**: default `MAIL_MAILER=log` hanya menulis ke log container. Untuk produksi gunakan SMTP (lihat contoh di `backend/.env.production.example`). Jika host memblokir port SMTP keluar 25/465/587 (mis. Railway), pakai mailer `gmail_api` (Gmail API OAuth2 lewat HTTPS 443; isi `GMAIL_OAUTH_CLIENT_ID`, `GMAIL_OAUTH_CLIENT_SECRET`, `GMAIL_OAUTH_REFRESH_TOKEN`, scope `gmail.send`) atau relay SMTP yang mendukung port 443 (mis. SMTP2GO: `mail.smtp2go.com:443`, `MAIL_SCHEME=smtps`).
- **CORS**: `backend/config/cors.php` sudah `allowed_origins => ['*']` dan auth memakai Bearer token (tanpa cookie), jadi frontend Vercel ke backend Railway/Render aman.

---

## 5. Checklist verifikasi setelah deploy

1. `GET https://<domain-backend>/api` -> 200 JSON.
2. `GET https://<domain-backend>/api/products?per_page=5` -> 200 berisi produk.
3. Buka `https://<domain-vercel>` -> beranda dan katalog tampil (bukan data mock).
4. Refresh langsung `https://<domain-vercel>/katalog` dan `/admin/keuangan` -> tidak 404 (rewrite SPA jalan).
5. Login customer `budi@mail.com` / `password123` dan admin `admin@pcstore.id` / `admin123!`.
6. Coba tamat: katalog -> detail produk -> paket rakitan -> builder -> keranjang -> checkout -> Snap Midtrans sandbox -> status order berubah.
7. Admin: tambah produk, lihat laporan keuangan, unduh PDF/XLSX/CSV, tutup buku & buka kembali, cek jejak audit.
8. Upload gambar admin/avatar lalu redeploy: jika file hilang, berarti volume/object storage belum dipasang.
9. Cek log container: tidak ada error koneksi MongoDB (`MONGODB_URI`) atau izin tulis `storage`.

---

## 6. Catatan & troubleshooting

| Gejala | Penyebab umum | Solusi |
| --- | --- | --- |
| Refresh `/katalog` 404 di Vercel | Rewrite SPA tidak terbaca | Pastikan Root Directory `frontend` sehingga `frontend/vercel.json` terpakai |
| Frontend memanggil domain yang salah / 404 `/api` | `VITE_API_BASE_URL` belum di-set saat build | Set env di Vercel lalu redeploy |
| `could not find driver` / error MongoDB | Ekstensi `mongodb` tidak terpasang | Deploy ulang memakai `backend/Dockerfile` (sudah install `pecl install mongodb`) |
| `MONGODB_URI` timeout | IP belum diizinkan di Atlas | Tambahkan IP egress host / sementara `0.0.0.0/0` di Network Access |
| Upload 404 setelah deploy | `public/storage` symlink hilang / storage ephemeral | Container sudah membuat symlink saat start; pasang volume `/var/www/html/storage` atau object storage |
| Token JWT semua hangus setelah restart | `APP_KEY`/`JWT_SECRET` berubah | Gunakan nilai tetap di environment, jangan generate ulang tiap deploy |
| Service Render lambat pertama kali | Free tier spin down | Tunggu cold start atau gunakan Railway/paket berbayar |
| Order tidak expired otomatis | Scheduler belum jalan | Tambahkan cron `php artisan schedule:run` tiap menit |
| Vercel deploy besar | 3.802 foto produk (~55 MB) ikut ke `dist` | Masih di bawah batas umum Vercel; jika bermasalah pindahkan foto ke object storage/CDN |
