# BuildWise — Sistem Katalog & PC Builder

Aplikasi toko PC: katalog produk dan rakitan, keranjang, checkout, pembayaran (Midtrans atau simulasi), serta panel admin.

Monorepo:

- `backend/` — API Laravel 13 + MongoDB
- `frontend/` — React 19 + Vite 6 + Tailwind CSS 4

## Prasyarat

| Kebutuhan | Keterangan |
| --- | --- |
| PHP 8.3+ | Disarankan PHP 8.4. **Wajib** punya ekstensi `mongodb`. PHP 8.5 bawaan Laragon biasanya belum punya ekstensi ini. |
| Composer 2 | Untuk dependensi backend. |
| Node.js 18+ dan npm | Untuk frontend. |
| MongoDB 6+ | Berjalan di `127.0.0.1:27017`. |
| Mailpit (opsional) | Menangkap email saat pengembangan tanpa SMTP asli. |
| ngrok/cloudflared (opsional) | Hanya bila ingin menguji webhook Midtrans dari localhost. |

Cek ekstensi MongoDB:

```sh
php -m | grep mongodb     # Linux/macOS
php -m | findstr mongodb  # Windows
```

## Struktur

```text
backend/    Laravel API, konfigurasi di backend/.env
frontend/   React SPA, konfigurasi di frontend/.env
```

## Menjalankan di lokal

Butuh dua terminal. Jalankan MongoDB terlebih dahulu.

### 1. Backend

```sh
cd backend
composer install
cp .env.example .env        # Windows: copy .env.example .env
php artisan key:generate
php artisan migrate
php artisan db:seed
php artisan storage:link
php artisan serve --host=127.0.0.1 --port=8000
```

API tersedia di `http://127.0.0.1:8000`. Cek cepat: `http://127.0.0.1:8000/api`.

### 2. Frontend

```sh
cd frontend
npm install
cp .env.example .env        # Windows: copy .env.example .env
npm run dev
```

Buka `http://localhost:5173`. Vite mem-proxy `/api` ke `http://localhost:8000`.

## Konfigurasi environment

`backend/.env` **tidak ikut git**. Salin dari `.env.example`, lalu sesuaikan:

| Variabel | Fungsi |
| --- | --- |
| `APP_URL` | URL backend, default `http://localhost:8000`. |
| `FRONTEND_URL` | URL frontend, dipakai untuk tautan reset password di email. Default `http://localhost:5173`. |
| `MONGODB_URI` / `MONGODB_DATABASE` | Koneksi dan nama database, default `pc_store`. |
| `JWT_SECRET` | Opsional; fallback ke `APP_KEY`. Isi eksplisit untuk produksi. |
| `MAIL_*` | Default `MAIL_MAILER=log` (email ditulis ke log). Bisa diganti Mailpit atau SMTP Gmail. |
| `MIDTRANS_*` | Kosong = gateway nonaktif. Isi key sandbox untuk mengaktifkan Snap. |
| `PAYMENT_SIMULATION_ENABLED` | `true` (default) mempertahankan tombol simulasi sebagai fallback. |
| `PAYMENT_STATUS_SYNC_ENABLED` | `true` (default) menarik status langsung ke Core API Midtrans tanpa webhook. |
| `ORDER_SHIPPING_FEE`, `ORDER_PAYMENT_TTL_HOURS`, `ORDER_QRIS_MAX_AMOUNT` | Aturan checkout. |

`frontend/.env`:

| Variabel | Fungsi |
| --- | --- |
| `VITE_API_BASE_URL` | Default `/api` (lewat proxy Vite). |
| `VITE_USE_MOCK` | `true` hanya untuk demo tanpa backend. |
| `VITE_GOOGLE_CLIENT_ID` | Opsional, untuk login Google. |

## Akun seed

Jalankan `php artisan db:seed` sekali. Semua akun sudah terverifikasi.

| Peran | Email | Password |
| --- | --- | --- |
| Superadmin | `superadmin@pcstore.id` | `super123!` |
| Admin | `admin@pcstore.id` | `admin123!` |
| Keuangan | `keuangan@pcstore.id` | `keuangan123!` |
| Customer | `budi@mail.com` | `password123` |
| Customer | `siti@mail.com` | `password123` |
| Customer | `andi@mail.com` | `password123` |
| Customer | `dewi@mail.com` | `password123` |

Login pembeli di `/login`, login admin di `/login-admin`.

## Alur akun dan verifikasi

- Registrasi mengirim OTP 6 digit ke email. Selama email belum diverifikasi, akun hanya bisa membuka verifikasi, kirim ulang kode, profil dasar, ganti password, dan logout.
- Password baru wajib 8–72 karakter serta mengandung huruf kecil, huruf besar, angka, dan simbol. Kebijakan hanya dicek saat password diset, jadi akun seed tetap bisa login.
- Nomor HP divalidasi sebagai nomor Indonesia yang wajar (08/62/+62, bukan digit sama semua atau deret panjang).
- Lupa password mengirim tautan `{FRONTEND_URL}/reset-password?email=...&token=...` yang berlaku 1 jam dan sekali pakai.

### Email saat pengembangan

Pilihan termudah:

