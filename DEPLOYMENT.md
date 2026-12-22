# Deployment — BuildWise PC Store

Arsitektur produksi:

| Bagian | Host | Keterangan |
| --- | --- | --- |
| Frontend React + Vite | **Vercel** | Static build, SPA rewrite ke `index.html` |
| Backend Laravel 13 | **Railway** (Docker) | Butuh ekstensi PHP `mongodb`, filesystem persisten untuk upload |
| Database MongoDB | **MongoDB Atlas** (M0 gratis) | MongoDB lokal tidak bisa dipakai dari cloud |
| Gambar upload | Railway Volume di `/app/storage` | Tanpa volume, file hilang setiap redeploy |

> Backend sengaja tidak ditaruh di Vercel. Vercel adalah platform serverless: filesystem
> read-only (kecuali `/tmp`), upload tidak persisten, dan runtime komunitas `vercel-php`
> sudah diarsipkan — ekstensi `mongodb` bahkan hilang di PHP 8.4/8.5.

> **PHP 8.4 wajib.** `composer.lock` mengunci Laravel 13.33 + Symfony 8.1 yang mensyaratkan
> PHP ≥ 8.4.1, jadi `backend/Dockerfile` memakai `php:8.4-cli-bookworm`, bukan 8.3.

## Status deployment aktif

| Resource | Lokasi |
| --- | --- |
| Frontend | <https://buildwise-beige.vercel.app> (Vercel project `buildwise`, Root Directory `frontend`) |
| Backend API | <https://backend-production-be346a41.up.railway.app> (Railway project `buildwise`, service `backend`) |
| Database | Service `MongoDB` di project Railway yang sama (`mongodb.railway.internal`, volume `/data/db`) |
| Volume upload | `backend-volume` → `/app/storage` |
| Seed | 7 user, 45 kategori, 3802 produk, 234 brand, package, 3 promosi, 2 kode promo |

Catatan deployment aktif:

- Backend di-deploy dari mesin lokal dengan `railway up` (bukan auto-deploy GitHub).
  Frontend di-deploy dengan `npx vercel --prod`. Untuk auto-deploy saat push, hubungkan
  GitHub di dashboard Vercel (Login Connections) dan di service Railway.
- Volume MongoDB plan trial hanya 500 MB dan MongoDB 8 menolak index build bila sisa
  disk < 500 MB. Start command service MongoDB sudah ditambah
  `--setParameter indexBuildMinAvailableDiskSpaceMB=10` sehingga migrasi jalan. Ini hanya
  cukup untuk data demo; pindah ke MongoDB Atlas M0 bila data membesar.
- `APP_DEBUG=false`, `LOG_CHANNEL=stderr`, `FRONTEND_URL` sudah ke domain Vercel. **Railway
  memblokir port SMTP keluar 25/465/587** (sudah diuji: `smtp.gmail.com` timeout), jadi
  Gmail App Password tidak bisa dipakai dari Railway. Saat ini `MAIL_MAILER=log` sehingga
  kode OTP registrasi baru hanya terlihat di log Railway
  (`railway logs --service backend --deployment`). Untuk email asli, pakai relay SMTP
  lewat port 443 dengan SSL, misalnya SMTP2GO (`mail.smtp2go.com:443`, `MAIL_SCHEME=smtps`),
  atau mailer `gmail_api` (Gmail API via OAuth2 di HTTPS) yang sudah tersedia di repo —
  set `MAIL_MAILER=gmail_api`, `GMAIL_OAUTH_CLIENT_ID`, `GMAIL_OAUTH_CLIENT_SECRET`,
  `GMAIL_OAUTH_REFRESH_TOKEN`, dan `MAIL_FROM_ADDRESS` ke akun Gmail pengirim.
