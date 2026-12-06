<?php

namespace Tests\Feature;

use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class CartMergeTest extends TestCase
{
    /** @var array<int, string> */
    private array $userIds = [];

    /** @var array<int, string> */
    private array $productIds = [];

    /** @var array<int, string> */
    private array $sessionIds = [];

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();

        $this->product = Product::create([
            'category' => 'gpu',
            'brand' => 'MergeBrand',
            'name' => 'Produk Merge '.uniqid(),
            'price' => 100_000,
            'discount_price' => 0,
            'stock' => 10,
            'specs' => [],
        ]);
        $this->productIds[] = (string) $this->product->_id;
    }

    protected function tearDown(): void
    {
        $carts = Cart::whereIn('session_id', $this->sessionIds)
            ->orWhereIn('user_id', $this->userIds)
            ->get();

        CartItem::whereIn('cart_id', $carts->pluck('_id')->all())->delete();
        Cart::whereIn('_id', $carts->pluck('_id')->all())->delete();
        User::whereIn('_id', $this->userIds)->delete();
        Product::whereIn('_id', $this->productIds)->delete();

        parent::tearDown();
    }

    public function test_register_moves_guest_cart_to_new_account(): void
    {
        $sessionId = 'merge-reg-'.uniqid();
        $this->sessionIds[] = $sessionId;
        $itemId = $this->addGuestItem($sessionId);

        $email = 'merge-reg-'.uniqid().'@example.com';
        $response = $this->postJson('/api/register', [
            'name' => 'Merge Register',
            'email' => $email,
            'password' => 'Secret123!',
            'session_id' => $sessionId,
        ])->assertCreated();

        $userId = (string) $response->json('data.user.id');
        $token = (string) $response->json('data.token');
        $this->userIds[] = $userId;

        // Gate verifikasi email aktif; tandai verified agar fokus tes tetap cart merge.
        User::where('email', $email)->update(['email_verified_at' => now()]);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/cart?user_id='.$userId)
            ->assertOk()
            ->assertJsonPath('data.item_count', 1)
            ->assertJsonPath('data.catalog_items.0.product_id', (string) $this->product->_id);

        // Item dipindahkan tanpa mengganti id agar pilihan checkout tetap valid.
        $item = CartItem::find($itemId);
        $this->assertNotNull($item);
        $this->assertSame($userId, (string) Cart::find($item->cart_id)->user_id);

        $this->assertNull(Cart::where('session_id', $sessionId)->first());
    }

    public function test_login_moves_guest_cart_to_account(): void
    {
        $user = User::create([
            'name' => 'Merge Login',
            'email' => 'merge-login-'.uniqid().'@example.com',
            'password' => Hash::make('Secret123!'),
            'role' => 'customer',
            'password_set' => true,
            'must_change_password' => false,
            'email_verified_at' => now(),
        ]);
        $this->userIds[] = (string) $user->_id;

        $sessionId = 'merge-login-'.uniqid();
        $this->sessionIds[] = $sessionId;
        $this->addGuestItem($sessionId);

        $token = (string) $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'Secret123!',
            'session_id' => $sessionId,
        ])->assertOk()->json('data.token');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/cart?user_id='.(string) $user->_id)
            ->assertOk()
            ->assertJsonPath('data.item_count', 1);

        $this->assertNull(Cart::where('session_id', $sessionId)->first());
    }

    private function addGuestItem(string $sessionId): string
    {
        $response = $this->postJson('/api/cart/items', [
            'session_id' => $sessionId,
            'product_id' => (string) $this->product->_id,
            'qty' => 1,
        ])->assertCreated();

        $cart = Cart::where('session_id', $sessionId)->firstOrFail();
        $item = CartItem::where('cart_id', (string) $cart->_id)
            ->where('product_id', (string) $this->product->_id)
            ->firstOrFail();

        return (string) $item->_id;
    }
}
