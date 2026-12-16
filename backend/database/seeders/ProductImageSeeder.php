<?php

namespace Database\Seeders;

use App\Models\Product;
use Illuminate\Database\Seeder;

/**
 * Backfill foto katalog per kategori (issue #76).
 *
 * Idempotent & non-destruktif: hanya mengisi `image` yang kosong, tidak
 * pernah truncate/delete/insert produk. Aman dijalankan berulang dan aman
 * di database yang sudah berisi order.
 */
class ProductImageSeeder extends Seeder
{
    /**
     * @var array<string, string>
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
        $filled = 0;
        $already = 0;

        Product::chunk(500, function ($products) use (&$filled, &$already): void {
            foreach ($products as $product) {
                if (is_string($product->image) && trim($product->image) !== '') {
                    $already++;

                    continue;
                }

                $category = (string) ($product->category ?? '');
                $product->image = self::IMAGE_BY_CATEGORY[$category] ?? self::FALLBACK_IMAGE;
                $product->save();
                $filled++;
            }
        });

        $this->command->info("✓ {$filled} produk diisi foto, {$already} sudah berfoto (tidak diubah).");
    }
}