1. **Log** (default): kode OTP dan tautan reset ditulis ke `backend/storage/logs/laravel.log`.
2. **Mailpit**: jalankan `mailpit --smtp 127.0.0.1:2525 --listen 127.0.0.1:8025`, lalu set `MAIL_MAILER=smtp`, `MAIL_HOST=127.0.0.1`, `MAIL_PORT=2525`. Inbox di `http://127.0.0.1:8025`.
3. **Gmail SMTP**: aktifkan 2FA, buat App Password, lalu isi `MAIL_MAILER=smtp`, `MAIL_HOST=smtp.gmail.com`, `MAIL_PORT=587`, `MAIL_USERNAME`, `MAIL_PASSWORD` (App Password), dan `MAIL_FROM_ADDRESS` yang sama dengan akun.

## Pembayaran

### Tanpa Midtrans (default)

Biarkan `MIDTRANS_SERVER_KEY` dan `MIDTRANS_CLIENT_KEY` kosong. Gateway otomatis nonaktif dan checkout memakai tombol **Bayar Sekarang (Simulasi)** yang langsung melunasi pesanan. Cocok untuk demo tim tanpa akun Midtrans.

### Midtrans Sandbox

1. Daftar/masuk ke `https://dashboard.sandbox.midtrans.com` (environment **Sandbox**, bukan production).
2. Buka **Settings → Access Keys → General Credentials**, salin Server Key (`SB-Mid-server-...`) dan Client Key.
3. Isi `backend/.env`:

   ```env
   MIDTRANS_SERVER_KEY=SB-Mid-server-...
   MIDTRANS_CLIENT_KEY=...
   MIDTRANS_IS_PRODUCTION=false
   PAYMENT_SIMULATION_ENABLED=true
   PAYMENT_STATUS_SYNC_ENABLED=true
   ```

4. Tidak perlu restart bila config tidak di-cache. Cek `GET /api/payments/config`; `gateway.enabled` harus `true`.

Alur uji:

1. Checkout, pilih metode (VA BCA / VA Mandiri / QRIS / Kartu Kredit), tekan **Bayar Sekarang**.
2. Popup Snap sandbox terbuka dan hanya menampilkan channel yang dipilih.
3. Untuk VA: salin nomor VA dan nominal, buka `https://simulator.sandbox.midtrans.com`, pilih channel yang sama, isi nomor dan nominal, klik **Pay**.
4. Kartu kredit sandbox: `4811 1111 1111 1114`, masa berlaku bebas yang belum lewat, CVV `123`, OTP 3DS `112233`.
5. Kembali ke aplikasi. Status ditarik lewat `POST /api/payments/{order}/sync` saat halaman pesanan dibuka atau saat memantau pembayaran.

### Webhook (opsional, untuk produksi)

- Sediakan URL publik, misalnya tunnel `ngrok http 8000`.
- Set **Notification URL** Midtrans ke `https://<alamat>/api/payments/callback`.
- Callback sudah memverifikasi signature SHA512, mencocokkan nominal, idempotent, dan mengembalikan stok saat expire.
- Setelah webhook stabil, set `PAYMENT_STATUS_SYNC_ENABLED=false` untuk mematikan sinkronisasi manual.
- Untuk produksi: `MIDTRANS_IS_PRODUCTION=true`, gunakan key production, dan matikan simulasi dengan `PAYMENT_SIMULATION_ENABLED=false`.

## Pengujian dan build

```sh
cd backend
php artisan test --compact
vendor/bin/pint --dirty --format agent

cd frontend
npm run build
```

Catatan:

- Test memakai database MongoDB `pc_store_test` (lihat `phpunit.xml`), jadi MongoDB harus berjalan.
- Test tidak menjalankan migrasi otomatis; jalankan `php artisan migrate` pada database aplikasi lebih dulu.
- Build frontend harus hijau sebelum merge.

## Troubleshooting

| Gejala | Penyebab dan solusi |
| --- | --- |
| `could not find driver` / class MongoDB hilang | PHP tanpa ekstensi `mongodb`. Pakai PHP 8.4 yang punya ekstensi tersebut. |
| Port 8000/5173 sudah dipakai | Hentikan proses lama atau ganti port; sesuaikan proxy Vite bila backend pindah port. |
| Perubahan `.env` tidak terbaca | Pastikan tidak ada config cache; jalankan `php artisan config:clear`. |
| Tautan reset menuju localhost:5173 | Set `FRONTEND_URL` sesuai alamat frontend. |
| Gambar upload 404 | Jalankan `php artisan storage:link`. |
| Frontend 404 saat memanggil API | Backend harus hidup di port 8000 (target proxy Vite). |
| Halaman masih menampilkan mode lama | Hard refresh; Vite kadang menyimpan state modul lama. |
| Login seed mengacaukan sesi admin lain | Setiap login merotasi token; jangan berbagi sesi admin. |

## Keamanan

- Jangan commit `.env` atau key apa pun. Server Key Midtrans hanya untuk backend; Client Key memang publik.
- Set `APP_DEBUG=false` di luar pengembangan. Debug menampilkan stack trace dan detail environment.
- Matikan simulasi (`PAYMENT_SIMULATION_ENABLED=false`) saat memakai gateway nyata.
- Simpan Server Key sandbox di password manager; nilainya tidak bisa dibaca lagi dari dashboard tanpa membuka Access Keys.
