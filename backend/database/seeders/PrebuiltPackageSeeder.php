<?php

namespace Database\Seeders;

use App\Models\PackageItem;
use App\Models\PrebuiltPackage;
use App\Models\Product;
use Illuminate\Database\Seeder;

class PrebuiltPackageSeeder extends Seeder
{
    /**
     * Rakitan contoh agar halaman Paket & dashboard admin tidak kosong.
     * Produk diambil dinamis dari katalog real (BLESSING): 1 produk termurah
     * per kategori komponen. Aman bila kategori kosong — paket dilewati.
     */
    public function run(): void
    {
        PrebuiltPackage::truncate();
        PackageItem::truncate();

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

        $this->command->info('✓ Prebuilt packages berhasil di-seed.');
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

        $total = collect($products)->sum('price');

        $package = PrebuiltPackage::create([
            'name' => $name,
            'tag' => $tag,
            'total_price' => $total,
        ]);

        foreach ($products as $product) {
            PackageItem::create([
                'package_id' => $package->_id,
                'product_id' => $product->_id,
            ]);
        }
    }
}
