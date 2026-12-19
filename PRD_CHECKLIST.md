# Checklist Implementasi PRD — BuildWise PC Store

Sumber acuan: `PRD BuildWise PC Store` (32 halaman) dan urutan pengerjaan §15.

Legenda status:

- `[x]` selesai & terverifikasi
- `[~]` sedang dikerjakan
- `[ ]` belum dikerjakan

Prioritas mengikuti PRD §15: **P1 → P2 → P3**, lalu frontend.

## Ringkasan progres

| Area | Status |
|------|--------|
| P1 — Integritas Rakitan & Checkout | ✅ selesai |
| P1 — Kontrol Akses & Manajemen Akun | ✅ selesai (penegakan wajib ganti password menyusul di P3) |
| P1 — Modul Keuangan | ✅ selesai |
| P2 — Promo, Alamat, Ulasan, Midtrans | ✅ selesai |
| P3 — Auth Lanjutan & Kebersihan (issue BE-46 s.d. BE-55) | ✅ selesai di branch `be/46-55-backend-batch` |
| Frontend React | ⬜ belum |

Verifikasi terakhir: `php artisan test` → **121 passed (745 assertions)**; `vendor/bin/pint --dirty` bersih. P2 memakai config Midtrans placeholder (`MIDTRANS_SERVER_KEY`/`MIDTRANS_CLIENT_KEY`); panggilan sandbox asli memerlukan kredensial Midtrans.

---

## P1 — Integritas Rakitan & Checkout

Target: rakitan tidak bisa lolos checkout dalam kondisi tidak lengkap/tidak kompatibel, dan data teknis konsisten.

- [x] Normalisasi socket CPU ↔ Motherboard (RULE-01): huruf besar, tanpa spasi, tanda hubung, dan garis bawah.
- [x] Field numerik baru: `specs.length` (GPU, mm) dan `specs.wattage_w` (PSU, W) + fallback parser untuk data lama (`"422mm"`, `"1000W"`).
- [x] RULE-03: PSU kurang daya menjadi **error** (bukan warning), dengan flag `ignore_psu_warning` untuk memaksa lanjut.
- [x] RULE-05: kelengkapan 7 slot + cek ketersediaan/stok di validation engine, tampilkan daftar slot kosong.
- [x] RULE-02 & RULE-06 memakai hierarki form factor dan angka numerik (bukan default 320/400 mm).
- [x] Validation engine dipindah ke service reusable (`backend/app/Services/CompatibilityService.php`).
- [x] `POST /builder/validate` memakai service + mendukung `build_name` max 60 karakter.
- [x] Item ekstra: `extra_product_ids[]` (13 slot) dicek keberadaan + stok dan ikut total.
- [x] `POST /builder/add-to-cart` menyimpan `build_name` dan rollback item jika gagal di tengah.
- [x] `PUT /builder/builds/{build_id}` — ganti rakitan atomik (validasi dulu, rollback bila gagal).
- [x] Checkout merevalidasi kompatibilitas **per `build_id`** sebelum order dibuat (422 + detail error).
- [x] `GET /cart` menampilkan `build_name` per grup rakitan.
- [x] Unit test untuk normalisasi socket / form factor / parser angka.
- [x] Feature test builder: normalisasi socket, PSU kurang daya, bypass flag, panjang GPU, slot kosong.
- [x] Feature test checkout: rakitan yang berubah tidak kompatibel ditolak 422 tanpa membuat order.

## P1 — Kontrol Akses & Manajemen Akun

Target: pemisahan hak akses `customer`, `admin`, `superadmin`, `keuangan` berjalan di API.

- [x] Role baru: `superadmin` dan `keuangan` + helper `isAdmin()`, `isSuperadmin()`, `isFinance()`, `canReadOperational()`.
- [x] Middleware baru: `superadmin`, `finance`, `admin.read`; alias didaftarkan di `bootstrap/app.php`.
- [x] `admin` (tulis operasional) = `admin` + `superadmin`.
- [x] `keuangan` bisa membaca data operasional (stats, daftar order, pelanggan) tetapi tidak bisa mengubah.
- [x] Manajemen Akun (superadmin): `POST /admin/users`, `PUT /admin/users/{id}`, `DELETE /admin/users/{id}`.
- [x] Password sementara + `must_change_password` saat akun dibuat/di-reset superadmin (password ditampilkan sekali).
- [x] `PATCH /users/{id}/role` hanya superadmin, menerima 4 role.
- [x] Proteksi: tidak bisa hapus/demote diri sendiri, minimal 1 superadmin selalu ada.
- [x] Seeder: akun `superadmin`, `admin`, `keuangan`, customer.
- [x] Update `SETUP.md` daftar akun seed.
- [x] Feature test role: keuangan baca laporan tetapi 403 saat tulis; admin 403 keuangan/manajemen akun; superadmin bisa CRUD akun; superadmin tidak bisa demote diri.
- [ ] Penegakan `must_change_password` (blokir endpoint sampai ganti password) + `PATCH /me/password` → **dijadwalkan di P3**.

