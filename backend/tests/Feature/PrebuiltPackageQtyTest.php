<?php

namespace Tests\Feature;

use App\Models\Brand;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\PackageItem;
use App\Models\PrebuiltPackage;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PrebuiltPackageQtyTest extends TestCase
{
    private User $admin;

    private string $adminToken;

    private Brand $brand;

    private Product $cpu;

    private Product $ram;

    /** @var list<string> */
    private array $userIds = [];

    /** @var list<string> */
    private array $brandIds = [];

    /** @var list<string> */
    private array $productIds = [];

    /** @var list<string> */
    private array $packageIds = [];

    private string $sessionId = 'qty-package-session';

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::create([
            'name' => 'Admin Qty Paket',
            'email' => 'admin-qty-paket-'.uniqid().'@example.com',
            'password' => Hash::make('Secret123!'),
            'role' => 'admin',
            'email_verified_at' => now(),
        ]);
        $this->userIds[] = (string) $this->admin->_id;

        $this->brand = Brand::create(['name' => 'QtyBrand-'.uniqid(), 'is_active' => true]);
        $this->brandIds[] = (string) $this->brand->_id;

        $this->cpu = Product::create([
            'category' => 'cpu',
            'brand' => $this->brand->name,
            'name' => 'CPU Qty Test',
            'price' => 1000000,
            'stock' => 5,
            'specs' => ['socket' => 'AM5', 'tdp' => 65],
        ]);
        $this->productIds[] = (string) $this->cpu->_id;

        $this->ram = Product::create([
            'category' => 'ram',
            'brand' => $this->brand->name,
            'name' => 'RAM Qty Test',
            'price' => 500000,
            'stock' => 4,
            'specs' => ['type' => 'DDR5'],
        ]);
        $this->productIds[] = (string) $this->ram->_id;

        $this->adminToken = $this->postJson('/api/login', [
            'email' => $this->admin->email,
            'password' => 'Secret123!',
        ])->json('data.token');
    }

    protected function tearDown(): void
    {
        $carts = Cart::where('session_id', $this->sessionId)->get();
        foreach ($carts as $cart) {
            CartItem::where('cart_id', $cart->_id)->delete();
            $cart->delete();
        }

        PackageItem::whereIn('package_id', $this->packageIds)->delete();
        PrebuiltPackage::whereIn('_id', $this->packageIds)->delete();
        Product::whereIn('_id', $this->productIds)->delete();
        Brand::whereIn('_id', $this->brandIds)->delete();
        User::whereIn('_id', $this->userIds)->delete();

        parent::tearDown();
    }

    private function createPackage(array $quantities): array
    {
        $response = $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->postJson('/api/packages', [
                'name' => 'Paket Qty '.uniqid(),
                'tag' => 'gaming',
                'product_ids' => [$this->cpu->id, $this->ram->id],
                'quantities' => $quantities,
            ])
            ->assertStatus(201);

        $this->packageIds[] = $response->json('data.id');

        return $response->json('data');
    }

    public function test_package_total_and_items_respect_quantities(): void
    {
        $package = $this->createPackage([
            $this->cpu->id => 2,
            $this->ram->id => 3,
        ]);

        // 2 x 1.000.000 + 3 x 500.000
        $this->assertSame(3500000.0, (float) $package['total_price']);

        $items = collect($package['items'])->keyBy('product_id');
        $this->assertSame(2, $items[$this->cpu->id]['qty']);
        $this->assertSame(3, $items[$this->ram->id]['qty']);
    }

    public function test_add_to_cart_uses_package_quantities(): void
    {
        $package = $this->createPackage([
            $this->cpu->id => 2,
            $this->ram->id => 1,
        ]);

        $this->flushHeaders();

        $this->postJson("/api/packages/{$package['id']}/add-to-cart?session_id={$this->sessionId}")
            ->assertStatus(201);

        $cart = $this->getJson("/api/cart?session_id={$this->sessionId}")->json('data');
        $components = collect($cart['package_builds'][0]['components'])->keyBy('product_id');

        $this->assertSame(2, $components[$this->cpu->id]['qty']);
        $this->assertSame(1, $components[$this->ram->id]['qty']);
    }

    public function test_add_to_cart_rejects_quantity_above_stock(): void
    {
        $package = $this->createPackage([
            $this->cpu->id => 99,
            $this->ram->id => 1,
        ]);

        $this->flushHeaders();

        $this->postJson("/api/packages/{$package['id']}/add-to-cart?session_id={$this->sessionId}")
            ->assertStatus(422)
            ->assertJsonPath('status', 'error');
    }
}
