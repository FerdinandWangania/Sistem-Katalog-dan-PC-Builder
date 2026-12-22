<?php

namespace Database\Seeders;

use App\Models\Promotion;
use Illuminate\Database\Seeder;

/**
 * Seed promo demo dengan banner lokal (issue #77).
 *
 * Idempotent & non-destruktif: promo dicari/dibuat via updateOrCreate
 * berdasarkan title. Banner memakai SVG lokal (offline-safe), brand
 * disesuaikan dengan dataset real (BLESSING).
 */
class DemoPromotionSeeder extends Seeder
{
    public function run(): void
    {
        $promos = [
            [
                'title' => 'Promo Harbolnas ASUS',
                'banner_image' => '/banners/promo-harbolnas-asus.svg',
                'click_target_type' => 'brand',
                'click_target_value' => 'ASUS',
                'brands' => ['ASUS'],
                'product_ids' => [],
                'excluded_product_ids' => [],
                'override_manual_discount' => true,
                'discount_percentage' => 10.0,
                'start_date' => now()->subDays(2),
                'end_date' => now()->addDays(5),
                'is_active' => true,
            ],
            [
                'title' => 'Diskon Akhir Tahun MSI & Corsair',
                'banner_image' => '/banners/promo-diskon-akhir-tahun-msi-corsair.svg',
                'click_target_type' => 'brand',
                'click_target_value' => 'MSI',
                'brands' => ['MSI', 'Corsair'],
                'product_ids' => [],
                'excluded_product_ids' => [],
                'override_manual_discount' => true,
                'discount_percentage' => 15.0,
                'start_date' => now()->subDay(),
                'end_date' => now()->addDays(10),
                'is_active' => true,
            ],
            [
                'title' => 'Flash Sale Samsung SSD',
                'banner_image' => '/banners/promo-flash-sale-samsung-ssd.svg',
                'click_target_type' => 'category',
                'click_target_value' => 'ssd',
                'brands' => ['Samsung'],
                'product_ids' => [],
                'excluded_product_ids' => [],
                'override_manual_discount' => true,
                'discount_percentage' => 20.0,
                'start_date' => now()->subDay(),
                'end_date' => now()->addDays(4),
                'is_active' => true,
            ],
        ];

        foreach ($promos as $promo) {
            Promotion::updateOrCreate(
                ['title' => $promo['title']],
                $promo,
            );
        }

        $this->command->info('✓ '.count($promos).' promosi demo berhasil di-seed (idempotent).');
    }
}
