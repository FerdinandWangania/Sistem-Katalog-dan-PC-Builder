<?php

namespace Database\Seeders;

use App\Models\Product;
use App\Models\Purchase;
use App\Services\PurchaseService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Throwable;

/**
 * Seed pembelian demo untuk mengisi riwayat pembelian dan HPP aktual.
 *
 * Idempotent: pembelian dikenali dari `invoice_number`. Pada run pertama,
 * stok produk bertambah dan HPP dihitung ulang lewat PurchaseService (rata-rata
 * bergerak). Run berikutnya tidak menambah stok lagi; hanya menyegarkan
 * supplier, tanggal (bulan berjalan), dan catatan.
 *
 * Jalankan: php artisan db:seed --class=DemoPurchaseSeeder
 */
class DemoPurchaseSeeder extends Seeder
{
    /**
     * SKU mengikuti dataset BLESSING (database/blessing_products.json).
     *
     * @var list<array{
     *     supplier: string,
     *     invoice_number: string,
     *     day: int,
     *     notes: string,
     *     items: list<array{sku: string, qty: int, unit_cost: int}>
     * }>
     */
    public const PURCHASES = [
        [
            'supplier' => 'PT Sumber Komputer Nusantara',
            'invoice_number' => 'DEMO-PO-001',
            'day' => 2,
            'notes' => 'Pembelian komponen inti batch awal',
            'items' => [
                ['sku' => '05275', 'qty' => 5, 'unit_cost' => 920_000],
                ['sku' => '28396', 'qty' => 6, 'unit_cost' => 645_000],
                ['sku' => '05507', 'qty' => 10, 'unit_cost' => 500_000],
                ['sku' => '20113', 'qty' => 12, 'unit_cost' => 218_000],
            ],
        ],
        [
            'supplier' => 'CV Mitra Periferal Jaya',
            'invoice_number' => 'DEMO-PO-002',
            'day' => 7,
            'notes' => 'Pembelian VGA, SSD, dan monitor',
            'items' => [
                ['sku' => '05529', 'qty' => 4, 'unit_cost' => 640_000],
                ['sku' => '02943', 'qty' => 8, 'unit_cost' => 405_000],
                ['sku' => '30017', 'qty' => 5, 'unit_cost' => 470_000],
            ],
        ],
        [
            'supplier' => 'Toko Aksesoris Mandiri',
            'invoice_number' => 'DEMO-PO-003',
            'day' => 12,
            'notes' => 'Pembelian casing dan aksesori',
            'items' => [
                ['sku' => '29941', 'qty' => 8, 'unit_cost' => 268_000],
                ['sku' => '12117', 'qty' => 24, 'unit_cost' => 41_500],
                ['sku' => '26887', 'qty' => 30, 'unit_cost' => 20_500],
            ],
        ],
    ];

    public function run(): void
    {
        $service = app(PurchaseService::class);
        $skus = collect(self::PURCHASES)
            ->flatMap(static fn (array $purchase): array => array_column($purchase['items'], 'sku'))
            ->unique()
            ->values()
            ->all();

        $bySku = Product::whereIn('sku', $skus)
            ->get()
            ->keyBy(static fn (Product $product): string => (string) $product->sku);

        $created = 0;
        $updated = 0;
        $skipped = 0;
        $missing = [];

        foreach (self::PURCHASES as $definition) {
            $date = $this->dateForDay($definition['day']);
            $existing = Purchase::where('invoice_number', $definition['invoice_number'])->first();

            if ($existing) {
                $existing->update([
                    'supplier' => $definition['supplier'],
                    'purchase_date' => $date,
                    'notes' => $definition['notes'],
                ]);
                $updated++;

                continue;
            }

            $items = [];
            $products = collect();

            foreach ($definition['items'] as $line) {
                /** @var Product|null $product */
                $product = $bySku->get($line['sku']);

                if (! $product) {
                    $missing[] = $line['sku'];

                    continue;
                }

                $items[] = [
                    'product_id' => (string) $product->_id,
                    'qty' => $line['qty'],
                    'unit_cost' => $line['unit_cost'],
                ];
                $products->put((string) $product->_id, $product);
            }

            if ($items === []) {
                $skipped++;

                continue;
            }

            try {
                $purchase = $service->record(
                    supplier: $definition['supplier'],
                    invoiceNumber: $definition['invoice_number'],
                    purchaseDate: $date,
                    items: $items,
                    products: $products,
                    notes: $definition['notes'],
                );
                $purchase->update(['created_by_name' => 'Seeder Demo']);
                $created++;
            } catch (Throwable $exception) {
                report($exception);
                $skipped++;
            }
        }

        $this->command?->info(
            "✓ {$created} pembelian demo dibuat, {$updated} sudah ada (disinkronkan), {$skipped} dilewati."
        );

        if ($missing !== []) {
            $this->command?->warn('! SKU tidak ditemukan untuk pembelian demo: '.implode(', ', array_unique($missing)));
        }
    }

    private function dateForDay(int $day): Carbon
    {
        $day = max(1, min($day, now()->day));

        return now()->startOfMonth()->addDays($day - 1)->startOfDay();
    }
}
