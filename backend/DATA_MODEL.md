# Data Model — BuildWise PC Store (MongoDB / NoSQL)

Dokumen ini memetakan seluruh struktur data aplikasi. Dipakai sebagai acuan desain basis
data dan untuk menjawab pertanyaan seputar model data saat demo/ujian.

---

## 1. Konsep Dasar NoSQL (MongoDB)

| Konsep SQL | Padanan MongoDB | Keterangan |
|---|---|---|
| Database | Database | Di sini bernama `pc_store` (lihat `backend/.env`) |
| Tabel | **Collection** | Kumpulan dokumen sejenis, mis. `products` |
| Baris (row) | **Document** | Satu objek JSON/BSON, mis. satu produk |
| Kolom | **Field** | Pasangan `key: value` dalam dokumen |
| Primary Key | **`_id`** (ObjectId) | Dibuat otomatis, unik, `ObjectId("...")` |
| Foreign Key | **Reference** (menyimpan `_id`/string) | Disimpan manual, bukan constraint DB |

Ciri penting:
- Skema **fleksibel**: setiap dokumen dalam satu collection boleh punya field berbeda,
  tetapi di proyek ini tetap dijaga konsisten lewat model Laravel (`$fillable`, `casts`).
- Relasi dilakukan dengan **menyimpan id referensi**, bukan `JOIN`. Untuk mengambil data
  terkait, dilakukan query kedua (atau `with()` di Laravel).
- Beberapa field **di-embed** langsung ke dokumen (contoh `product.specs`) agar tidak perlu
  query tambahan.

---

## 2. Ringkasan Collection (22 collection)

| # | Collection | Model (file) | Isi |
|---|---|---|---|
| 1 | `users` | `User.php` | Akun customer & staff (admin/superadmin/keuangan) |
| 2 | `categories` | `Category.php` | Kategori katalog (CPU, GPU, dll.) |
| 3 | `brands` | `Brand.php` | Daftar merek/produsen |
| 4 | `products` | `Product.php` | Katalog produk PC |
| 5 | `promotions` | `Promotion.php` | Promo banner (diskon brand/produk) |
| 6 | `promo_codes` | `PromoCode.php` | Kode promo (kupon) |
| 7 | `prebuilt_packages` | `PrebuiltPackage.php` | Paket rakitan PC siap beli |
| 8 | `package_items` | `PackageItem.php` | Komponen di dalam paket |
| 9 | `carts` | `Cart.php` | Keranjang aktif (1 per user/guest) |
| 10 | `cart_items` | `CartItem.php` | Item di dalam keranjang |
| 11 | `addresses` | `Address.php` | Alamat pengiriman (user/guest) |
| 12 | `orders` | `Order.php` | Pesanan/checkout |
| 13 | `order_items` | `OrderItem.php` | Item di dalam pesanan (snapshot) |
| 14 | `payments` | `Payment.php` | Percobaan pembayaran |
| 15 | `invoices` | `Invoice.php` | Invoice/bukti bayar PDF |
| 16 | `payment_logs` | `PaymentLog.php` | Log mentah callback gateway |
| 17 | `reviews` | `Review.php` | Ulasan produk |
| 18 | `settings` | `Setting.php` | Pengaturan toko (key-value) |
| 19 | `purchases` | `Purchase.php` | Pembelian stok dari supplier |
| 20 | `operating_expenses` | `OperatingExpense.php` | Biaya operasional toko |
| 21 | `finance_audit_logs` | `FinanceAuditLog.php` | Jejak audit transaksi keuangan |
| 22 | `period_closings` | `PeriodClosing.php` | Tutup buku periode (bulanan) |

---

## 3. Diagram Relasi (ERD)

