<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class StatsTrendTest extends TestCase
{
    /** @var array<int, string> */
    private array $userIds = [];

    /** @var array<int, string> */
    private array $productIds = [];

    /** @var array<int, string> */
    private array $orderIds = [];

    private string $adminToken;

    protected function setUp(): void
    {
        parent::setUp();

        $admin = User::create([
            'name' => 'Admin Tren',
            'email' => 'tren-'.uniqid().'@example.com',
            'password' => Hash::make('Secret123!'),
            'role' => 'admin',
            'password_set' => true,
            'must_change_password' => false,
            'email_verified_at' => now(),
        ]);
        $this->userIds[] = (string) $admin->_id;

        $customer = User::create([
            'name' => 'Customer Tren',
            'email' => 'tren-cust-'.uniqid().'@example.com',
            'password' => Hash::make('Secret123!'),
            'role' => 'customer',
            'password_set' => true,
            'must_change_password' => false,
            'email_verified_at' => now(),
        ]);
        $this->userIds[] = (string) $customer->_id;

        $this->adminToken = (string) $this->postJson('/api/login', [
            'email' => $admin->email,
            'password' => 'Secret123!',
        ])->json('data.token');

        $product = Product::create([
            'category' => 'gpu',
            'brand' => 'TestBrand',
            'name' => 'Produk Tren '.uniqid(),
            'price' => 100_000,
            'discount_price' => 0,
            'stock' => 50,
            'specs' => ['tdp' => 200],
        ]);
        $this->productIds[] = (string) $product->_id;

        $dayOne = now()->subDays(2)->startOfDay();
        $dayTwo = now()->subDays(1)->startOfDay();

        $this->makePaidOrder($customer, $product, 100_000, $dayOne);
        $this->makePaidOrder($customer, $product, 200_000, $dayOne);
        $this->makePaidOrder($customer, $product, 300_000, $dayTwo);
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

    public function test_trend_groups_revenue_per_day(): void
    {
        $from = now()->subDays(2)->toDateString();
        $to = now()->subDays(1)->toDateString();

        $data = $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->getJson("/api/admin/stats/trend?from={$from}&to={$to}&group=day")
            ->assertOk()
            ->json('data');

        $this->assertCount(2, $data);
        $this->assertSame($from, $data[0]['date']);
        $this->assertSame(300_000.0, (float) $data[0]['revenue']);
        $this->assertSame(2, $data[0]['orders']);
        $this->assertSame(2, $data[0]['paid_orders']);
        $this->assertSame($to, $data[1]['date']);
        $this->assertSame(300_000.0, (float) $data[1]['revenue']);
        $this->assertSame(1, $data[1]['orders']);
        $this->assertSame(1, $data[1]['paid_orders']);
    }

    public function test_trend_rejects_inverted_period(): void
    {
        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->getJson('/api/admin/stats/trend?from=2026-11-30&to=2026-11-01')
            ->assertStatus(422);
    }

    private function makePaidOrder(User $customer, Product $product, float $total, \DateTimeInterface $day): void
    {
        $order = Order::create([
            'user_id' => (string) $customer->_id,
            'order_number' => 'ORD-TREND-'.uniqid(),
            'subtotal' => $total,
            'shipping_fee' => 0,
            'service_fee' => 0,
            'discount_amount' => 0,
            'total_amount' => $total,
            'status' => 'processing',
            'shipping_address' => 'Jl. Tren No. 1',
            'shipping_method' => 'courier',
            'payment_method' => 'bank_transfer',
            'created_at' => $day,
        ]);
        $this->orderIds[] = (string) $order->_id;

        // created_at tidak ada di $fillable Order, jadi set lewat query builder.
        Order::where('_id', $order->_id)->update(['created_at' => $day]);

        OrderItem::create([
            'order_id' => $order->_id,
            'product_id' => $product->_id,
            'source_type' => 'catalog',
            'qty' => 1,
            'price_snapshot' => $total,
        ]);

        Payment::create([
            'order_id' => $order->_id,
            'payment_method' => 'bank_transfer',
            'gateway_provider' => 'midtrans',
            'amount' => $total,
            'status' => 'paid',
            'paid_at' => $day,
        ]);
    }
}
