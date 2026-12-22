<?php

namespace Tests\Feature;

use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SettingsTest extends TestCase
{
    /** @var array<int, string> */
    private array $userIds = [];

    /** @var array<int, string> */
    private array $productIds = [];

    /** @var array<int, string> */
    private array $orderIds = [];

    /** @var array<int, string> */
    private array $cartIds = [];

    private ?Setting $previousSettings = null;

    private string $superadminToken;

    private string $adminToken;

    private string $financeToken;

    private User $customer;

    private string $customerToken;

    protected function setUp(): void
    {
        parent::setUp();

        // Jangan tinggalkan override dari pemakaian nyata saat test berjalan.
        $this->previousSettings = Setting::where('key', 'store')->first();
        Setting::where('key', 'store')->delete();

        $superadmin = $this->makeUser('Super Pengaturan', 'superadmin');
        $admin = $this->makeUser('Admin Pengaturan', 'admin');
        $finance = $this->makeUser('Keuangan Pengaturan', 'keuangan');
        $this->customer = $this->makeUser('Customer Pengaturan', 'customer');

        $this->superadminToken = $this->login($superadmin);
        $this->adminToken = $this->login($admin);
        $this->financeToken = $this->login($finance);
        $this->customerToken = $this->login($this->customer);
    }

    protected function tearDown(): void
    {
        Payment::whereIn('order_id', $this->orderIds)->delete();
        OrderItem::whereIn('order_id', $this->orderIds)->delete();
        Order::whereIn('_id', $this->orderIds)->delete();
        CartItem::whereIn('cart_id', $this->cartIds)->delete();
        Cart::whereIn('_id', $this->cartIds)->delete();
        Product::whereIn('_id', $this->productIds)->delete();
        User::whereIn('_id', $this->userIds)->delete();

        Setting::where('key', 'store')->delete();
        if ($this->previousSettings) {
            Setting::create([
                'key' => 'store',
                'value' => $this->previousSettings->value,
            ]);
        }

        parent::tearDown();
    }

    public function test_public_settings_fall_back_to_config_defaults(): void
    {
        $this->getJson('/api/settings')
            ->assertOk()
            ->assertJsonPath('data.shipping_fee', 25_000)
            ->assertJsonPath('data.qris_max_amount', 10_000_000)
            ->assertJsonPath('data.credit_card_service_fee_percent', 2.9)
            ->assertJsonPath('data.store_name', 'BuildWise PC Store')
            ->assertJsonPath('data.store_address', 'Bali, Indonesia')
            ->assertJsonPath('data.store_phone', '0361-1234567')
            ->assertJsonMissingPath('data.ppn_rate')
            ->assertJsonMissingPath('data.payment_ttl_hours');
    }

    public function test_guest_cannot_update_settings(): void
    {
        $this->putJson('/api/admin/settings', ['shipping_fee' => 10_000])
            ->assertUnauthorized();
    }

    public function test_non_superadmin_cannot_update_settings(): void
    {
        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->putJson('/api/admin/settings', ['shipping_fee' => 10_000])
            ->assertForbidden();

        $this->withHeader('Authorization', 'Bearer '.$this->financeToken)
            ->putJson('/api/admin/settings', ['shipping_fee' => 10_000])
            ->assertForbidden();
    }

    public function test_superadmin_can_update_and_read_settings(): void
    {
        $this->withHeader('Authorization', 'Bearer '.$this->superadminToken)
            ->putJson('/api/admin/settings', [
                'shipping_fee' => 15_000,
                'qris_max_amount' => 5_000_000,
                'payment_ttl_hours' => 6,
                'credit_card_service_fee_percent' => 3,
                'ppn_rate' => 12,
                'store_name' => 'BuildWise Test Store',
                'store_email' => 'toko@example.com',
                'store_phone' => '021-9999999',
                'store_address' => 'Jl. Pengaturan No. 1',
            ])
            ->assertOk()
            ->assertJsonPath('data.shipping_fee', 15_000)
            ->assertJsonPath('data.ppn_rate', 12)
            ->assertJsonPath('data.store_name', 'BuildWise Test Store');

        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->getJson('/api/admin/settings')
            ->assertOk()
            ->assertJsonPath('data.payment_ttl_hours', 6)
            ->assertJsonPath('data.store_email', 'toko@example.com');

        $this->getJson('/api/settings')
            ->assertOk()
            ->assertJsonPath('data.shipping_fee', 15_000)
            ->assertJsonPath('data.qris_max_amount', 5_000_000)
            ->assertJsonPath('data.store_name', 'BuildWise Test Store');
    }

    public function test_invalid_settings_are_rejected(): void
    {
        $this->withHeader('Authorization', 'Bearer '.$this->superadminToken)
            ->putJson('/api/admin/settings', [
                'shipping_fee' => -1,
                'qris_max_amount' => 10,
                'payment_ttl_hours' => 0,
                'credit_card_service_fee_percent' => 11,
                'ppn_rate' => 99,
                'store_email' => 'bukan-email',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'shipping_fee',
                'qris_max_amount',
                'payment_ttl_hours',
                'credit_card_service_fee_percent',
                'ppn_rate',
                'store_email',
            ]);
    }

    public function test_checkout_uses_saved_shipping_fee_and_credit_card_rate(): void
    {
        $this->withHeader('Authorization', 'Bearer '.$this->superadminToken)
            ->putJson('/api/admin/settings', [
                'shipping_fee' => 15_000,
                'credit_card_service_fee_percent' => 3,
                'payment_ttl_hours' => 5,
            ])
            ->assertOk();

        $product = $this->makeProduct(1_000_000, 5);
        $this->addToCart($this->customer, $product);

        $response = $this->withHeader('Authorization', 'Bearer '.$this->customerToken)
            ->postJson('/api/orders/checkout', [
                'user_id' => (string) $this->customer->_id,
                'shipping_address' => 'Jl. Pengaturan No. 2, Jakarta',
                'shipping_method' => 'courier',
                'payment_method' => 'credit_card',
            ])
            ->assertCreated()
            ->assertJsonPath('data.order.shipping_fee', 15_000)
            ->assertJsonPath('data.order.service_fee', 30_450)
            ->assertJsonPath('data.order.total_amount', 1_045_450);

        $orderId = $response->json('data.order.id');
        $this->orderIds[] = (string) $orderId;

        $expiredAt = Order::find($orderId)->expired_at;
        $this->assertTrue(
            abs(now()->addHours(5)->diffInMinutes($expiredAt)) <= 1,
            'expired_at harus mengikuti payment_ttl_hours dari pengaturan.',
        );
    }

    public function test_tax_report_uses_saved_ppn_rate(): void
    {
        $this->withHeader('Authorization', 'Bearer '.$this->superadminToken)
            ->putJson('/api/admin/settings', ['ppn_rate' => 12])
            ->assertOk();

        $product = $this->makeProduct(1_000_000, 5);
        $order = Order::create([
            'user_id' => (string) $this->customer->_id,
            'order_number' => 'ORD-SET-'.uniqid(),
            'subtotal' => 1_000_000,
            'shipping_fee' => 0,
            'total_amount' => 1_000_000,
            'status' => 'processing',
            'shipping_address' => 'Jl. PPN No. 3',
        ]);
        $this->orderIds[] = (string) $order->_id;

        Payment::create([
            'order_id' => (string) $order->_id,
            'gateway_provider' => 'midtrans',
            'gateway_transaction_id' => 'TRX-SET-'.uniqid(),
            'amount' => 1_000_000,
            'status' => 'paid',
            'paid_at' => now(),
        ]);

        $today = now()->toDateString();

        $this->withHeader('Authorization', 'Bearer '.$this->financeToken)
            ->getJson("/api/admin/finance/tax?from={$today}&to={$today}")
            ->assertOk()
            ->assertJsonPath('data.tax_rate_percent', 12)
            ->assertJsonPath('data.ppn', 107_142.86);
    }

    public function test_superadmin_can_update_tax_and_gateway_fee_settings(): void
    {
        $this->withHeader('Authorization', 'Bearer '.$this->superadminToken)
            ->putJson('/api/admin/settings', [
                'pph_rate' => 22,
                'gateway_fee_bank_transfer' => 3_500,
                'gateway_fee_qris_percent' => 0.8,
                'gateway_fee_credit_card_percent' => 3,
            ])
            ->assertOk()
            ->assertJsonPath('data.pph_rate', 22)
            ->assertJsonPath('data.gateway_fee_bank_transfer', 3_500)
            ->assertJsonPath('data.gateway_fee_qris_percent', 0.8)
            ->assertJsonPath('data.gateway_fee_credit_card_percent', 3);

        $this->getJson('/api/settings')
            ->assertOk()
            ->assertJsonMissingPath('data.pph_rate')
            ->assertJsonMissingPath('data.gateway_fee_bank_transfer')
            ->assertJsonMissingPath('data.gateway_fee_qris_percent')
            ->assertJsonMissingPath('data.gateway_fee_credit_card_percent');

        $this->withHeader('Authorization', 'Bearer '.$this->superadminToken)
            ->putJson('/api/admin/settings', [
                'pph_rate' => 51,
                'gateway_fee_bank_transfer' => -1,
                'gateway_fee_qris_percent' => 11,
                'gateway_fee_credit_card_percent' => 11,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'pph_rate',
                'gateway_fee_bank_transfer',
                'gateway_fee_qris_percent',
                'gateway_fee_credit_card_percent',
            ]);
    }

    private function makeUser(string $name, string $role): User
    {
        $user = User::create([
            'name' => $name,
            'email' => 'settings-'.str_replace(' ', '-', strtolower($name)).'-'.uniqid().'@example.com',
            'password' => Hash::make('Secret123!'),
            'role' => $role,
            'password_set' => true,
            'must_change_password' => false,
            'email_verified_at' => now(),
        ]);

        $this->userIds[] = (string) $user->_id;

        return $user;
    }

    private function login(User $user): string
    {
        return (string) $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'Secret123!',
        ])->json('data.token');
    }

    private function makeProduct(float $price, int $stock): Product
    {
        $product = Product::create([
            'category' => 'gpu',
            'brand' => 'TestBrand',
            'name' => 'Produk Settings '.uniqid(),
            'price' => $price,
            'discount_price' => 0,
            'hpp' => $price * 0.7,
            'stock' => $stock,
            'specs' => [],
        ]);

        $this->productIds[] = (string) $product->_id;

        return $product;
    }

    private function addToCart(User $user, Product $product, int $qty = 1): void
    {
        $this->withHeader('Authorization', 'Bearer '.$this->customerToken)
            ->postJson('/api/cart/items', [
                'user_id' => (string) $user->_id,
                'product_id' => (string) $product->_id,
                'qty' => $qty,
            ])
            ->assertCreated();

        $cart = Cart::where('user_id', (string) $user->_id)->first();

        if ($cart) {
            $this->cartIds[] = (string) $cart->_id;
        }
    }
}