- `MIDTRANS_*` sudah diisi untuk sandbox (`MIDTRANS_IS_PRODUCTION=false`, `MIDTRANS_FINISH_URL`
  ke domain Vercel); `GET /api/payments/config` mengembalikan `gateway.enabled=true`.
  Server key dan client key sudah diverifikasi valid di sandbox (Snap token dan card token
  berhasil dibuat). Notification URL di dashboard Midtrans harus mengarah ke
  `https://backend-production-be346a41.up.railway.app/api/payments/callback`.
- Env frontend: `VITE_API_BASE_URL=https://backend-production-be346a41.up.railway.app/api`,
  `VITE_USE_MOCK=false`.

---

## 1. MongoDB Atlas

> Alternatif: Railway punya database MongoDB bawaan (menu **+ New → Database → MongoDB**).
> Namun di plan trial volume dibatasi 500 MB dan MongoDB menolak membuat index
> (`available disk space ... less than required minimum of 524288000`). Pakai Atlas M0
> yang gratis, atau upgrade Railway ke Hobby lalu resize volume ke ≥ 5 GB.

1. Daftar di <https://www.mongodb.com/cloud/atlas/register>.
2. **Create** cluster → pilih **M0 Free** → region **Singapore (ap-southeast-1)**.
3. **Database Access** → **Add New Database User**:
   - Authentication: Password
   - Username: `buildwise`
   - Password: buat password kuat, simpan di password manager
   - Role: **Read and write to any database**
4. **Network Access** → **Add IP Address** → **Allow access from anywhere** (`0.0.0.0/0`).
   Railway memakai IP keluar yang berubah, jadi allowlist per-IP tidak praktis.
5. **Connect** → **Drivers** → salin connection string:

   ```text
   mongodb+srv://buildwise:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```

   Ganti `<password>` dengan password asli. Kalau password mengandung karakter
   `@ : / ? # [ ] %`, URL-encode dulu (contoh `@` → `%40`).

---

## 2. Backend di Railway

### 2.1 Buat service

1. Buka <https://railway.com/new> → **Deploy from GitHub repo** → pilih repo ini.
2. Buka service → **Settings** → **Source**:
   - **Root Directory**: `backend`
   - Branch: `main` (atau branch PR yang sedang diuji)
3. Railway otomatis memakai `backend/Dockerfile` dan `backend/railway.json`.

### 2.2 Environment variables

Buka tab **Variables**, tambahkan:

| Variabel | Nilai |
| --- | --- |
| `APP_NAME` | `BuildWise` |
| `APP_ENV` | `production` |
| `APP_DEBUG` | `false` (lihat catatan OTP di bawah) |
| `APP_KEY` | hasil `php artisan key:generate --show` |
| `APP_URL` | `https://<domain-railway>` (isi setelah generate domain) |
| `FRONTEND_URL` | `https://<domain-vercel>` (isi setelah Vercel jadi) |
| `JWT_SECRET` | `php -r "echo bin2hex(random_bytes(32));"` |
| `JWT_TTL` | `43200` (menit = 30 hari) |
| `LOG_CHANNEL` | `stderr` |
| `LOG_LEVEL` | `info` |
| `DB_CONNECTION` | `mongodb` |
| `MONGODB_URI` | connection string Atlas dari langkah 1 |
| `MONGODB_DATABASE` | `pc_store` |
| `SESSION_DRIVER` | `file` |
| `CACHE_STORE` | `file` |
| `QUEUE_CONNECTION` | `sync` |
| `FILESYSTEM_DISK` | `local` |
| `MAIL_MAILER` | `smtp` (atau `log` untuk demo) |
| `MAIL_HOST` | `mail.smtp2go.com` (Gmail SMTP diblokir Railway) |
| `MAIL_PORT` | `443` |
| `MAIL_SCHEME` | `smtps` (SSL/implicit TLS untuk port 443) |
| `MAIL_USERNAME` | SMTP username dari SMTP2GO |
| `MAIL_PASSWORD` | SMTP password dari SMTP2GO |
| `MAIL_FROM_ADDRESS` | alamat pengirim yang sudah diverifikasi di SMTP2GO |
| `MAIL_FROM_NAME` | `BuildWise` |

