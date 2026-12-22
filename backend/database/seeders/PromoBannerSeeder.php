<?php

namespace Database\Seeders;

use App\Models\Promotion;
use Illuminate\Database\Seeder;

/**
 * Pasang banner promo sesuai judul promo (banner 1000x1000 di public/banners).
 *
 * Idempotent & non-destruktif: hanya mengganti `banner_image` pada promo yang
 * judulnya terdaftar; diskon, periode, target, dan status aktif tidak diubah.
 *
 * Jalankan: php artisan db:seed --class=PromoBannerSeeder
 */
class PromoBannerSeeder extends Seeder
{
    /**
     * @var array<string, string>
     */
    public const BANNERS = [
        'Promo Harbolnas NVIDIA' => '/banners/promo-harbolnas-nvidia.svg',
        'Diskon Akhir Tahun Intel & Corsair' => '/banners/promo-diskon-akhir-tahun-intel-corsair.svg',
        'Promo Harbolnas ASUS' => '/banners/promo-harbolnas-asus.svg',
        'Flash Sale Samsung SSD' => '/banners/promo-flash-sale-samsung-ssd.svg',
        'Diskon Akhir Tahun MSI & Corsair' => '/banners/promo-diskon-akhir-tahun-msi-corsair.svg',
    ];

    public function run(): void
    {
        $updated = 0;
        $unchanged = 0;
        $missingTitles = [];

        foreach (self::BANNERS as $title => $banner) {
            if (! is_file(public_path(ltrim($banner, '/')))) {
                $this->command?->warn("! File banner tidak ditemukan: {$banner}");

                continue;
            }

            $promotions = Promotion::where('title', $title)->get();

            if ($promotions->isEmpty()) {
                $missingTitles[] = $title;

                continue;
            }

            foreach ($promotions as $promotion) {
                if ($promotion->banner_image === $banner) {
                    $unchanged++;

                    continue;
                }

                $promotion->banner_image = $banner;
                $promotion->save();
                $updated++;
            }
        }

        $this->command?->info(
            "✓ {$updated} banner promo disesuaikan dengan judul, {$unchanged} sudah sama."
        );

        if ($missingTitles !== []) {
            $this->command?->warn('! Judul promo tidak ditemukan: '.implode(', ', $missingTitles));
        }
    }
}