```mermaid
erDiagram
    users ||--o{ addresses : "punya alamat"
    users ||--o| carts : "punya 1 keranjang"
    users ||--o{ orders : "membuat"
    users ||--o{ reviews : "menulis"

    products ||--o{ cart_items : "masuk keranjang"
    products ||--o{ order_items : "dibeli"
    products ||--o{ package_items : "isi paket"
    products ||--o{ reviews : "diulas"

    categories ||--o{ products : "kategori (slug)"
    brands ||--o{ products : "merek (nama)"

    prebuilt_packages ||--o{ package_items : "terdiri dari"

    carts ||--o{ cart_items : "berisi"

    orders ||--o{ order_items : "berisi"
    orders ||--o{ payments : "dibayar lewat"
    orders ||--o| invoices : "punya 1 invoice"
    orders ||--o{ payment_logs : "punya log"

    payments ||--o{ payment_logs : "punya log"

    promotions }o--o{ products : "menargetkan (product_ids)"
```

> Catatan: relasi `categories → products` dan `brands → products` memakai **string**
> (`category` = slug, `brand` = nama merek), bukan `_id`. Ini contoh denormalisasi (lihat §6).

---

## 4. Detail Tiap Collection

Legenda tipe: `ObjectId` = id dokumen lain, `string`, `int`, `float`, `bool`, `datetime`,
`array` / `object` (sub-dokumen).

### 4.1 `users` — akun pengguna

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `name` | string | Nama lengkap |
| `email` | string | Email, **unik** |
| `username` | string \| null | Username opsional, **unik (partial)** |
| `password` | string (hash) | Hash bcrypt |
| `phone` | string \| null | No HP Indonesia |
| `role` | string | `customer` \| `admin` \| `superadmin` \| `keuangan` |
| `password_set` | bool | Apakah sudah punya password (false utk login Google) |
| `must_change_password` | bool | Wajib ganti password saat login |
| `google_id` | string \| null | ID akun Google (login Google) |
| `avatar` | string \| null | URL foto profil |
| `api_token` | string \| null | Hash token aktif (rotasi tiap login), **unik (partial)** |
| `token_expires_at` | datetime \| null | Kapan token kedaluwarsa |
| `email_verified_at` | datetime \| null | Kapan email terverifikasi |
| `verify_token` | string \| null | Token verifikasi (legacy) |
| `otp_hash` | string \| null | Hash OTP 6 digit |
| `otp_expires_at` | datetime \| null | Kedaluwarsa OTP (10 menit) |
| `otp_attempts` | int | Jumlah salah tebak OTP (maks 5) |
| `otp_last_sent_at` | datetime \| null | Cooldown kirim ulang (60 detik) |
| `reset_token` | string \| null | Hash token reset password |
| `reset_expires_at` | datetime \| null | Kedaluwarsa reset (1 jam) |
| `created_at` / `updated_at` | datetime | Timestamp |

### 4.2 `categories` — kategori

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `name` | string | Nama tampilan |
| `slug` | string | **Unik**, mis. `cpu`, `motherboard` |
| `type` | string | `component` \| `package` \| `accessory` |
| `icon` | string \| null | Nama ikon |
| `is_active` | bool | Aktif/tidak |

### 4.3 `brands` — merek

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `name` | string | **Unik** |
| `logo` | string \| null | URL logo |
| `is_active` | bool | Aktif/tidak |

### 4.4 `products` — produk katalog

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `category` | string | Slug kategori (ref. `categories.slug`) |
| `brand` | string | Nama merek (ref. `brands.name`) |
| `name` | string | Nama produk |
| `sku` | string \| null | Kode produk (utk pembelian/HPP) |
| `price` | float | Harga jual normal |
| `discount_price` | float | Harga diskon manual (0 = tidak ada) |
| `hpp` | float \| null | Harga pokok (hidden dari API) |
| `stock` | int | Stok tersedia |
| `image` | string \| null | Gambar utama |
| `images` | array \| null | Galeri gambar |
| `badge` | string \| null | Label khusus (mis. "Baru") |
| `rating` | float | Rata-rata rating |
| `review_count` | int | Jumlah ulasan |
| `specs` | object | **Embedded document** spesifikasi (lihat §5) |
| `effective_price` | float (computed) | Harga efektif setelah promo (tidak disimpan, dihitung) |
| `discount_percentage` | float (computed) | Persen diskon efektif (tidak disimpan) |

