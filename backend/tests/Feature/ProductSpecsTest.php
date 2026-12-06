<?php

namespace Tests\Feature;

use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ProductSpecsTest extends TestCase
{
    /** @var array<int, string> */
    private array $userIds = [];

    /** @var array<int, string> */
    private array $brandIds = [];

    /** @var array<int, string> */
    private array $productIds = [];

    private string $adminToken;

    private string $brand;

    protected function setUp(): void
    {
        parent::setUp();

        foreach (['cpu', 'gpu', 'psu'] as $slug) {
            Category::firstOrCreate(
                ['slug' => $slug],
                ['name' => strtoupper($slug), 'type' => 'component', 'is_active' => true],
            );
        }

        $admin = User::create([
            'name' => 'Admin Specs',
            'email' => 'specs-'.uniqid().'@example.com',
            'password' => Hash::make('Secret123!'),
            'role' => 'admin',
            'password_set' => true,
            'must_change_password' => false,
            'email_verified_at' => now(),
        ]);
        $this->userIds[] = (string) $admin->_id;

        $this->adminToken = (string) $this->postJson('/api/login', [
            'email' => $admin->email,
            'password' => 'Secret123!',
        ])->json('data.token');

        $this->brand = 'SpecsBrand'.uniqid();
        $brand = Brand::create(['name' => $this->brand, 'is_active' => true]);
        $this->brandIds[] = (string) $brand->_id;
    }

    protected function tearDown(): void
    {
        Product::whereIn('_id', $this->productIds)->delete();
        Brand::whereIn('_id', $this->brandIds)->delete();
        User::whereIn('_id', $this->userIds)->delete();

        parent::tearDown();
    }

    public function test_cpu_without_socket_is_rejected(): void
    {
        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->postJson('/api/products', [
                'category' => 'cpu',
                'brand' => $this->brand,
                'name' => 'CPU Tanpa Socket '.uniqid(),
                'price' => 1_000_000,
                'stock' => 5,
                'specs' => ['tdp' => 65],
            ])->assertStatus(422)->assertJsonValidationErrors('specs.socket');
    }

    public function test_gpu_without_tdp_is_rejected(): void
    {
        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->postJson('/api/products', [
                'category' => 'gpu',
                'brand' => $this->brand,
                'name' => 'GPU Tanpa TDP '.uniqid(),
                'price' => 5_000_000,
                'stock' => 3,
                'specs' => ['memory' => '8GB'],
            ])->assertStatus(422)->assertJsonValidationErrors('specs.tdp');
    }

    public function test_valid_specs_are_stored_numerically(): void
    {
        $id = $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->postJson('/api/products', [
                'category' => 'psu',
                'brand' => $this->brand,
                'name' => 'PSU 650W '.uniqid(),
                'price' => 900_000,
                'stock' => 7,
                'specs' => ['wattage_w' => '650W'],
            ])->assertCreated()->json('data.id');

        $this->productIds[] = $id;

        $product = Product::find($id);
        $this->assertSame(650, $product->specs['wattage_w']);
    }

    public function test_changing_category_without_specs_is_rejected(): void
    {
        $id = $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->postJson('/api/products', [
                'category' => 'psu',
                'brand' => $this->brand,
                'name' => 'PSU Ganti Kategori '.uniqid(),
                'price' => 900_000,
                'stock' => 7,
                'specs' => ['wattage_w' => 650],
            ])->assertCreated()->json('data.id');

        $this->productIds[] = $id;

        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->putJson('/api/products/'.$id, ['category' => 'cpu'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('specs.socket');
    }
}
