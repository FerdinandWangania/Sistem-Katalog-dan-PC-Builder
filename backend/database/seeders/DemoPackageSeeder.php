<?php

namespace Database\Seeders;

use App\Models\PackageItem;
use App\Models\PrebuiltPackage;
use App\Models\Product;
use Illuminate\Database\Seeder;

/**
 * Seed paket prebuilt demo (issue #77).
 *
 * Idempotent & non-destruktif: paket dicari/dibuat via updateOrCreate
 * berdasarkan nama; hanya item milik paket itu yang dibuat ulang (tidak
 * pernah truncate koleksi). Produk diambil dari katalog real (BLESSING).
 */
class DemoPackageSeeder extends Seeder
{
    public function run(): void
    {
        $this->makePackage(
            name: 'Gaming Beast — Intel Platform',
            tag: 'gaming',
            picks: [
                'cpu' => ['brand' => 'Intel'],
                'motherboard' => [],
                'ram' => [],
                'ssd' => [],
                'gpu' => [],
                'psu' => [],
                'case' => [],
            ],
        );

        $this->makePackage(
            name: 'Office Harian — Hemat & Senyap',
            tag: 'office',
            picks: [
                'cpu' => [],
                'motherboard' => [],
                'ram' => [],
                'ssd' => ['brand' => 'Samsung'],
                'psu' => [],
                'case' => [],
            ],
        );

        $this->makePackage(
            name: 'Content Creator — AMD Platform',
            tag: 'workstation',
            picks: [
                'cpu' => ['brand' => 'AMD'],
                'motherboard' => [],
                'ram' => [],
                'ssd' => ['brand' => 'Samsung'],
                'gpu' => [],
                'psu' => [],
                'case' => [],
            ],
        );

        $this->call(PackageImageSeeder::class);

        $this->command->info('✓ Paket prebuilt demo berhasil di-seed (idempotent).');
    }

    /**
     * @param  array<string, array{brand?: string}>  $picks
     */
    private function makePackage(string $name, string $tag, array $picks): void
    {
        $products = [];

        foreach ($picks as $category => $filter) {
            $query = Product::where('category', $category)->where('stock', '>', 0);

            if (! empty($filter['brand'])) {
                $brand = $filter['brand'];
                $branded = (clone $query)->where('brand', $brand)->orderBy('price')->first();
                $products[] = $branded ?? $query->orderBy('price')->first();
            } else {
                $products[] = $query->orderBy('price')->first();
            }
        }

        $products = array_values(array_filter($products));

        if (count($products) < 4) {
            $this->command->warn("! Paket '{$name}' dilewati: komponen tersedia < 4.");

            return;
        }

        $total = 0.0;
        foreach ($products as $product) {
            $total += (float) $product->price;
        }

        $package = PrebuiltPackage::updateOrCreate(
            ['name' => $name],
            ['tag' => $tag, 'total_price' => $total, 'is_active' => true],
        );

        // Buat ulang hanya item milik paket ini (tanpa truncate koleksi).
        PackageItem::where('package_id', (string) $package->_id)->delete();

        foreach ($products as $product) {
            PackageItem::create([
                'package_id' => $package->_id,
                'product_id' => $product->_id,
                'qty' => 1,
            ]);
        }
    }
}
