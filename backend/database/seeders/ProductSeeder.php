<?php

namespace Database\Seeders;

use App\Models\Product;
use App\Support\PcSpecs;
use App\Support\ProductSpecBackfill;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;

class ProductSeeder extends Seeder
{
    /**
     * Foto katalog per kategori (file lokal di frontend/public/products).
     * Seeder hanya menempel path; admin bisa menimpa lewat POST /api/uploads
     * + PUT /api/products/{id} untuk foto produk asli.
     */
    public const IMAGE_BY_CATEGORY = [
        'cpu' => '/products/cpu.svg',
        'motherboard' => '/products/motherboard.svg',
        'ram' => '/products/ram.svg',
        'ssd' => '/products/ssd.svg',
        'ssd_external' => '/products/ssd_external.svg',
        'gpu' => '/products/gpu.svg',
        'case' => '/products/case.svg',
        'psu' => '/products/psu.svg',
        'cooler' => '/products/cooler.svg',
        'harddisk' => '/products/harddisk.svg',
        'case_fan' => '/products/case_fan.svg',
        'thermal_paste' => '/products/thermal_paste.svg',
        'operating_system' => '/products/operating_system.svg',
        'sound_card' => '/products/sound_card.svg',
        'network_card' => '/products/network_card.svg',
        'capture_card' => '/products/capture_card.svg',
        'mouse' => '/products/mouse.svg',
        'mousepad' => '/products/mousepad.svg',
        'keyboard' => '/products/keyboard.svg',
        'monitor' => '/products/monitor.svg',
    ];

    public const FALLBACK_IMAGE = '/products/default.svg';

    public function run(): void
    {
        Product::truncate();

        $path = database_path('blessing_products.json');

        if (! is_file($path)) {
            $this->command->error("Dataset produk tidak ditemukan: {$path}");

            return;
        }

        $contents = file_get_contents($path);

        if ($contents === false) {
            $this->command->error("Dataset produk tidak bisa dibaca: {$path}");

            return;
        }

        $payload = json_decode($contents, true, 512, JSON_THROW_ON_ERROR);
        $products = $payload['products'] ?? [];
        $now = Carbon::now();
        $total = 0;
        $enriched = 0;

        foreach (array_chunk($products, 200) as $chunk) {
            $rows = [];

            foreach ($chunk as $product) {
                // Opsi 2 (#36): lengkapi TDP (gpu/cpu) & max_gpu (case) model populer.
                // Tidak pernah menimpa specs yang sudah ada di dataset.
                $specs = PcSpecs::enrich(
                    (string) ($product['category'] ?? ''),
                    (string) ($product['name'] ?? ''),
                    $product['specs'] ?? [],
                );

                if (($specs['tdp'] ?? null) !== null || ($specs['max_gpu_length'] ?? null) !== null) {
                    $enriched++;
                }

                $category = (string) ($product['category'] ?? '');

                $rows[] = [
                    'category' => $product['category'],
                    'brand' => $product['brand'],
                    'name' => $product['name'],
                    'sku' => $product['sku'] !== '' ? $product['sku'] : null,
                    'price' => (float) $product['price'],
                    'discount_price' => 0.0,
                    'hpp' => ProductHppSeeder::calculateHpp((float) $product['price']),
                    'stock' => (int) ($product['stock'] ?? 10),
                    'image' => self::IMAGE_BY_CATEGORY[$category] ?? self::FALLBACK_IMAGE,
                    'badge' => null,
                    'rating' => 0.0,
                    'review_count' => 0,
                    'specs' => $specs,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }

            Product::insert($rows);
            $total += count($rows);
        }

        $this->command->info('✓ '.$total.' produk berhasil di-seed dari dataset BLESSING.');
        $this->command->info('✓ '.$enriched.' produk diperkaya TDP/max_gpu dari pc_specs.json.');

        $specReport = ProductSpecBackfill::apply(false);
        $backfilled = count(array_filter($specReport, fn (array $row): bool => $row['applied'] === true));
        $this->command->info('✓ '.$backfilled.' produk dilengkapi spec wajib (form factor, chipset, wattage).');
    }
}
