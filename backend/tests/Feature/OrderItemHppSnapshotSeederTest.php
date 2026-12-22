<?php

namespace Tests\Feature;

use App\Models\OrderItem;
use App\Models\Product;
use Database\Seeders\OrderItemHppSnapshotSeeder;
use Tests\TestCase;

class OrderItemHppSnapshotSeederTest extends TestCase
{
    /** @var list<string> */
    private array $productIds = [];

    /** @var list<string> */
    private array $itemIds = [];

    protected function tearDown(): void
    {
        OrderItem::whereIn('_id', $this->itemIds)->delete();
        Product::whereIn('_id', $this->productIds)->delete();

        parent::tearDown();
    }

    private function makeProduct(array $overrides = []): Product
    {
        $product = Product::create(array_merge([
            'category' => 'cpu',
            'brand' => 'TestBrand',
            'name' => 'Produk Snapshot HPP '.uniqid(),
            'sku' => 'SNAP-'.uniqid(),
            'price' => 1_000_000,
            'discount_price' => 0,
            'hpp' => 900_000,
            'stock' => 5,
            'specs' => [],
        ], $overrides));

        $this->productIds[] = (string) $product->_id;

        return $product;
    }

    private function makeItem(string $productId, ?float $hppSnapshot = null): OrderItem
    {
        $item = OrderItem::create([
            'order_id' => 'order-test-'.uniqid(),
            'product_id' => $productId,
            'source_type' => 'catalog',
            'qty' => 1,
            'price_snapshot' => 1_000_000,
            'hpp_snapshot' => $hppSnapshot,
            'price_list_snapshot' => 1_000_000,
        ]);

        $this->itemIds[] = (string) $item->_id;

        return $item;
    }

    public function test_fills_empty_snapshot_from_current_product_hpp(): void
    {
        $product = $this->makeProduct(['hpp' => 243_000]);
        $item = $this->makeItem((string) $product->_id);

        $this->artisan('db:seed', ['--class' => OrderItemHppSnapshotSeeder::class])->assertSuccessful();

        $this->assertSame(243000.0, $item->fresh()->hpp_snapshot);
    }

    public function test_does_not_overwrite_existing_snapshot(): void
    {
        $product = $this->makeProduct(['hpp' => 243_000]);
        $item = $this->makeItem((string) $product->_id, 200_000);

        $this->artisan('db:seed', ['--class' => OrderItemHppSnapshotSeeder::class])->assertSuccessful();

        $this->assertSame(200000.0, $item->fresh()->hpp_snapshot);
    }

    public function test_skips_item_when_product_or_hpp_missing(): void
    {
        $product = $this->makeProduct(['hpp' => null]);
        $item = $this->makeItem((string) $product->_id);

        $this->artisan('db:seed', ['--class' => OrderItemHppSnapshotSeeder::class])->assertSuccessful();

        $this->assertNull($item->fresh()->hpp_snapshot);
    }
}
