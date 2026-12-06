<?php

namespace Tests\Feature;

use App\Models\Brand;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ProductImagesTest extends TestCase
{
    private User $admin;

    private string $adminToken;

    private Brand $brand;

    /** @var list<string> */
    private array $userIds = [];

    /** @var list<string> */
    private array $productIds = [];

    /** @var list<string> */
    private array $brandIds = [];

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::create([
            'name' => 'Admin Gambar',
            'email' => 'admin-gambar-'.uniqid().'@example.com',
            'password' => Hash::make('Secret123!'),
            'role' => 'admin',
            'email_verified_at' => now(),
        ]);
        $this->userIds[] = (string) $this->admin->_id;

        $this->brand = Brand::create([
            'name' => 'TestBrand-'.uniqid(),
            'is_active' => true,
        ]);
        $this->brandIds[] = (string) $this->brand->_id;

        $this->adminToken = $this->postJson('/api/login', [
            'email' => $this->admin->email,
            'password' => 'Secret123!',
        ])->json('data.token');
    }

    protected function tearDown(): void
    {
        Product::whereIn('_id', $this->productIds)->delete();
        Brand::whereIn('_id', $this->brandIds)->delete();
        User::whereIn('_id', $this->userIds)->delete();

        parent::tearDown();
    }

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'category' => 'cpu',
            'brand' => $this->brand->name,
            'name' => 'CPU Uji Gambar '.uniqid(),
            'price' => 1500000,
            'stock' => 5,
            'specs' => ['socket' => 'AM5', 'tdp' => 65],
        ], $overrides);
    }

    public function test_product_stores_four_images_and_uses_first_as_primary(): void
    {
        $images = [
            'https://cdn.test/1.jpg',
            'https://cdn.test/2.jpg',
            'https://cdn.test/3.jpg',
            'https://cdn.test/4.jpg',
        ];

        $response = $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->postJson('/api/products', $this->payload(['images' => $images]))
            ->assertStatus(201);

        $this->productIds[] = $response->json('data.id');

        $this->assertSame($images, $response->json('data.images'));
        $this->assertSame($images[0], $response->json('data.image'));
    }

    public function test_more_than_four_images_is_rejected(): void
    {
        $images = array_map(static fn (int $i): string => "https://cdn.test/{$i}.jpg", range(1, 5));

        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->postJson('/api/products', $this->payload(['images' => $images]))
            ->assertStatus(422)
            ->assertJsonValidationErrors('images');
    }

    public function test_update_syncs_primary_image_from_images(): void
    {
        $created = $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->postJson('/api/products', $this->payload([
                'images' => ['https://cdn.test/lama.jpg'],
            ]))
            ->assertStatus(201);

        $id = $created->json('data.id');
        $this->productIds[] = $id;

        $updated = $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->putJson("/api/products/{$id}", [
                'images' => ['https://cdn.test/baru-a.jpg', 'https://cdn.test/baru-b.jpg'],
            ])
            ->assertStatus(200);

        $this->assertSame('https://cdn.test/baru-a.jpg', $updated->json('data.image'));
        $this->assertCount(2, $updated->json('data.images'));
    }

    public function test_images_are_optional_for_existing_payload(): void
    {
        $response = $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->postJson('/api/products', $this->payload())
            ->assertStatus(201);

        $this->productIds[] = $response->json('data.id');

        $this->assertNull($response->json('data.image'));
        $this->assertNull($response->json('data.images'));
    }
}
