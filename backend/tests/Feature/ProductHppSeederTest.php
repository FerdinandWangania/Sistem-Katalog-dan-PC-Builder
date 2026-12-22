<?php

namespace Tests\Feature;

use App\Models\Product;
use Database\Seeders\ProductHppSeeder;
use Tests\TestCase;

class ProductHppSeederTest extends TestCase
{
    /** @var list<string> */
    private array $productIds = [];

    protected function tearDown(): void
    {
        Product::whereIn('_id', $this->productIds)->delete();

        parent::tearDown();
    }

    private function makeProduct(array $overrides = []): Product
    {
        $product = Product::create(array_merge([
            'category' => 'cpu',
            'brand' => 'TestBrand',
            'name' => 'Produk HPP '.uniqid(),
            'sku' => 'HPP-'.uniqid(),
            'price' => 1_000_000,
            'discount_price' => 0,
            'hpp' => null,
            'stock' => 5,
            'specs' => [],
        ], $overrides));

        $this->productIds[] = (string) $product->_id;

        return $product;
    }

    public function test_fills_empty_hpp_with_ninety_percent_of_price(): void
    {
        $product = $this->makeProduct(['price' => 270_000]);

        $this->artisan('db:seed', ['--class' => ProductHppSeeder::class])->assertSuccessful();

        $this->assertSame(243000.0, $product->fresh()->hpp);
    }

    public function test_does_not_overwrite_existing_hpp(): void
    {
        $product = $this->makeProduct(['price' => 1_000_000, 'hpp' => 700_000]);

        $this->artisan('db:seed', ['--class' => ProductHppSeeder::class])->assertSuccessful();

        $this->assertSame(700000.0, $product->fresh()->hpp);
    }

    public function test_skips_product_with_non_positive_price(): void
    {
        $product = $this->makeProduct(['price' => 0]);

        $this->artisan('db:seed', ['--class' => ProductHppSeeder::class])->assertSuccessful();

        $this->assertNull($product->fresh()->hpp);
    }

    public function test_seeder_is_idempotent(): void
    {
        $product = $this->makeProduct(['price' => 150_000]);

        $this->artisan('db:seed', ['--class' => ProductHppSeeder::class])->assertSuccessful();
        $this->artisan('db:seed', ['--class' => ProductHppSeeder::class])->assertSuccessful();

        $this->assertSame(135000.0, $product->fresh()->hpp);
    }
}
