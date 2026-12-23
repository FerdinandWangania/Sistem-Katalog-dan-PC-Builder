FROM php:8.4-apache

ENV APACHE_DOCUMENT_ROOT=/var/www/html/public
ENV PORT=8080

# Ekstensi PHP untuk Laravel + MongoDB (driver mongodb) + ekstensi pendukung.
RUN apt-get update && apt-get install -y --no-install-recommends \
        autoconf \
        ca-certificates \
        curl \
        g++ \
        git \
        libcurl4-openssl-dev \
        libfreetype6-dev \
        libicu-dev \
        libjpeg62-turbo-dev \
        libonig-dev \
        libpng-dev \
        libssl-dev \
        libzip-dev \
        make \
        pkg-config \
        unzip \
    && docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install -j"$(nproc)" bcmath curl gd intl mbstring zip \
    && pecl install mongodb \
    && docker-php-ext-enable mongodb \
    && a2enmod rewrite headers \
    && sed -ri -e "s!/var/www/html!${APACHE_DOCUMENT_ROOT}!g" /etc/apache2/sites-available/*.conf \
    && sed -ri -e "s!/var/www/!${APACHE_DOCUMENT_ROOT}!g" /etc/apache2/apache2.conf /etc/apache2/conf-available/*.conf \
    && sed -ri "s/AllowOverride None/AllowOverride All/g" /etc/apache2/apache2.conf \
    && rm -rf /var/lib/apt/lists/* /tmp/pear

# Batas upload (produk/banner maks 5 MB, avatar maks 2 MB) dan opcache produksi.
RUN printf '%s\n' \
        'upload_max_filesize=8M' \
        'post_max_size=10M' \
        'memory_limit=256M' \
        'max_execution_time=60' \
        'expose_php=Off' \
        'opcache.enable=1' \
        'opcache.memory_consumption=128' \
        'opcache.validate_timestamps=0' \
        > /usr/local/etc/php/conf.d/zz-buildwise.ini

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

# Install dependency produksi lebih dulu agar layer cache Composer efektif.
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --no-progress --prefer-dist --no-scripts --optimize-autoloader

COPY . .
RUN composer dump-autoload --no-dev --optimize --no-scripts \
    && mkdir -p storage/app/public/uploads storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && rm -f bootstrap/cache/*.php \
    && chown -R www-data:www-data storage bootstrap/cache

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 8080

ENTRYPOINT ["docker-entrypoint.sh"]
