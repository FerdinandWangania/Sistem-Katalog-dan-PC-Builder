# BuildWise Design Direction

Berlaku untuk storefront buyer dan panel admin. Sumber token: `frontend/src/styles/tokens.css`.

## Design Read

Beranda adalah storefront PC untuk pembeli teknis dan perakit pemula, dengan bahasa visual ungu lilac yang tenang, rapi, dan sedikit teknis.

Dial: ENERGY 2 / RHYTHM 2 / MOTION 1.

- ENERGY 2: hero boleh tegas, tetapi isi lain tetap tenang dan mudah dipindai.
- RHYTHM 2: hero split, grid kategori, kartu paket, strip layanan, dan grid komponen boleh berbeda komposisi tanpa menjadi eksperimen.
- MOTION 1: hanya hover, focus, dan transisi warna. Tidak ada animasi masuk otomatis atau loop.

## Alasan keputusan

- Ungu `#7c4ff0` dipakai sebagai aksen brand di hero dan aksi utama. Ikon sekunder memakai `ink` atau `secondary` agar aksen tidak kehilangan fungsi.
- Tombol berbentuk pill karena permintaan pemilik produk. Kartu memakai radius 20 sampai 28px, input mengikuti pill, sehingga hierarki bentuk tetap terlihat.
- Plus Jakarta Sans dipakai untuk nada ramah dan rapi, bukan font default agen.
- Lucide dipakai karena aturan `frontend/AGENTS.md`. Ikon harus relevan dengan isi, bukan dekorasi.
- Hero tidak memakai badge eyebrow, pola grid, atau ikon Sparkles. Headline dan CTA sudah menjadi focal point.
- Hero memakai Vanta NET: jaringan titik dan garis bergerak di atas dasar ink, dengan tint ungu brand dan scrim gelap di kiri agar teks putih tetap terbaca. Saat pengguna meminta reduced motion, latar jatuh ke gradient statis.
- Search desktop berada tepat di atas grid kategori agar dekat dengan titik discovery. Navbar kanan hanya memuat menu utama, keranjang, dan aksi akun.
- Mark logo memakai SVG sebagai mask dengan `currentColor`, sehingga warnanya bisa mengikuti permukaan. Lockup penuh dengan teks putih dipakai hanya di hero gelap. Warna ungu di kedua aset disamakan dengan primary brand.
- Strip layanan menampilkan fitur yang bisa diverifikasi: cek kompatibilitas, paket rakitan, jumlah komponen dari API, dan email kontak. Klaim garansi, pengiriman, dan cicilan tidak ditampilkan tanpa halaman kebijakan.
- Tidak ada sosial media di footer sampai URL resmi tersedia. Footer hanya memuat tujuan yang benar-benar ada.
- Empty state menyebut penyebab dan langkah berikutnya. Loading state memakai skeleton dengan teks untuk pembaca layar.
- Semua target sentuh minimal 44px. Fokus keyboard selalu terlihat. Tombol aktif memakai `cursor: pointer`.

## Batasan

- Jangan memakai em dash di copy.
- Jangan menambah angka atau klaim tanpa sumber.
- Jangan memakai gradient biru ke ungu, grid dekoratif, atau badge eyebrow di atas H1.
- Jangan mengubah alur, rute, atau API tanpa izin.