### 4.5 `promotions` — promo banner

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `title` | string | Judul promo |
| `banner_image` | string \| null | Gambar banner |
| `click_target_type` | string \| null | `brand` \| `category` \| `product` \| `package` \| `promo` \| `url` |
| `click_target_value` | string \| null | Nilai target klik |
| `brands` | array | Daftar merek yang kena promo |
| `product_ids` | array | Produk terpilih (opsional) |
| `excluded_product_ids` | array | Produk dikecualikan (karena diskon manual) |
| `override_manual_discount` | bool | Promo menang atas diskon manual |
| `discount_percentage` | float | Besar diskon (%) |
| `is_active` | bool | Aktif/tidak |
| `start_date` / `end_date` | datetime | Masa berlaku |

### 4.6 `promo_codes` — kode promo (kupon)

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `code` | string | Kode, **unik** (disimpan UPPERCASE) |
| `discount_percentage` | float | Besar diskon (%) |
| `brands` | array \| null | Batas merek yang boleh |
| `min_subtotal` | float \| null | Minimal belanja |
| `start_date` / `end_date` | datetime | Masa berlaku |
| `is_active` | bool | Aktif/tidak |

### 4.7 `prebuilt_packages` — paket rakitan

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `name` | string | Nama paket |
| `tag` | string | `gaming` \| `office` \| `workstation` |
| `total_price` | float | Total harga paket |
| `image` | string \| null | Gambar paket |
| `is_active` | bool | Aktif/tidak |
| `highlights` | array \| null | Poin unggulan |

### 4.8 `package_items` — isi paket

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `package_id` | ObjectId | ref. `prebuilt_packages._id` |
| `product_id` | ObjectId | ref. `products._id` |
| `qty` | int | Jumlah (default 1) |

### 4.9 `carts` — keranjang

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `user_id` | ObjectId \| null | ref. `users._id` (null utk guest) |
| `session_id` | string \| null | UUID guest dari browser |
| `total_price` | float | Total keranjang (dihitung ulang) |
| `updated_at` | datetime | Terakhir diubah |

> Satu user maksimal satu keranjang aktif. Guest dikenali lewat `session_id`.

### 4.10 `cart_items` — item keranjang

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `cart_id` | ObjectId | ref. `carts._id` |
| `product_id` | ObjectId | ref. `products._id` |
| `source_type` | string | `catalog` \| `builder` |
| `build_id` | string \| null | Grup sesi rakitan PC Builder |
| `build_name` | string \| null | Nama rakitan |
| `qty` | int | Jumlah |
| `price_snapshot` | float | Harga saat dimasukkan keranjang |

### 4.11 `addresses` — alamat

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `user_id` | ObjectId \| null | ref. `users._id` |
| `session_id` | string \| null | Untuk guest |
| `label` | string | Label (Rumah/Kantor) |
| `recipient` | string | Nama penerima |
| `phone` | string | No HP penerima |
| `address` | string | Alamat lengkap |
| `city` | string | Kota |
| `is_default` | bool | Alamat utama |

### 4.12 `orders` — pesanan

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `user_id` | ObjectId \| null | ref. `users._id` |
| `session_id` | string \| null | Untuk guest checkout |
| `order_number` | string | **Unik**, format `ORD-YYYYMMDD-XXXX` |
| `subtotal` | float | Subtotal barang |
| `shipping_fee` | float | Ongkir |
| `service_fee` | float | Biaya layanan (kartu kredit) |
| `discount_amount` | float | Total diskon |
| `promo_code` | string \| null | Kode promo terpakai |
| `total_amount` | float | Total bayar |
| `status` | string | Lihat §6 enum |
| `shipping_address` | string | Alamat kirim (teks gabungan) |
| `address_id` | ObjectId \| null | ref. `addresses._id` |
| `shipping_method` | string | `courier` \| `pickup` |
| `payment_method` | string | `bank_transfer` \| `qris` \| `credit_card` |
| `expired_at` | datetime | Batas waktu bayar |
| `stock_restored` | bool | Stok sudah dikembalikan |
| `created_at` | datetime | Waktu pesan |

