#!/bin/sh
set -e

# Railway memberi port lewat $PORT; default 8080 untuk lokal.
PORT="${PORT:-8080}"

# Filesystem Railway ephemeral kecuali volume dipasang di /app/storage.
# Pastikan folder runtime selalu ada sebelum Laravel menulis.
mkdir -p \
    storage/app/public \
    storage/framework/cache \
    storage/framework/sessions \
    storage/framework/views \
    storage/logs \
    bootstrap/cache

# APP_KEY wajib dan harus konsisten antar deploy. Gagal cepat lebih aman daripada
# membuat key acak baru yang membatalkan sesi/TOKEN terenkripsi tiap restart.
if [ -z "${APP_KEY:-}" ]; then
    echo "ERROR: APP_KEY belum di-set di environment Railway." >&2
    echo "Jalankan lokal: php artisan key:generate --show, lalu salin hasilnya ke variabel APP_KEY." >&2
    exit 1
fi

# Symlink public/storage -> storage/app/public agar gambar upload bisa diakses.
php artisan storage:link || true

# Cache konfigurasi/route/view. Jalankan setelah env final.
php artisan config:cache
php artisan route:cache
php artisan view:cache

# Migrasi index MongoDB. Aman diulang karena tercatat di koleksi `migrations`.
php artisan migrate --force || echo "PERINGATAN: migrate gagal, lanjut start server." >&2

exec php artisan serve --host=0.0.0.0 --port="$PORT"
