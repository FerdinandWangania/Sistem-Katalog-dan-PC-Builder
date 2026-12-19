<?php

namespace Database\Seeders;

use App\Models\PromoCode;
use Illuminate\Database\Seeder;

/**
 * Seed kode promo demo (issue #77).
 *
 * Idempotent & non-destruktif: kode dicari/dibuat via updateOrCreate
 * berdasarkan code. Brand disesuaikan dengan dataset real (BLESSING).
 */
class DemoPromoCodeSeeder extends Seeder
{
    public function run(): void
    {
        $codes = [
            [
                'code' => 'HARBOLNAS10',
                'discount_percentage' => 10.0,
                'brands' => null,
                'min_subtotal' => 0,
                'start_date' => now()->subDays(2),
                'end_date' => now()->addDays(30),
                'is_active' => true,
            ],
            [
                'code' => 'GAMING15',
                'discount_percentage' => 15.0,
                'brands' => ['ASUS', 'AMD', 'Intel'],
                'min_subtotal' => 5_000_000,
                'start_date' => now()->subDay(),
                'end_date' => now()->addDays(14),
                'is_active' => true,
            ],
        ];

        foreach ($codes as $code) {
            PromoCode::updateOrCreate(
                ['code' => $code['code']],
                $code,
            );
        }

        $this->command->info('✓ '.count($codes).' kode promo demo berhasil di-seed (idempotent).');
    }
}