### 4.13 `order_items` — item pesanan (snapshot)

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `order_id` | ObjectId | ref. `orders._id` |
| `product_id` | ObjectId | ref. `products._id` |
| `source_type` | string | `catalog` \| `builder` |
| `build_id` | string \| null | Grup rakitan |
| `build_name` | string \| null | Nama rakitan |
| `qty` | int | Jumlah |
| `price_snapshot` | float | Harga jual saat checkout |
| `hpp_snapshot` | float \| null | HPP saat transaksi (hidden) |
| `price_list_snapshot` | float \| null | Harga dasar sebelum diskon |

### 4.14 `payments` — pembayaran

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `order_id` | ObjectId | ref. `orders._id` |
| `payment_method` | string | `bank_transfer` \| `qris` \| `credit_card` |
| `gateway_provider` | string | `midtrans` \| `xendit` \| `manual` |
| `gateway_transaction_id` | string \| null | ID transaksi gateway, **unik** |
| `amount` | float | Nominal |
| `status` | string | Lihat §6 enum |
| `paid_at` | datetime \| null | Waktu lunas |
| `refunded_at` | datetime \| null | Waktu refund |
| `gateway_fee` | float \| null | Biaya gateway aktual |
| `snap_token` | string \| null | Token Snap Midtrans |
| `snap_redirect_url` | string \| null | URL redirect Snap |
| `va_number` | string \| null | Nomor Virtual Account |
| `qr_string` | string \| null | String QRIS |

### 4.15 `invoices` — invoice pembayaran

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `order_id` | ObjectId | ref. `orders._id`, **unik (1 invoice per pesanan)** |
| `order_number` | string | Denormalisasi nomor pesanan |
| `invoice_number` | string | **Unik**, format `INV-YYYYMMDD-XXXX` |
| `user_id` | ObjectId \| null | ref. `users._id` |
| `user_email` | string \| null | Email penerima invoice |
| `user_name` | string \| null | Nama pembeli |
| `amount` | float | Total bayar |
| `pdf_path` | string \| null | Path relatif PDF di storage lokal |
| `sent_at` | datetime \| null | Kapan email berhasil dikirim |
| `created_at` / `updated_at` | datetime | Timestamp |

### 4.16 `payment_logs` — log gateway

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `order_id` | ObjectId | ref. `orders._id` |
| `payment_id` | ObjectId \| null | ref. `payments._id` |
| `gateway_transaction_id` | string \| null | ID transaksi |
| `gateway_method` | string \| null | Metode dari gateway |
| `amount` | float | Nominal diterima |
| `gateway_status` | string | Status mentah dari gateway |
| `reconciled_status` | string | Status setelah rekonsiliasi |
| `received_at` | datetime | Waktu terima |
| `raw_payload` | object | Payload mentah (utk audit) |

### 4.17 `reviews` — ulasan

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `product_id` | ObjectId | ref. `products._id` |
| `user_id` | ObjectId | ref. `users._id` |
| `user_name` | string | Nama penulis (denormalisasi) |
| `rating` | int | 1–5 |
| `comment` | string | Isi ulasan |

> **Unique index** pada `(product_id, user_id)`: satu user satu ulasan per produk.

### 4.18 `settings` — pengaturan toko (key-value)

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `key` | string | **Unik** (mis. `store`) |
| `value` | object | Nilai pengaturan |

> Dokumen `key: store` berisi: `shipping_fee`, `qris_max_amount`, `payment_ttl_hours`,
> `credit_card_service_fee_percent`, `ppn_rate`, `pph_rate`, `gateway_fee_*`,
> `store_name`, `store_email`, `store_phone`, `store_address`.

