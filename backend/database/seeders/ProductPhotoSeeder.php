<?php

namespace Database\Seeders;

use App\Models\Product;
use Illuminate\Database\Seeder;

/**
 * Ganti placeholder SVG kategori dengan foto produk asli hasil kurasi web.
 *
 * Idempotent & non-destruktif: hanya mengganti `image` yang kosong atau masih
 * berupa placeholder `/products/*.svg`. Foto upload admin (`/storage/uploads/...`)
 * dan foto kustom lain tidak disentuh. Manifest: database/product_photos.json.
 */
class ProductPhotoSeeder extends Seeder
{
    public function run(): void
    {
        $path = database_path('product_photos.json');

        if (! is_file($path)) {
            $this->command?->error("Manifest foto produk tidak ditemukan: {$path}");

            return;
        }

        $contents = file_get_contents($path);

        if ($contents === false) {
            $this->command?->error("Manifest foto produk tidak bisa dibaca: {$path}");

            return;
        }

        $payload = json_decode($contents, true, 512, JSON_THROW_ON_ERROR);
        $photos = $payload['photos'] ?? [];

        $updated = 0;
        $unchanged = 0;
        $skipped = 0;
        $notFound = [];
        $missingAssets = [];

        foreach (array_chunk($photos, 200, true) as $chunk) {
            $skus = array_map(static fn ($sku): string => (string) $sku, array_keys($chunk));

            $products = Product::whereIn('sku', $skus)
                ->get()
                ->keyBy(static fn (Product $product): string => (string) $product->sku);

            foreach ($chunk as $sku => $photo) {
                $sku = (string) $sku;
                $imagePath = trim((string) ($photo['path'] ?? ''));

                if ($imagePath === '' || ! is_file(public_path(ltrim($imagePath, '/')))) {
                    $missingAssets[] = $sku;

                    continue;
                }

                /** @var Product|null $product */
                $product = $products->get($sku);

                if (! $product) {
                    $notFound[] = $sku;

                    continue;
                }

                $current = is_string($product->image) ? trim($product->image) : '';

                if ($current === $imagePath) {
                    $unchanged++;

                    continue;
                }

                if ($current !== '' && ! self::isCategoryPlaceholder($current)) {
                    $skipped++;

                    continue;
                }

                $product->image = $imagePath;
                $product->save();
                $updated++;
            }
        }

        $this->command?->info("✓ {$updated} produk diganti ke foto asli, {$unchanged} sudah memakai foto yang sama, {$skipped} dilewati (foto kustom/upload admin).");

        if ($missingAssets !== []) {
            $this->command?->warn('! Aset foto tidak ditemukan untuk SKU: '.implode(', ', $missingAssets));
        }

        if ($notFound !== []) {
            $this->command?->warn('! Produk tidak ditemukan untuk SKU: '.implode(', ', $notFound));
        }
    }

    private static function isCategoryPlaceholder(string $image): bool
    {
        return str_starts_with($image, '/products/')
            && str_ends_with(strtolower($image), '.svg');
    }
}