Opsional (pembayaran):

| Variabel | Nilai |
| --- | --- |
| `MIDTRANS_SERVER_KEY` | `SB-Mid-server-...` (sandbox) atau key production |
| `MIDTRANS_CLIENT_KEY` | client key Midtrans |
| `MIDTRANS_IS_PRODUCTION` | `false` untuk sandbox |
| `MIDTRANS_FINISH_URL` | `https://<domain-vercel>/orders/finish` |
| `PAYMENT_STATUS_SYNC_ENABLED` | `true` |

> **OTP saat demo:** kalau `MAIL_MAILER=log`, kode OTP hanya masuk ke log Railway.
> Untuk demo cepat, set `APP_DEBUG=true` agar `data.otp` ikut di respons register
> (jangan dipakai di produksi sungguhan). Cara aman: pakai relay SMTP port 443 (SMTP2GO).
>
> **Relay email yang bisa dipakai di Railway:** daftar gratis di <https://www.smtp2go.com/>,
> verifikasi alamat pengirim di **Sending → Verified Senders**, buat SMTP user di
> **Sending → SMTP Users**, lalu isi variabel `MAIL_*` di atas dan `MAIL_MAILER=smtp`.
>
> **Opsi Gmail API (OAuth2, HTTPS):** mailer `gmail_api` tersedia di
> `App\Mail\Transport\GmailApiTransport` (tanpa port SMTP). Buat OAuth client di Google
> Cloud, aktifkan Gmail API, minta scope `https://www.googleapis.com/auth/gmail.send`,
> dapatkan refresh token, lalu set `MAIL_MAILER=gmail_api`, `GMAIL_OAUTH_CLIENT_ID`,
> `GMAIL_OAUTH_CLIENT_SECRET`, `GMAIL_OAUTH_REFRESH_TOKEN`, dan `MAIL_FROM_ADDRESS` =
> alamat Gmail yang mengotorisasi. Di OAuth consent screen tipe External, status Testing
> membuat refresh token hangus setelah 7 hari; klik **Publish app** (atau pakai mode
> Personal) agar token tidak kedaluwarsa 7 hari.

### 2.3 Volume untuk upload

1. Service → **Settings** → **Volumes** → **Add Volume**.
2. Mount path: `/app/storage`.
3. Redeploy. Entrypoint akan membuat subfolder yang dibutuhkan dan menjalankan
   `php artisan storage:link`.

### 2.4 Domain publik

1. **Settings** → **Networking** → **Generate Domain**.
2. Salin URL, misalnya `https://buildwise-api-production.up.railway.app`.
3. Isi `APP_URL` dengan URL itu, lalu **Redeploy**.

Cek cepat: buka `https://<domain-railway>/api` — harus membalas `{"status":"success", ...}`.

### 2.5 Isi data awal

Sekali saja, setelah service hidup. Pakai Railway CLI:

```sh
npm i -g @railway/cli
railway login
railway link            # pilih project + service backend
railway ssh php artisan db:seed --force
```

Atau jalankan dari mesin lokal dengan environment Railway:

```sh
railway run php artisan db:seed --force
```

Akun seed ada di `README.md` (superadmin/admin/keuangan/customer).

---

## 3. Frontend di Vercel

1. Buka <https://vercel.com/new> → import repo GitHub yang sama.
2. **Root Directory**: `frontend`.
3. Framework terdeteksi **Vite**; biarkan:
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. **Environment Variables**:

   | Variabel | Nilai |
   | --- | --- |
   | `VITE_API_BASE_URL` | `https://<domain-railway>/api` |
   | `VITE_USE_MOCK` | `false` |
   | `VITE_GOOGLE_CLIENT_ID` | opsional |

5. **Deploy**, lalu salin domain produksi (`https://<project>.vercel.app`).
6. Kembali ke Railway, set `FRONTEND_URL` ke domain Vercel, lalu **Redeploy** backend
   agar tautan reset password dan email mengarah ke alamat yang benar.

