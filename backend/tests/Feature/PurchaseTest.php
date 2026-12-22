<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\Purchase;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PurchaseTest extends TestCase
{
    /** @var list<string> */
    private array $userIds = [];

    /** @var list<string> */
    private array $productIds = [];

    /** @var list<string> */
    private array $purchaseIds = [];

    private User $financeUser;

    private string $financeToken;

    private string $adminToken;

    protected function setUp(): void
    {
        parent::setUp();

        $this->financeUser = $this->makeUser('keuangan');
        $this->financeToken = $this->tokenFor($this->financeUser);
        $this->adminToken = $this->tokenFor($this->makeUser('admin'));
    }

    protected function tearDown(): void
    {
        Purchase::whereIn('_id', $this->purchaseIds)->delete();
        Product::whereIn('_id', $this->productIds)->delete();
        User::whereIn('_id', $this->userIds)->delete();

        parent::tearDown();
    }

    public function test_finance_user_can_record_purchase_and_hpp_uses_moving_average(): void
    {
        $product = $this->makeProduct(['stock' => 10, 'hpp' => 1_000, 'price' => 2_000]);

        $created = $this->withHeader('Authorization', 'Bearer '.$this->financeToken)
            ->postJson('/api/admin/finance/purchases', [
                'supplier' => 'PT Distributor Uji',
                'invoice_number' => 'INV-001',
                'purchase_date' => '2031-04-10',
                'notes' => 'Pengiriman pertama',
                'items' => [
                    ['product_id' => (string) $product->_id, 'qty' => 5, 'unit_cost' => 1_200],
                ],
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.supplier', 'PT Distributor Uji')
            ->assertJsonPath('data.invoice_number', 'INV-001')
            ->assertJsonPath('data.date', '2031-04-10')
            ->assertJsonPath('data.total_qty', 5)
            ->assertJsonPath('data.total_amount', 6000)
            ->assertJsonPath('data.items.0.stock_before', 10)
            ->assertJsonPath('data.items.0.stock_after', 15)
            ->assertJsonPath('data.items.0.hpp_before', 1000)
            ->assertJsonPath('data.items.0.hpp_after', 1066.67)
            ->assertJsonPath('data.created_by_name', $this->financeUser->name);

        $this->purchaseIds[] = (string) $created->json('data.id');

        $product->refresh();
        $this->assertSame(15, (int) $product->stock);
        $this->assertSame(1066.67, $product->hpp);

        $this->withHeader('Authorization', 'Bearer '.$this->financeToken)
            ->getJson('/api/admin/finance/purchases?from=2031-04-10&to=2031-04-10&search=INV-001')
            ->assertOk()
            ->assertJsonPath('data.count', 1)
            ->assertJsonPath('data.total_amount', 6000)
            ->assertJsonPath('data.purchases.0.id', (string) $created->json('data.id'));
    }

    public function test_purchase_with_zero_stock_uses_purchase_cost_as_hpp(): void
    {
        $product = $this->makeProduct(['stock' => 0, 'hpp' => 900_000, 'price' => 1_500_000]);

        $created = $this->withHeader('Authorization', 'Bearer '.$this->financeToken)
            ->postJson('/api/admin/finance/purchases', [
                'supplier' => 'CV Stok Kosong',
                'purchase_date' => '2031-04-11',
                'items' => [
                    ['product_id' => (string) $product->_id, 'qty' => 3, 'unit_cost' => 500_000],
                ],
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.items.0.stock_before', 0)
            ->assertJsonPath('data.items.0.stock_after', 3)
            ->assertJsonPath('data.items.0.hpp_before', 900000)
            ->assertJsonPath('data.items.0.hpp_after', 500000);

        $this->purchaseIds[] = (string) $created->json('data.id');

        $product->refresh();
        $this->assertSame(3, (int) $product->stock);
        $this->assertSame(500000.0, $product->hpp);
    }

    public function test_purchase_rejects_duplicate_and_unknown_products(): void
    {
        $product = $this->makeProduct();
        $productId = (string) $product->_id;

        $duplicate = $this->withHeader('Authorization', 'Bearer '.$this->financeToken)
            ->postJson('/api/admin/finance/purchases', [
                'supplier' => 'Supplier Duplikat',
                'purchase_date' => '2031-04-12',
                'items' => [
                    ['product_id' => $productId, 'qty' => 1, 'unit_cost' => 1_000],
                    ['product_id' => $productId, 'qty' => 2, 'unit_cost' => 1_100],
                ],
            ])
            ->assertStatus(422);

        $this->assertNotEmpty($duplicate->json('errors'));

        $unknown = $this->withHeader('Authorization', 'Bearer '.$this->financeToken)
            ->postJson('/api/admin/finance/purchases', [
                'supplier' => 'Supplier Asing',
                'purchase_date' => '2031-04-12',
                'items' => [
                    ['product_id' => '000000000000000000000000', 'qty' => 1, 'unit_cost' => 1_000],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Sebagian produk pada pembelian tidak ditemukan');

        $this->assertArrayHasKey('items', (array) $unknown->json('errors'));
        $this->assertSame(10, (int) $product->fresh()->stock);
    }

    public function test_purchase_endpoints_are_restricted_to_finance_roles(): void
    {
        $product = $this->makeProduct();

        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->getJson('/api/admin/finance/purchases')
            ->assertStatus(403);

        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->postJson('/api/admin/finance/purchases', [
                'supplier' => 'Tidak Boleh',
                'purchase_date' => '2031-04-10',
                'items' => [
                    ['product_id' => (string) $product->_id, 'qty' => 1, 'unit_cost' => 1_000],
                ],
            ])
            ->assertStatus(403);
    }

    private function makeProduct(array $overrides = []): Product
    {
        $product = Product::create(array_merge([
            'category' => 'cpu',
            'brand' => 'TestBrand',
            'name' => 'Produk Beli '.uniqid(),
            'sku' => 'BUY-'.uniqid(),
            'price' => 2_000_000,
            'discount_price' => 0,
            'hpp' => 1_000_000,
            'stock' => 10,
            'specs' => [],
        ], $overrides));

        $this->productIds[] = (string) $product->_id;

        return $product;
    }

    private function makeUser(string $role): User
    {
        $user = User::create([
            'name' => 'Uji Beli '.$role,
            'email' => 'purchase-'.$role.'-'.uniqid().'@example.com',
            'password' => Hash::make('Secret123!'),
            'role' => $role,
            'password_set' => true,
            'must_change_password' => false,
            'email_verified_at' => now(),
        ]);

        $this->userIds[] = (string) $user->_id;

        return $user;
    }

    private function tokenFor(User $user): string
    {
        return (string) $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'Secret123!',
        ])->json('data.token');
    }
}
