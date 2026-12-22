<?php

namespace Tests\Feature;

use App\Models\OperatingExpense;
use App\Models\Product;
use App\Models\Purchase;
use Database\Seeders\DemoOperatingExpenseSeeder;
use Database\Seeders\DemoPurchaseSeeder;
use Tests\TestCase;

class DemoFinanceSeederTest extends TestCase
{
    /** @var list<string> */
    private array $productIds = [];

    protected function setUp(): void
    {
        parent::setUp();

        OperatingExpense::whereIn(
            'description',
            array_column(DemoOperatingExpenseSeeder::EXPENSES, 'description'),
        )->delete();
        Purchase::whereIn(
            'invoice_number',
            array_column(DemoPurchaseSeeder::PURCHASES, 'invoice_number'),
        )->delete();
    }

    protected function tearDown(): void
    {
        OperatingExpense::whereIn(
            'description',
            array_column(DemoOperatingExpenseSeeder::EXPENSES, 'description'),
        )->delete();
        Purchase::whereIn(
            'invoice_number',
            array_column(DemoPurchaseSeeder::PURCHASES, 'invoice_number'),
        )->delete();
        Product::whereIn('_id', $this->productIds)->delete();

        parent::tearDown();
    }

    public function test_demo_operating_expense_seeder_is_idempotent(): void
    {
        $this->artisan('db:seed', ['--class' => DemoOperatingExpenseSeeder::class])->assertSuccessful();
        $this->artisan('db:seed', ['--class' => DemoOperatingExpenseSeeder::class])->assertSuccessful();

        $descriptions = array_column(DemoOperatingExpenseSeeder::EXPENSES, 'description');
        $expenses = OperatingExpense::whereIn('description', $descriptions)->get();

        $this->assertCount(count(DemoOperatingExpenseSeeder::EXPENSES), $expenses);
        $this->assertSame(
            (float) array_sum(array_column(DemoOperatingExpenseSeeder::EXPENSES, 'amount')),
            (float) $expenses->sum('amount'),
        );

        foreach ($expenses as $expense) {
            $this->assertSame('Seeder Demo', $expense->created_by_name);
            $this->assertSame(now()->month, $expense->expense_date->month);
            $this->assertSame(now()->year, $expense->expense_date->year);
            $this->assertLessThanOrEqual(now()->day, $expense->expense_date->day);
        }
    }

    public function test_demo_purchase_seeder_updates_stock_and_hpp_only_once(): void
    {
        $skus = collect(DemoPurchaseSeeder::PURCHASES)
            ->flatMap(static fn (array $purchase): array => array_column($purchase['items'], 'sku'))
            ->unique()
            ->values();

        foreach ($skus as $sku) {
            $product = Product::create([
                'category' => 'cpu',
                'brand' => 'TestBrand',
                'name' => 'Produk Demo Beli '.$sku,
                'sku' => $sku,
                'price' => 2_000_000,
                'discount_price' => 0,
                'hpp' => 1_000,
                'stock' => 10,
                'specs' => [],
            ]);
            $this->productIds[] = (string) $product->_id;
        }

        $this->artisan('db:seed', ['--class' => DemoPurchaseSeeder::class])->assertSuccessful();

        $invoiceNumbers = array_column(DemoPurchaseSeeder::PURCHASES, 'invoice_number');
        $this->assertSame(3, Purchase::whereIn('invoice_number', $invoiceNumbers)->count());

        $product = Product::where('sku', '05275')->firstOrFail();
        $this->assertSame(15, (int) $product->stock);
        $this->assertSame(307333.33, $product->hpp);

        $firstPurchase = Purchase::where('invoice_number', 'DEMO-PO-001')->firstOrFail();
        $this->assertSame(16086000.0, (float) $firstPurchase->total_amount);
        $this->assertSame(33, (int) $firstPurchase->total_qty);
        $this->assertCount(4, $firstPurchase->items);
        $this->assertSame('Seeder Demo', $firstPurchase->created_by_name);

        $stockAfterFirst = (int) $product->stock;
        $hppAfterFirst = (float) $product->hpp;

        $this->artisan('db:seed', ['--class' => DemoPurchaseSeeder::class])->assertSuccessful();

        $this->assertSame(3, Purchase::whereIn('invoice_number', $invoiceNumbers)->count());
        $product->refresh();
        $this->assertSame($stockAfterFirst, (int) $product->stock);
        $this->assertSame($hppAfterFirst, (float) $product->hpp);
    }
}