`frontend/vercel.json` sudah mengatur SPA rewrite supaya refresh di `/katalog`,
`/admin/...`, dan route lain tidak 404.

### Deploy lewat CLI (opsional)

```sh
cd frontend
npx vercel login
npx vercel --prod
```

---

## 4. Checklist verifikasi

- [ ] `GET https://<railway>/api` → `status: success`
- [ ] `GET https://<vercel>` → halaman home tampil, bukan 404
- [ ] Refresh di `/katalog` dan `/login` tetap tampil
- [ ] Register akun baru → OTP masuk email (atau muncul di respons bila `APP_DEBUG=true`)
- [ ] Login customer dan admin (`/login-admin`)
- [ ] Katalog memuat produk hasil seeder
- [ ] Upload avatar/produk berhasil, gambar bisa dibuka setelah redeploy
- [ ] Checkout membuat order (Midtrans hanya jika key diisi)
- [ ] Log Railway bersih dari error 500

---

## 5. Troubleshooting

| Gejala | Penyebab dan solusi |
| --- | --- |
| Deploy gagal: `APP_KEY belum di-set` | Isi `APP_KEY` di Variables Railway. |
| 500 di semua endpoint | Cek log Railway. Biasanya `MONGODB_URI` salah atau IP Atlas belum di-allow. |
| `Authentication failed` MongoDB | Password salah atau karakter khusus belum di-URL-encode. |
| `migrate` gagal: `available disk space ... less than required minimum of 524288000` | Volume MongoDB Railway trial dibatasi 500 MB; MongoDB menolak index build. Pakai MongoDB Atlas M0 (gratis) dan set `MONGODB_URI` ke Atlas, atau upgrade ke Hobby lalu resize volume ke ≥ 5 GB. Workaround plan trial: tambahkan `--setParameter indexBuildMinAvailableDiskSpaceMB=10` di start command service MongoDB (sudah dipakai deployment aktif). |
| Data kosong setelah migrate | Jalankan seeder: `railway run php artisan db:seed --force` dari folder `backend`. |
| `could not find driver mongodb` | Image dibangun bukan dari `backend/Dockerfile`. Set Root Directory ke `backend`. |
| Gambar upload 404 setelah redeploy | Volume `/app/storage` belum dipasang atau `APP_URL` salah. |
| CORS error di browser | `config/cors.php` sudah `allowed_origins = ['*']`; pastikan `VITE_API_BASE_URL` menunjuk domain Railway, bukan `localhost`. |
| Refresh halaman Vercel 404 | Pastikan `frontend/vercel.json` ikut ter-deploy dan Root Directory = `frontend`. |
| OTP tidak diterima / `Connection timed out smtp.gmail.com:587` | Railway memblokir port SMTP keluar 25/465/587; Gmail App Password tidak bisa dipakai. Gunakan relay SMTP lewat port 443 SSL (SMTP2GO: `mail.smtp2go.com`, port `443`, `MAIL_SCHEME=smtps`), mailer `gmail_api` (Gmail API OAuth2 via HTTPS), atau `MAIL_MAILER=log` untuk demo. |
| Reset password mengarah ke localhost | `FRONTEND_URL` masih default; ubah ke domain Vercel lalu redeploy. |
| Midtrans tidak muncul | `MIDTRANS_SERVER_KEY`/`MIDTRANS_CLIENT_KEY` kosong; cek `GET /api/payments/config`. |
| Webhook Midtrans tidak masuk | Set Notification URL ke `https://<railway>/api/payments/callback`. |

---

## 6. Catatan keamanan

- Jangan commit `.env`, `APP_KEY`, `JWT_SECRET`, atau Midtrans Server Key.
- Set `APP_DEBUG=false` di produksi; debug membocorkan stack trace dan environment.
- Ganti password akun seed setelah demo.
- Batasi akses Atlas bila nanti punya IP statis (Railway private networking / proxy).
