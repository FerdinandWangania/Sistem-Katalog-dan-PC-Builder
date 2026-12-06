<?php

namespace Tests\Feature;

use App\Models\PrebuiltPackage;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PrebuiltPackageVisibilityTest extends TestCase
{
    private User $admin;

    private string $adminToken;

    /** @var list<string> */
    private array $userIds = [];

    /** @var list<string> */
    private array $packageIds = [];

    protected function setUp(): void
    {
        parent::setUp();

        PrebuiltPackage::query()->delete();

        $this->admin = User::create([
            'name' => 'Admin Paket',
            'email' => 'admin-paket-'.uniqid().'@example.com',
            'password' => Hash::make('Secret123!'),
            'role' => 'admin',
            'email_verified_at' => now(),
        ]);
        $this->userIds[] = (string) $this->admin->_id;

        $this->adminToken = $this->postJson('/api/login', [
            'email' => $this->admin->email,
            'password' => 'Secret123!',
        ])->json('data.token');
    }

    protected function tearDown(): void
    {
        PrebuiltPackage::whereIn('_id', $this->packageIds)->delete();
        User::whereIn('_id', $this->userIds)->delete();

        parent::tearDown();
    }

    private function makePackage(string $name, bool $active): PrebuiltPackage
    {
        $package = PrebuiltPackage::create([
            'name' => $name,
            'tag' => 'gaming',
            'total_price' => 1000000,
            'is_active' => $active,
        ]);
        $this->packageIds[] = (string) $package->_id;

        return $package;
    }

    public function test_public_list_only_returns_active_packages(): void
    {
        $this->makePackage('Paket Aktif', true);
        $this->makePackage('Paket Nonaktif', false);

        $this->getJson('/api/packages')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Paket Aktif');
    }

    public function test_admin_list_includes_inactive_only_when_requested(): void
    {
        $this->makePackage('Paket Aktif', true);
        $this->makePackage('Paket Nonaktif', false);

        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->getJson('/api/packages?include_inactive=1')
            ->assertStatus(200)
            ->assertJsonCount(2, 'data');
    }

    public function test_admin_token_without_flag_still_gets_public_list(): void
    {
        $this->makePackage('Paket Aktif', true);
        $this->makePackage('Paket Nonaktif', false);

        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->getJson('/api/packages')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Paket Aktif');
    }

    public function test_toggle_active_hides_package_from_public(): void
    {
        $package = $this->makePackage('Paket Toggle', true);

        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->putJson("/api/packages/{$package->id}", ['is_active' => false])
            ->assertStatus(200)
            ->assertJsonPath('data.is_active', false);

        $this->flushHeaders();

        $this->getJson('/api/packages')->assertJsonCount(0, 'data');
    }

    public function test_package_accepts_image_and_defaults_to_active(): void
    {
        $package = $this->makePackage('Paket Gambar', true);

        $updated = $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->putJson("/api/packages/{$package->id}", [
                'image' => '/storage/uploads/paket.jpg',
            ])
            ->assertStatus(200);

        $this->assertSame('/storage/uploads/paket.jpg', $updated->json('data.image'));
        $this->assertTrue($updated->json('data.is_active'));
    }

    public function test_package_stores_up_to_three_highlights(): void
    {
        $package = $this->makePackage('Paket Highlight', true);
        $ids = ['prod-a', 'prod-b', 'prod-c'];

        $response = $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->putJson("/api/packages/{$package->id}", ['highlights' => $ids])
            ->assertStatus(200);

        $this->assertSame($ids, $response->json('data.highlights'));
    }

    public function test_more_than_three_highlights_is_rejected(): void
    {
        $package = $this->makePackage('Paket Highlight Lebih', true);

        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->putJson("/api/packages/{$package->id}", [
                'highlights' => ['a', 'b', 'c', 'd'],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('highlights');
    }
}
