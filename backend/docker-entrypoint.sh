#!/bin/sh
set -e

cd /var/www/html

# Railway dapat memuat lebih dari satu MPM saat runtime pada image php:*-apache.
# mod_php membutuhkan prefork, jadi matikan MPM lain sebelum Apache dijalankan.
a2dismod mpm_event mpm_worker >/dev/null 2>&1 || true
rm -f /etc/apache2/mods-enabled/mpm_event.* /etc/apache2/mods-enabled/mpm_worker.*
a2enmod mpm_prefork >/dev/null 2>&1 || true

# Platform seperti Railway/Render mengisi PORT; default 8080.
PORT="${PORT:-8080}"
sed -ri "s/Listen 80/Listen ${PORT}/g" /etc/apache2/ports.conf
sed -ri "s/:80>/:${PORT}>/g" /etc/apache2/sites-available/000-default.conf

mkdir -p \
    storage/app/public/uploads \
    storage/framework/cache/data \
    storage/framework/sessions \
    storage/framework/views \
    storage/logs \
    bootstrap/cache
chown -R www-data:www-data storage bootstrap/cache
chmod -R ug+rwX storage bootstrap/cache

# Tautan storage publik agar file upload admin/avatar bisa diakses lewat /storage.
rm -rf public/storage
php artisan storage:link >/dev/null 2>&1 || ln -sfn /var/www/html/storage/app/public /var/www/html/public/storage

if [ -z "$APP_KEY" ]; then
    echo "PERINGATAN: APP_KEY belum di-set. Isi APP_KEY (base64:...) di environment." >&2
fi

if [ -z "$JWT_SECRET" ]; then
    echo "PERINGATAN: JWT_SECRET belum di-set. Disarankan mengisi JWT_SECRET acak minimal 32 karakter." >&2
fi

# Env sudah tersedia saat container start, jadi manifest package & config cache dibuat di sini.
php artisan package:discover --ansi >/dev/null 2>&1 || true
php artisan config:cache >/dev/null 2>&1 || true

# Migrasi indexes MongoDB (idempotent). Seeding awal dilakukan manual sekali setelah deploy.
if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
    if [ -n "$MONGODB_URI" ]; then
        php artisan migrate --force --database=mongodb || echo "PERINGATAN: migrasi MongoDB gagal; cek MONGODB_URI." >&2
    else
        echo "PERINGATAN: MONGODB_URI belum di-set; migrasi dilewati." >&2
    fi
fi

exec apache2-foreground