### 4.19 `purchases` — pembelian stok

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `purchase_date` | datetime | Tanggal beli |
| `supplier` | string | Nama supplier |
| `invoice_number` | string \| null | No invoice |
| `notes` | string \| null | Catatan |
| `items` | array | **Embedded** rincian item (sku, qty, unit_cost, hpp_before/after) |
| `total_amount` | float | Subtotal harga beli |
| `total_qty` | int | Total qty |
| `tax_rate` | float \| null | PPN masukan (%) |
| `tax_included` | bool \| null | Harga sudah termasuk PPN |
| `tax_amount` | float \| null | Nilai PPN |
| `dpp_amount` | float \| null | Dasar pengenaan pajak |
| `grand_total` | float \| null | Total bayar termasuk PPN |
| `created_by` | ObjectId \| null | Pencatat |
| `created_by_name` | string \| null | Nama pencatat |

### 4.20 `operating_expenses` — biaya operasional

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `expense_date` | datetime | Tanggal beban |
| `category` | string | `sewa` \| `gaji` \| `listrik_internet` \| `iklan` \| `pengiriman` \| `administrasi` \| `lainnya` |
| `description` | string | Keterangan |
| `amount` | float | Nominal |
| `created_by` / `created_by_name` | string \| null | Pencatat |
| `updated_by` / `updated_by_name` | string \| null | Pengubah terakhir |

### 4.21 `finance_audit_logs` — jejak audit keuangan

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `action` | string | Jenis aksi (create/update/delete) |
| `entity_type` | string \| null | Entitas (expense/purchase/order/...) |
| `entity_id` | string \| null | ID entitas |
| `description` | string | Deskripsi |
| `amount` | float \| null | Nominal |
| `before` / `after` | object \| null | Nilai sebelum/sesudah |
| `user_id` / `user_name` / `user_role` | string \| null | Pelaku |

### 4.22 `period_closings` — tutup buku

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | ObjectId | PK |
| `period` | string | Format `YYYY-MM` |
| `period_start` / `period_end` | datetime | Rentang periode |
| `summary` | object | Snapshot ringkasan laporan |
| `notes` | string \| null | Catatan |
| `closed_by` / `closed_by_name` | string \| null | Penutup buku |
| `closed_at` | datetime | Waktu ditutup |

---

## 5. Contoh Sub-Dokumen `product.specs`

`specs` adalah **embedded document** (disimpan menyatu dengan produk, bukan collection
terpisah). Bentuknya bebas per kategori, contohnya:

```json
{
  "socket": "LGA1700",
  "form_factor": "ATX",
  "chipset": "B760",
  "ram_type": "DDR5",
  "ram_slots": 4,
  "wattage": 750,
  "tdp": 125,
  "max_gpu_length": 340,
  "capacity": "1TB",
  "speed": "7000MB/s"
}
```

Nilai ini dipakai PC Builder (`CompatibilityService`) untuk validasi kecocokan, misalnya:
- `socket` CPU harus sama dengan `socket` motherboard.
- `ram_type` motherboard harus sama dengan `ram_type` RAM.
- `wattage` PSU harus ≥ total TDP (`tdp`) komponen.
- `max_gpu_length` casing harus ≥ panjang GPU.

---

## 6. Nilai Enumerasi (Enum)

### Status pesanan (`orders.status`)
```
pending → processing → shipped → delivered
                       ↘ cancelled
                       ↘ refunded
```
Final: `delivered`, `cancelled`, `refunded` (tidak bisa diubah lagi).

### Status pembayaran (`payments.status`, `payment_logs.reconciled_status`)
```
pending | paid | failed | expired | refunded
```

### Role pengguna (`users.role`)
```
customer | admin | superadmin | keuangan
```

### Metode pembayaran (`orders.payment_method`)
```
bank_transfer | qris | credit_card
```

### Metode kirim (`orders.shipping_method`)
```
courier | pickup
```

### Sumber item (`cart_items.source_type`, `order_items.source_type`)
```
catalog | builder
```

### Tipe kategori (`categories.type`)
```
component | package | accessory
```

---

## 7. Index (dari file migration)

Index menjamin keunikan dan mempercepat query. Ditulis di `database/migrations/`.