## P1 — Modul Keuangan

Target: tiga laporan keuangan + export CSV sesuai FR-023.

- [x] Field `products.hpp` (harga pokok) + validasi admin/superadmin.
- [x] Snapshot `order_items.hpp_snapshot` dan `price_list_snapshot` saat checkout.
- [x] `GET /admin/finance/profit-loss?from=&to=` — pendapatan, diskon, HPP, laba, margin %.
- [x] `GET /admin/finance/tax?from=&to=` — DPP dan PPN keluaran (rate default 11, inklusif).
- [x] `GET /admin/finance/margin?group_by=product|category|brand`.
- [x] Export CSV untuk ketiga laporan (`&format=csv`).
- [x] Config `config/finance.php` (`PPN_RATE`, default 11).
- [x] Tandai item tanpa HPP pada laporan (margin tidak terhitung).
- [x] Feature test kalkulasi laporan: laba rugi, PPN inklusif, margin per kategori, export CSV.

## P2 — Promo, Alamat, Ulasan, Midtrans

- [x] Promo banner: `banner_image`, `click_target_type/value`, `product_ids`, `is_active`; endpoint publik hanya menampilkan promo aktif, endpoint admin menampilkan semua.
- [x] Harga promo dinamis via `PromotionService` (promo aktif menimpa diskon manual; produk yang dilewati disimpan di `excluded_product_ids`).
- [x] Penimpaan/pelewatan diskon manual (Timpa / Lewati / Timpa per produk) + respons `422` berisi `manual_discount_conflicts` sebelum admin memilih.
- [x] Kode promo (`promo_codes`): CRUD admin, validasi kode + alokasi diskon proporsional per item, batas brand dan minimum belanja.
- [x] Alamat pembeli (max 10, satu default otomatis, guest via `session_id`, proteksi kepemilikan).
- [x] Ulasan (1 per pengguna per produk) + agregasi `rating`/`review_count` + moderasi admin.
- [x] Koleksi `categories` & `brands` + CRUD admin, validasi slug kategori, guard hapus 409 saat masih dipakai.
- [x] `GET /categories`, `GET /brands`, filter/pagination produk, dan `sku`/`badge`/`rating`/`review_count` pada produk.
- [x] Midtrans Snap: `POST /payments/{order}/snap-token`, callback SHA512, layar instruksi bayar, idempotensi status.
- [x] `payment_logs` + rekonsiliasi + endpoint admin daftar/detail log pembayaran.
- [x] Job `orders:expire` setiap menit + restore stok idempoten (`stock_restored`).
- [x] Checkout server-side: `address_id`, `shipping_method` (ongkir default Rp25.000, pickup gratis), `payment_method`, biaya layanan kartu kredit 2,9%, blokir QRIS > Rp10.000.000, `expired_at` 24 jam, rollback stok bila gagal.
- [x] Promo code diterapkan saat checkout; `price_snapshot` menyimpan harga setelah diskon dan `price_list_snapshot` menyimpan harga dasar untuk laporan keuangan.
- [x] Produk terlaris periode (`GET /admin/top-products`) untuk dashboard admin/keuangan.
- [x] HPP tidak pernah tampil ke pembeli (`Product::$hidden` + `OrderItem::$hidden`) dan guard hapus produk 409 bila dirujuk paket/keranjang/pesanan aktif.
- [x] Test P2: kategori/brand/produk, alamat/ulasan, promo & kode promo, checkout (QRIS/kartu kredit/alamat), Snap/callback/instruksi, log pembayaran/top products, expiry job.

## Data Katalog Real (25 Nov 2026)

- [x] Impor 3.802 produk unik dari `BLESSING KOMPONEN ACC 06 NOVEMBER 2026 (2).xls`.
- [x] 43 kategori terisi; 45 slug kategori tersedia (termasuk `sound_card` dan `capture_card`).
- [x] 230 brand unik dari dataset; total koleksi brand 234 (termasuk brand bawaan seeder).
- [x] Spesifikasi dasar diekstrak dari nama/subkategori: socket, chipset, tipe RAM, kapasitas, wattage PSU, form factor, VRAM, ukuran/refresh monitor.
- [x] Dataset real disimpan di `backend/database/blessing_products.json` dan dimuat oleh `ProductSeeder`; `db:setup-mongo --fresh` memakai dataset ini.
- [x] Katalog dummy 40 produk dan 2 paket prebuilt diganti; `PrebuiltPackageSeeder` tidak lagi dipanggil karena bergantung pada produk dummy.
- [x] Promo demo P2 (`Promo Harbolnas ASUS`, `Diskon Akhir Tahun Intel & Corsair`) aktif (`is_active=true`, brand disesuaikan ke dataset real); `Flash Sale Samsung SSD` nonaktif sebagai contoh terjadwal.
- [x] Foto katalog: placeholder per kategori `frontend/public/products/*.svg` (+ kopi di `backend/public/`), ditempel otomatis oleh `ProductSeeder`; banner lokal `frontend/public/banners/*.svg`.
- [x] `PrebuiltPackageSeeder` dibangun ulang dinamis dari katalog real dan didaftarkan di `DatabaseSeeder`; `PromoCodeSeeder` aktif (`HARBOLNAS10`, `GAMING15`).

