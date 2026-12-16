<?php

namespace Tests\Feature;

use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ProfilePasswordTest extends TestCase
{
    /** @var array<int, string> */
    private array $userIds = [];

    /** @var array<int, string> */
    private array $productIds = [];

    /** @var array<int, string> */
    private array $cartIds = [];

    protected function tearDown(): void
    {
        CartItem::whereIn('cart_id', $this->cartIds)->delete();
        Cart::whereIn('_id', $this->cartIds)->delete();
        Product::whereIn('_id', $this->productIds)->delete();
        User::whereIn('_id', $this->userIds)->delete();

        parent::tearDown();
    }

    public function test_update_profile_validates_each_field(): void
    {
        $token = $this->tokenFor($this->makeUser());

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->patchJson('/api/me', ['phone' => ['bukan-string']])
            ->assertStatus(422)
            ->assertJsonValidationErrors('phone');
    }

    public function test_update_profile_succeeds(): void
    {
        $user = $this->makeUser();
        $token = $this->tokenFor($user);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->patchJson('/api/me', [
                'name' => 'Nama Baru',
                'phone' => '081377889900',
                'avatar' => 'https://cdn.example.com/avatar.png',
            ])->assertOk()
            ->assertJsonPath('data.name', 'Nama Baru')
            ->assertJsonPath('data.avatar', 'https://cdn.example.com/avatar.png');
    }

    public function test_change_password_requires_correct_old_password(): void
    {
        $user = $this->makeUser();
        $token = $this->tokenFor($user);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->putJson('/api/me/password', [
                'old_password' => 'salah',
                'password' => 'Baru-secret-1!',
            ])->assertStatus(422)->assertJsonValidationErrors('old_password');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->putJson('/api/me/password', [
                'old_password' => 'Secret123!',
                'password' => 'Baru-secret-1!',
            ])->assertOk();

        $this->assertTrue(Hash::check('Baru-secret-1!', $user->fresh()->password));
    }

    public function test_google_account_can_set_password_without_old_password(): void
    {
        $user = User::create([
            'name' => 'Uji Google',
            'email' => 'google-'.uniqid().'@example.com',
            'password' => Hash::make('Secret123!'),
            'role' => 'customer',
            'password_set' => false,
            'must_change_password' => false,
            'google_id' => 'google-'.uniqid(),
            'email_verified_at' => now(),
        ]);
        $this->userIds[] = (string) $user->_id;

        $token = $this->tokenFor($user);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->putJson('/api/me/password', ['password' => 'Google-baru-1!'])
            ->assertOk()
            ->assertJsonPath('data.password_set', true);

        $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'Google-baru-1!',
        ])->assertOk();
    }

    public function test_must_change_password_blocks_other_endpoints_until_changed(): void
    {
        $user = $this->makeUser([
            'role' => 'admin',
            'must_change_password' => true,
        ]);
        $token = $this->tokenFor($user);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/me')
            ->assertOk();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/users')
            ->assertForbidden()
            ->assertJsonPath('must_change_password', true);

        $product = Product::create([
            'category' => 'gpu',
            'brand' => 'TestBrand',
            'name' => 'Produk Blokir '.uniqid(),
            'price' => 1_000_000,
            'discount_price' => 0,
            'stock' => 5,
            'specs' => ['tdp' => 200],
        ]);
        $this->productIds[] = (string) $product->_id;

        $cart = Cart::create(['user_id' => (string) $user->_id, 'total_price' => 0]);
        $this->cartIds[] = (string) $cart->_id;
        CartItem::create([
            'cart_id' => $cart->_id,
            'product_id' => $product->_id,
            'source_type' => 'catalog',
            'qty' => 1,
            'price_snapshot' => 1_000_000,
        ]);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/orders/checkout', [
                'shipping_address' => 'Jl. Wajib Ganti No. 1',
                'payment_method' => 'bank_transfer',
            ])->assertForbidden();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->putJson('/api/me/password', [
                'old_password' => 'Secret123!',
                'password' => 'Admin-baru-123!',
            ])->assertOk();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/users')
            ->assertOk();
    }

    public function test_me_exposes_password_flags(): void
    {
        $token = $this->tokenFor($this->makeUser());

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/me')
            ->assertOk()
            ->assertJsonStructure(['data' => ['password_set', 'must_change_password']]);
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    private function makeUser(array $overrides = []): User
    {
        $user = User::create([
            'name' => 'Uji Profil',
            'email' => 'profil-'.uniqid().'@example.com',
            'password' => Hash::make('Secret123!'),
            'role' => 'customer',
            'password_set' => true,
            'must_change_password' => false,
            'email_verified_at' => now(),
            ...$overrides,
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