| Collection | Index Unik | Index Biasa |
|---|---|---|
| `users` | `email`; `username` (partial); `api_token` (partial) | `role`, `created_at` |
| `products` | — | `category`, `brand`, `name`, `price`, `stock` |
| `categories` | `slug` | `name`, `type`, `is_active` |
| `brands` | `name` | `is_active` |
| `promotions` | — | `start_date`, `end_date`, `brands`, `is_active`, `product_ids`, `click_target_type` |
| `promo_codes` | `code` | `is_active`, `start_date`, `end_date`, `brands` |
| `carts` | — | `user_id`, `session_id`, `updated_at` |
| `cart_items` | — | `cart_id`, `product_id`, `build_id`, `source_type` |
| `addresses` | — | `[user_id, is_default]`, `[session_id, is_default]`, `created_at` |
| `orders` | `order_number` | `user_id`, `status`, `created_at`, `promo_code`, `address_id`, `expired_at`, `[status, expired_at]` |
| `order_items` | — | `order_id`, `product_id`, `build_id`, `source_type` |
| `payments` | `gateway_transaction_id` | `order_id`, `status`, `gateway_provider`, `paid_at`, `payment_method` |
| `invoices` | `invoice_number`; `order_id` | `user_id`, `created_at` |
| `payment_logs` | — | `order_id`, `payment_id`, `gateway_transaction_id`, `gateway_status`, `reconciled_status`, `received_at` |
| `reviews` | `[product_id, user_id]` | `product_id`, `user_id`, `rating`, `created_at` |
| `prebuilt_packages` | — | `tag` |
| `package_items` | — | `package_id`, `product_id` |
| `settings` | `key` | — |

> **Partial unique index** pada `username` dan `api_token`: hanya nilai bertipe string yang
> diindeks, sehingga banyak dokumen boleh tidak punya field itu (tidak error `E11000`
> duplicate key untuk nilai null).

---

## 8. Pola Desain NoSQL yang Dipakai

1. **Snapshot pattern** — `order_items` menyimpan `price_snapshot`, `hpp_snapshot`,
   `price_list_snapshot` agar harga historis tidak berubah meski produk sudah ganti
   harga. Hal yang sama pada `cart_items.price_snapshot`.

2. **Denormalization** —
   - `product.category` dan `product.brand` disimpan sebagai **string** (slug/nama),
     bukan referensi `_id`, supaya query katalog cepat tanpa `JOIN`.
   - `reviews.user_name` disalin dari `users.name` supaya daftar ulasan tidak perlu
     query ke `users`.
   - `orders` menyimpan `subtotal`, `shipping_fee`, `total_amount` agar total tidak
     perlu dihitung ulang.

3. **Embedded document** — `product.specs` (spesifikasi bebas) dan `purchase.items`
   (rincian beli) disimpan menyatu dengan dokumen induknya.

4. **Reference by `_id`** — relasi one-to-many yang butuh fleksibilitas (cart → items,
   order → items → payments) tetap disimpan terpisah dengan field id referensi.

5. **Key-value pattern** — `settings` menyimpan pengaturan toko sebagai dokumen
   `{key: "store", value: {...}}`, sehingga admin bisa mengubah nilai tanpa ubah kode.

6. **Idempotency & audit** — `payment_logs` menyimpan `raw_payload` mentah dari
   Midtrans dan `finance_audit_logs` menyimpan `before`/`after` untuk rekonsiliasi
   dan penelusuran.

---

## 9. Alasan Memilih MongoDB (NoSQL)

1. **Skema fleksibel** untuk `product.specs` — spesifikasi tiap kategori komponen
   (CPU, GPU, casing, dll.) sangat berbeda; sulit dipaksa jadi kolom SQL yang kaku.

2. **Dokumen alami** — produk, pesanan, dan paket adalah entitas yang secara alami
   berbentuk dokumen bertingkat (item di dalam order, komponen di dalam paket).

3. **Skala & kecepatan baca** katalog dengan index yang tepat.

4. **Idempotensi pembayaran** — log callback berbentuk dokumen fleksibel lebih mudah
   menyimpan `raw_payload` untuk audit.

5. Deployment di produksi memakai **MongoDB Atlas** (M0) karena platform cloud
   (Railway) tidak menyediakan filesystem persist untuk MongoDB lokal (lihat
   `DEPLOYMENT.md`).
