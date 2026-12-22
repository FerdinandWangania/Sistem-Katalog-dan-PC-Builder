<?php

namespace Database\Seeders;

use App\Models\OrderItem;
use App\Models\Product;
use Illuminate\Database\Seeder;

/**
 * Lengkapi `hpp_snapshot` pada item order lama yang dibuat sebelum HPP produk
 * tersedia. Nilai diambil dari HPP produk saat ini; snapshot yang sudah terisi
 * tidak ditimpa (idempotent).
 *
 * Jalankan setelah ProductHppSeeder:
 *   php artisan db:seed --class=OrderItemHppSnapshotSeeder
 */
class OrderItemHppSnapshotSeeder extends Seeder
{
    public function run(): void
    {
        $alreadyFilled = OrderItem::whereNotNull('hpp_snapshot')->count();
        $items = OrderItem::whereNull('hpp_snapshot')->get(['_id', 'product_id', 'hpp_snapshot']);

        $productIds = $items->pluck('product_id')
            ->filter()
            ->map(static fn ($id): string => (string) $id)
            ->unique()
            ->values();

        $products = Product::whereIn('_id', $productIds)
            ->get(['_id', 'hpp'])
            ->keyBy(static fn (Product $product): string => (string) $product->_id);

        $updated = 0;
        $skipped = 0;

        foreach ($items as $item) {
            $hpp = $products->get((string) $item->product_id)?->hpp;

            if ($hpp === null) {
                $skipped++;

                continue;
            }

            $item->hpp_snapshot = (float) $hpp;
            $item->save();
            $updated++;
        }

        $this->command?->info(
            "✓ {$updated} item order diisi HPP snapshot, {$alreadyFilled} sudah punya HPP snapshot, {$skipped} dilewati (produk/HPP tidak ditemukan)."
        );
    }
}
