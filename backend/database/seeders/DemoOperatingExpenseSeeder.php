<?php

namespace Database\Seeders;

use App\Models\OperatingExpense;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;

/**
 * Seed biaya operasional demo untuk bulan berjalan.
 *
 * Idempotent & non-destruktif: data dikenali dari `description` demo, lalu
 * tanggalnya disegarkan ke bulan berjalan (mengikuti pola DemoPromotionSeeder).
 *
 * Jalankan: php artisan db:seed --class=DemoOperatingExpenseSeeder
 */
class DemoOperatingExpenseSeeder extends Seeder
{
    /**
     * @var list<array{description: string, category: string, amount: int, day: int}>
     */
    public const EXPENSES = [
        [
            'description' => 'Sewa tempat usaha bulanan',
            'category' => 'sewa',
            'amount' => 1_250_000,
            'day' => 1,
        ],
        [
            'description' => 'Gaji staf toko dan teknisi',
            'category' => 'gaji',
            'amount' => 3_800_000,
            'day' => 1,
        ],
        [
            'description' => 'Tagihan listrik dan internet',
            'category' => 'listrik_internet',
            'amount' => 450_000,
            'day' => 3,
        ],
        [
            'description' => 'Iklan marketplace dan media sosial',
            'category' => 'iklan',
            'amount' => 600_000,
            'day' => 5,
        ],
        [
            'description' => 'Ongkos kirim dan kemasan',
            'category' => 'pengiriman',
            'amount' => 275_000,
            'day' => 8,
        ],
        [
            'description' => 'Biaya administrasi bank',
            'category' => 'administrasi',
            'amount' => 125_000,
            'day' => 10,
        ],
        [
            'description' => 'Perawatan perangkat toko',
            'category' => 'lainnya',
            'amount' => 150_000,
            'day' => 12,
        ],
    ];

    public function run(): void
    {
        $created = 0;
        $updated = 0;

        foreach (self::EXPENSES as $expense) {
            $existing = OperatingExpense::where('description', $expense['description'])->first();
            $payload = [
                'expense_date' => $this->dateForDay($expense['day']),
                'category' => $expense['category'],
                'amount' => (float) $expense['amount'],
                'created_by_name' => $existing?->created_by_name ?: 'Seeder Demo',
            ];

            if ($existing) {
                $existing->update($payload);
                $updated++;

                continue;
            }

            OperatingExpense::create(array_merge($payload, [
                'description' => $expense['description'],
            ]));
            $created++;
        }

        $this->command?->info(
            "✓ {$created} biaya operasional demo dibuat, {$updated} sudah ada (disinkronkan)."
        );
    }

    private function dateForDay(int $day): Carbon
    {
        $day = max(1, min($day, now()->day));

        return now()->startOfMonth()->addDays($day - 1)->startOfDay();
    }
}
