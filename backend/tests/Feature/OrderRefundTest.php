<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class OrderRefundTest extends TestCase
{
    /** @var array<int, string> */
    private array $userIds = [];

    /** @var array<int, string> */
    private array $productIds = [];

    /** @var array<int, string> */
    private array $orderIds = [];

    private User $admin;

    private User $customer;

    private string $adminToken;

    private string $customerToken;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = $this->makeUser('admin');
        $this->customer = $this->makeUser('customer');
        $this->adminToken = $this->tokenFor($this->admin);
        $this->customerToken = $this->tokenFor($this->customer);
    }

    protected function tearDown(): void
    {
        Payment::whereIn('order_id', $this->orderIds)->delete();
        OrderItem::whereIn('order_id', $this->orderIds)->delete();
        Order::whereIn('_id', $this->orderIds)->delete();
        Product::whereIn('_id', $this->productIds)->delete();
        User::whereIn('_id', $this->userIds)->delete();

        parent::tearDown();
    }

    public function test_admin_cancel_paid_processing_order_refunds_and_restores_stock(): void
    {
        [$order, $product] = $this->makePaidOrder('processing');

        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->patchJson('/api/orders/'.$order->_id.'/status', ['status' => 'cancelled'])
            ->assertOk()
            ->assertJsonPath('data.status', 'refunded');

        $this->assertSame('refunded', $order->fresh()->status);
        $payment = Payment::where('order_id', $order->_id)->first();
        $this->assertSame('refunded', $payment->status);
        $this->assertNotNull($payment->refunded_at);
        $this->assertSame(10, (int) $product->fresh()->stock);
    }

    public function test_admin_cancel_shipped_order_refunds_without_stock_restore(): void
    {
        [$order, $product] = $this->makePaidOrder('shipped');

        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->patchJson('/api/orders/'.$order->_id.'/status', ['status' => 'cancelled'])
            ->assertOk()
            ->assertJsonPath('data.status', 'refunded');

        $this->assertSame('refunded', Payment::where('order_id', $order->_id)->first()->status);
        $this->assertSame(8, (int) $product->fresh()->stock);
    }

    public function test_refunded_status_is_final_and_visible_to_buyer(): void
    {
        [$order] = $this->makePaidOrder('processing');

        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->patchJson('/api/orders/'.$order->_id.'/status', ['status' => 'cancelled'])
            ->assertOk();

        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->patchJson('/api/orders/'.$order->_id.'/status', ['status' => 'shipped'])
            ->assertStatus(422);

        $this->withHeader('Authorization', 'Bearer '.$this->customerToken)
            ->getJson('/api/orders?status=refunded')
            ->assertOk()
            ->assertJsonFragment(['id' => (string) $order->_id]);

        $this->withHeader('Authorization', 'Bearer '.$this->customerToken)
            ->getJson('/api/orders/'.$order->_id)
            ->assertOk()
            ->assertJsonPath('data.status', 'refunded');
    }

    public function test_buyer_cancel_pending_still_cancels_without_refund(): void
    {
        [$order] = $this->makePendingOrder();

        $this->withHeader('Authorization', 'Bearer '.$this->customerToken)
            ->postJson('/api/orders/'.$order->_id.'/cancel')
            ->assertOk()
            ->assertJsonPath('data.status', 'cancelled');

        $this->assertSame('expired', Payment::where('order_id', $order->_id)->first()->status);
    }

    /**
     * @return array{0: Order, 1: Product}
     */
    private function makePaidOrder(string $status): array
    {
        $product = Product::create([
            'category' => 'gpu',
            'brand' => 'TestBrand',
            'name' => 'Produk Refund '.uniqid(),
            'price' => 1_000_000,
            'discount_price' => 0,
            'hpp' => 700_000,
            'stock' => 8,
            'specs' => ['tdp' => 200],
        ]);
        $this->productIds[] = (string) $product->_id;

        $order = Order::create([
            'user_id' => (string) $this->customer->_id,
            'order_number' => 'ORD-REF-'.uniqid(),
            'subtotal' => 2_000_000,
            'shipping_fee' => 25_000,
            'service_fee' => 0,
            'discount_amount' => 0,
            'total_amount' => 2_025_000,
            'status' => $status,
            'shipping_address' => 'Jl. Refund No. 1',
            'shipping_method' => 'courier',
            'payment_method' => 'bank_transfer',
            'expired_at' => now()->addDay(),
            'stock_restored' => false,
        ]);
        $this->orderIds[] = (string) $order->_id;

        OrderItem::create([
            'order_id' => $order->_id,
            'product_id' => $product->_id,
            'source_type' => 'catalog',
            'qty' => 2,
            'price_snapshot' => 1_000_000,
            'hpp_snapshot' => 700_000,
            'price_list_snapshot' => 1_000_000,
        ]);

        Payment::create([
            'order_id' => $order->_id,
            'payment_method' => 'bank_transfer',
            'gateway_provider' => 'midtrans',
            'amount' => 2_025_000,
            'status' => 'paid',
            'paid_at' => now(),
        ]);

        return [$order, $product];
    }

    /**
     * @return array{0: Order}
     */
    private function makePendingOrder(): array
    {
        $product = Product::create([
            'category' => 'gpu',
            'brand' => 'TestBrand',
            'name' => 'Produk Batal '.uniqid(),
            'price' => 500_000,
            'discount_price' => 0,
            'stock' => 8,
            'specs' => ['tdp' => 150],
        ]);
        $this->productIds[] = (string) $product->_id;

        $order = Order::create([
            'user_id' => (string) $this->customer->_id,
            'order_number' => 'ORD-BATAL-'.uniqid(),
            'subtotal' => 500_000,
            'shipping_fee' => 25_000,
            'service_fee' => 0,
            'discount_amount' => 0,
            'total_amount' => 525_000,
            'status' => 'pending',
            'shipping_address' => 'Jl. Batal No. 1',
            'shipping_method' => 'courier',
            'payment_method' => 'bank_transfer',
            'expired_at' => now()->addDay(),
            'stock_restored' => false,
        ]);
        $this->orderIds[] = (string) $order->_id;

        OrderItem::create([
            'order_id' => $order->_id,
            'product_id' => $product->_id,
            'source_type' => 'catalog',
            'qty' => 1,
            'price_snapshot' => 500_000,
        ]);

        Payment::create([
            'order_id' => $order->_id,
            'payment_method' => 'bank_transfer',
            'gateway_provider' => 'midtrans',
            'amount' => 525_000,
            'status' => 'pending',
        ]);

        return [$order];
    }

    private function makeUser(string $role): User
    {
        $user = User::create([
            'name' => 'Uji Refund '.$role,
            'email' => 'refund-'.$role.'-'.uniqid().'@example.com',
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
