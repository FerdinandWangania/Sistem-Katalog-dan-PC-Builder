<?php

namespace Database\Seeders;

use App\Models\Product;
use Illuminate\Database\Seeder;

/**
 * Isi HPP produk yang belum ada: 10% lebih murah dari harga jual
 * (HPP = 90% harga jual).
 *
 * Idempotent & non-destruktif: hanya mengisi `hpp` yang null/kosong, HPP yang
 * sudah diisi admin tidak ditimpa. Jalankan untuk melengkapi data lama:
 *   php artisan db:seed --class=ProductHppSeeder
 */
class ProductHppSeeder extends Seeder
{
    public const HPP_RATE = 0.9;

    public static function calculateHpp(float $price): float
    {
        return round($price * self::HPP_RATE, 2);
    }

    public function run(): void
    {
        $alreadyFilled = Product::whereNotNull('hpp')->count();
        $filled = 0;
        $skipped = 0;

        $products = Product::whereNull('hpp')->get(['_id', 'price', 'hpp']);

        foreach ($products as $product) {
            $price = (float) $product->price;

            if ($price <= 0) {
                $skipped++;

                continue;
            }

            $product->hpp = self::calculateHpp($price);
            $product->save();
            $filled++;
        }

        $this->command?->info(
            "✓ {$filled} produk diisi HPP (90% harga jual), {$alreadyFilled} sudah punya HPP, {$skipped} dilewati (harga tidak valid)."
        );
    }
}