## P3 - Auth Lanjutan & Kebersihan (issue BE-46 s.d. BE-55)

- [x] BE-46 JWT HS256 30 hari (`sub`, `role`, `iat`, `exp`, `jti`), rotate tiap login, token lama tetap diterima sampai kedaluwarsa; `JWT_SECRET`/`JWT_TTL` di `.env.example`.
- [x] BE-47 OTP 6 digit: hash, 10 menit, 5 percobaan lalu 429, cooldown resend 60 detik, template email OTP; dukungan token lama dipertahankan.
- [x] BE-48 `POST /admin/login` khusus `admin`/`superadmin`/`keuangan` + throttle `admin-login` 5/menit.
- [x] BE-49 `PATCH /me`, `PUT /me/password` (`old_password` wajib bila `password_set=true`), `password_set` + `must_change_password` memblokir endpoint lain (403) kecuali `GET /me`, `PUT /me/password`, `POST /logout`.
- [x] BE-50 field `username` unik (index sparse, lowercase, format huruf/angka/titik/garis bawah); register opsional, login via `identifier` atau `email` lama.
- [x] BE-51 token debug (`otp`/`reset_token`) hanya saat `APP_DEBUG=true`; `.env.example` memakai `APP_DEBUG=false`.
- [x] BE-52 status `refunded`: admin membatalkan order berbayar → `refunded`; stok kembali hanya bila `processing` (tidak untuk `shipped`); `refunded` final dan tampil di daftar/detail pembeli. Label/filter `refunded` di `Pesanan.jsx`/`AdminPesanan.jsx` diserahkan ke tim frontend.
- [x] BE-53 `GET /admin/stats/trend?from=&to=&group=day|month` → `{date, revenue, orders, paid_orders}`, revenue hanya order berbayar.
- [x] BE-54 validasi specs wajib per kategori (cpu/motherboard/ram/gpu/case/psu) + angka disimpan numerik; hanya `POST/PUT /products`, seeder tidak tersentuh.
- [x] BE-55 `POST /uploads/avatar` untuk semua user login (maks 2 MB); `/uploads` tetap admin (maks 5 MB); `storage:link` didokumentasikan di `SETUP.md`.
- [x] 38 test baru (10 file) + full suite hijau: **121 passed (745 assertions)**.

## Frontend (setelah API stabil)

- [ ] Setup React + routing + state management + API client.
- [ ] Home, Katalog, Detail Produk, PC Builder (20 baris, panel kompatibilitas).
- [ ] Cart 3 grup (accordion), Checkout, Instruksi Bayar, Berhasil/Gagal.
- [ ] Auth pembeli (login, register, OTP, lupa password) + dashboard pembeli.
- [ ] Dashboard admin (produk, paket, promo, pesanan, pelanggan, ulasan, keuangan, manajemen akun).
- [ ] Design system BuildWise (latar `#ECE9F3`, lime `#C6F135`, 20 ikon SVG, responsif).

---

## Cara verifikasi P1

```sh
cd backend
php artisan route:list --path=api
php artisan db:setup-mongo --fresh   # butuh MongoDB aktif
php artisan test
```

Skenario manual minimal (sudah lolos dengan data seeder):

1. `POST /api/builder/validate` dengan socket `"LGA 1700"` dan `"LGA1700"` → **kompatibel** (normalisasi).
2. `POST /api/builder/validate` dengan PSU 750W untuk total 660W → `errors` berisi RULE-03; kirim `ignore_psu_warning=true` → lolos dengan warning.
3. Tambah rakitan ke cart, ubah socket CPU, lalu checkout → **422** dengan `build_id` bermasalah.
4. Login sebagai `keuangan` → bisa `GET /api/admin/finance/profit-loss`, tetapi `POST /api/products` → **403**.
5. Login sebagai `superadmin` → bisa membuat akun admin baru; akun `admin` biasa → **403**.

## Cara verifikasi P2

```sh
cd backend
php artisan route:list --path=api
php artisan migrate --database=mongodb
php artisan db:seed --class=CategorySeeder
php artisan db:seed --class=BrandSeeder
php artisan db:seed --class=PromoCodeSeeder
php artisan orders:expire
php artisan test
```

Catatan Midtrans:

- Isi `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`, dan `MIDTRANS_IS_PRODUCTION=false` di `.env` untuk sandbox.
- `POST /api/payments/{order}/snap-token` membuat transaksi Snap; `POST /api/payments/callback` memverifikasi SHA512 (`order_id + status_code + gross_amount + server_key`).
- `http://localhost:8000/api/payments/callback` dapat didaftarkan sebagai Payment Notification URL di dashboard Midtrans.
- Scheduler `orders:expire` berjalan setiap menit; di lokal jalankan `php artisan schedule:work`.
