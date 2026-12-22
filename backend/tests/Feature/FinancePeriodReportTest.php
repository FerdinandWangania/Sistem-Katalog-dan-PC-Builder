<?php

namespace Tests\Feature;

use App\Models\OperatingExpense;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;
use ZipArchive;

class FinancePeriodReportTest extends TestCase
{
    private User $financeUser;

    private string $token;

    private ?Setting $previousSettings = null;

    /** @var list<string> */
    private array $productIds = [];

    /** @var list<string> */
    private array $orderIds = [];

    /** @var list<string> */
    private array $expenseIds = [];

    /** @var list<string> */
    private array $purchaseIds = [];

    protected function setUp(): void
    {
        parent::setUp();

        $this->previousSettings = Setting::where('key', 'store')->first();
        Setting::where('key', 'store')->delete();

        $this->financeUser = User::create([
            'name' => 'Finance Periode',
            'email' => 'finance-periode-'.uniqid().'@example.com',
            'password' => Hash::make('Secret123!'),
            'role' => 'keuangan',
            'password_set' => true,
            'must_change_password' => false,
            'email_verified_at' => now(),
        ]);

        $this->token = (string) $this->postJson('/api/login', [
            'email' => $this->financeUser->email,
            'password' => 'Secret123!',
        ])->json('data.token');
    }

    protected function tearDown(): void
    {
        Payment::whereIn('order_id', $this->orderIds)->delete();
        OrderItem::whereIn('order_id', $this->orderIds)->delete();
        Order::whereIn('_id', $this->orderIds)->delete();
        OperatingExpense::whereIn('_id', $this->expenseIds)->delete();
        Purchase::whereIn('_id', $this->purchaseIds)->delete();
        Product::whereIn('_id', $this->productIds)->delete();
        $this->financeUser->delete();

        Setting::where('key', 'store')->delete();
        if ($this->previousSettings) {
            Setting::create([
                'key' => 'store',
                'value' => $this->previousSettings->value,
            ]);
        }

        parent::tearDown();
    }

    public function test_refund_in_later_period_keeps_original_sales_and_reduces_refund_period(): void
    {
        $this->makeOrder('2031-03-10 10:00:00', '2031-04-05 14:00:00');

        $march = $this->getReport('profit-loss', '2031-03-01', '2031-03-31');
        $march->assertOk()
            ->assertJsonPath('data.orders_count', 1)
            ->assertJsonPath('data.revenue_net', 900_000)
            ->assertJsonPath('data.refunds_count', 0)
            ->assertJsonPath('data.refunds_amount', 0)
            ->assertJsonPath('data.revenue_net_after_refunds', 900_000)
            ->assertJsonPath('data.profit', 300_000)
            ->assertJsonPath('data.net_profit', 300_000);

        $april = $this->getReport('profit-loss', '2031-04-01', '2031-04-30');
        $april->assertOk()
            ->assertJsonPath('data.orders_count', 0)
            ->assertJsonPath('data.revenue_net', 0)
            ->assertJsonPath('data.refunds_count', 1)
            ->assertJsonPath('data.refunds_amount', 900_000)
            ->assertJsonPath('data.refunds_cogs', 600_000)
            ->assertJsonPath('data.revenue_net_after_refunds', -900_000)
            ->assertJsonPath('data.cogs_after_refunds', -600_000)
            ->assertJsonPath('data.profit', -300_000)
            ->assertJsonPath('data.net_profit', -300_000);

        $this->getReport('tax', '2031-03-01', '2031-03-31')
            ->assertOk()
            ->assertJsonPath('data.gross_amount', 1_025_000)
            ->assertJsonPath('data.refunds_count', 0)
            ->assertJsonPath('data.net_ppn', 101_576.58);

        $this->getReport('tax', '2031-04-01', '2031-04-30')
            ->assertOk()
            ->assertJsonPath('data.orders_count', 0)
            ->assertJsonPath('data.refunds_count', 1)
            ->assertJsonPath('data.refund_gross_amount', 1_025_000)
            ->assertJsonPath('data.refund_ppn', 101_576.58)
            ->assertJsonPath('data.net_ppn', -101_576.58);

        $this->getReport('margin', '2031-03-01', '2031-03-31', 'group_by=category')
            ->assertOk()
            ->assertJsonPath('data.rows.0.label', 'CPU')
            ->assertJsonPath('data.rows.0.quantity', 1)
            ->assertJsonPath('data.rows.0.revenue', 900_000)
            ->assertJsonPath('data.rows.0.profit', 300_000);

        $this->getReport('margin', '2031-04-01', '2031-04-30', 'group_by=category')
            ->assertOk()
            ->assertJsonPath('data.rows.0.label', 'CPU')
            ->assertJsonPath('data.rows.0.quantity', -1)
            ->assertJsonPath('data.rows.0.revenue', -900_000)
            ->assertJsonPath('data.rows.0.cogs', -600_000)
            ->assertJsonPath('data.rows.0.profit', -300_000);
    }

    public function test_refund_in_same_period_nets_to_zero(): void
    {
        $this->makeOrder('2031-05-10 10:00:00', '2031-05-12 09:00:00');

        $this->getReport('profit-loss', '2031-05-01', '2031-05-31')
            ->assertOk()
            ->assertJsonPath('data.orders_count', 1)
            ->assertJsonPath('data.revenue_net', 900_000)
            ->assertJsonPath('data.refunds_count', 1)
            ->assertJsonPath('data.refunds_amount', 900_000)
            ->assertJsonPath('data.refunds_cogs', 600_000)
            ->assertJsonPath('data.revenue_net_after_refunds', 0)
            ->assertJsonPath('data.cogs_after_refunds', 0)
            ->assertJsonPath('data.profit', 0)
            ->assertJsonPath('data.net_profit', 0)
            ->assertJsonPath('data.profit_margin_percent', 0);

        $this->getReport('tax', '2031-05-01', '2031-05-31')
            ->assertOk()
            ->assertJsonPath('data.orders_count', 1)
            ->assertJsonPath('data.gross_amount', 1_025_000)
            ->assertJsonPath('data.refunds_count', 1)
            ->assertJsonPath('data.refund_gross_amount', 1_025_000)
            ->assertJsonPath('data.net_gross_amount', 0)
            ->assertJsonPath('data.net_dpp', 0)
            ->assertJsonPath('data.net_ppn', 0);

        $this->getReport('margin', '2031-05-01', '2031-05-31', 'group_by=category')
            ->assertOk()
            ->assertJsonPath('data.rows.0.quantity', 0)
            ->assertJsonPath('data.rows.0.revenue', 0)
            ->assertJsonPath('data.rows.0.profit', 0);
    }

    public function test_legacy_refunded_payment_without_refunded_at_uses_updated_at(): void
    {
        [$order] = $this->makeOrder('2031-03-10 10:00:00', '2031-04-05 14:00:00');

        $payment = Payment::where('order_id', (string) $order->_id)->first();
        $this->assertNotNull($payment);

        $payment->timestamps = false;
        $payment->refunded_at = null;
        $payment->updated_at = Carbon::parse('2031-04-06 08:00:00');
        $payment->save();

        $this->getReport('profit-loss', '2031-04-01', '2031-04-30')
            ->assertOk()
            ->assertJsonPath('data.refunds_count', 1)
            ->assertJsonPath('data.refunds_amount', 900_000);

        $this->getReport('profit-loss', '2031-03-01', '2031-03-31')
            ->assertOk()
            ->assertJsonPath('data.refunds_count', 0);
    }

    public function test_reconciliation_flags_amount_and_status_mismatch(): void
    {
        [$matched] = $this->makeOrder('2031-06-01 09:00:00');
        [$mismatch] = $this->makeOrder('2031-06-02 09:00:00', paymentAmount: 1_000_000);
        [$statusMismatch] = $this->makeOrder('2031-06-03 09:00:00', orderStatus: 'cancelled', paymentStatus: 'paid');
        [$refunded] = $this->makeOrder('2031-05-15 09:00:00', '2031-06-10 11:00:00');

        $response = $this->getReport('reconciliation', '2031-06-01', '2031-06-30');

        $response->assertOk()
            ->assertJsonPath('data.payments_count', 4)
            ->assertJsonPath('data.matched_count', 2)
            ->assertJsonPath('data.issue_count', 2)
            ->assertJsonPath('data.amount_mismatch_count', 1)
            ->assertJsonPath('data.mismatch_total', 25_000)
            ->assertJsonPath('data.order_missing_count', 0)
            ->assertJsonPath('data.status_mismatch_count', 1)
            ->assertJsonPath('data.refunds_count', 1)
            ->assertJsonPath('data.refunds_total', 1_025_000);

        $rows = collect($response->json('data.rows'))->keyBy('order_number');

        $this->assertTrue($rows[$matched->order_number]['is_match']);
        $this->assertSame('ok', $rows[$matched->order_number]['issue']);
        $this->assertSame('amount_mismatch', $rows[$mismatch->order_number]['issue']);
        $this->assertSame(-25_000.0, (float) $rows[$mismatch->order_number]['difference']);
        $this->assertSame('status_mismatch', $rows[$statusMismatch->order_number]['issue']);
        $this->assertTrue($rows[$refunded->order_number]['is_match']);
        $this->assertSame('refunded', $rows[$refunded->order_number]['payment_status']);
        $this->assertNotNull($rows[$refunded->order_number]['refunded_at']);

        $this->assertFalse($rows[$mismatch->order_number]['is_match']);
    }

    public function test_cash_flow_combines_payments_refunds_purchases_and_expenses(): void
    {
        $this->makeOrder('2031-07-05 10:00:00');
        $this->makeOrder('2031-06-20 10:00:00', '2031-07-06 10:00:00');

        $purchase = Purchase::create([
            'purchase_date' => Carbon::parse('2031-07-10'),
            'supplier' => 'Supplier Arus Kas',
            'invoice_number' => 'PO-CF-'.uniqid(),
            'items' => [],
            'total_amount' => 400_000,
            'total_qty' => 4,
        ]);
        $this->purchaseIds[] = (string) $purchase->_id;

        $expense = OperatingExpense::create([
            'expense_date' => Carbon::parse('2031-07-12'),
            'category' => 'listrik_internet',
            'description' => 'Listrik uji arus kas',
            'amount' => 150_000,
        ]);
        $this->expenseIds[] = (string) $expense->_id;

        $this->getReport('cash-flow', '2031-07-01', '2031-07-31')
            ->assertOk()
            ->assertJsonPath('data.cash_in', 1_025_000)
            ->assertJsonPath('data.sales_payments_count', 1)
            ->assertJsonPath('data.refunds', 1_025_000)
            ->assertJsonPath('data.refunds_count', 1)
            ->assertJsonPath('data.purchases', 400_000)
            ->assertJsonPath('data.purchases_count', 1)
            ->assertJsonPath('data.operating_expenses', 150_000)
            ->assertJsonPath('data.operating_expenses_count', 1)
            ->assertJsonPath('data.cash_out_total', 1_575_000)
            ->assertJsonPath('data.net_cash_flow', -550_000)
            ->assertJsonPath('data.rows.1.label', 'Refund pelanggan')
            ->assertJsonPath('data.rows.1.signed_amount', -1_025_000)
            ->assertJsonPath('data.rows.3.label', 'Pembelian stok');

        $csv = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->get('/api/admin/finance/cash-flow?from=2031-07-01&to=2031-07-31&format=csv')
            ->assertOk()
            ->streamedContent();

        $this->assertStringContainsString('LAPORAN ARUS KAS', $csv);
        $this->assertStringContainsString('Pembelian stok', $csv);
        $this->assertStringContainsString('Arus kas bersih', $csv);
        $this->assertStringContainsString('-550000', $csv);
    }

    public function test_new_reports_use_uniform_export_template(): void
    {
        $this->makeOrder('2031-06-02 09:00:00');

        $reports = [
            'cash-flow' => ['file' => 'arus-kas', 'title' => 'LAPORAN ARUS KAS', 'sheet' => 'Arus Kas'],
            'reconciliation' => ['file' => 'rekonsiliasi', 'title' => 'LAPORAN REKONSILIASI PEMBAYARAN', 'sheet' => 'Rekonsiliasi'],
        ];

        foreach ($reports as $kind => $meta) {
            $query = 'from=2031-06-01&to=2031-06-30';

            $csv = $this->withHeader('Authorization', 'Bearer '.$this->token)
                ->get("/api/admin/finance/{$kind}?{$query}&format=csv")
                ->assertOk()
                ->streamedContent();

            $this->assertStringStartsWith("\xEF\xBB\xBF", $csv);
            $this->assertStringContainsString('BuildWise PC Store', $csv);
            $this->assertStringContainsString('Bali, Indonesia', $csv);
            $this->assertStringContainsString('0361-1234567', $csv);
            $this->assertStringContainsString($meta['title'], $csv);
            $this->assertStringContainsString('Periode 1 Jun 2031 – 30 Jun 2031', $csv);
            $this->assertStringContainsString('Dicetak oleh: Finance Periode', $csv);
            $this->assertStringContainsString('WITA', $csv);
            $this->assertStringContainsString('Dibuat oleh,', $csv);
            $this->assertStringContainsString('Staff Keuangan', $csv);
            $this->assertStringContainsString('Dokumen ini dihasilkan otomatis oleh BuildWise PC Store.', $csv);

            $xlsx = $this->withHeader('Authorization', 'Bearer '.$this->token)
                ->get("/api/admin/finance/{$kind}?{$query}&format=xlsx")
                ->assertOk();

            $this->assertStringContainsString(
                "{$meta['file']}-2031-06-01-2031-06-30.xlsx",
                (string) $xlsx->headers->get('content-disposition'),
            );

            [$sheet, $workbook] = $this->readXlsxSheet($xlsx->streamedContent());

            $this->assertStringContainsString($meta['sheet'], $workbook);
            $this->assertStringContainsString($meta['title'], $sheet);
            $this->assertStringContainsString('BuildWise PC Store', $sheet);
            $this->assertStringContainsString('Bali, Indonesia', $sheet);
            $this->assertStringContainsString('Dicetak oleh: Finance Periode', $sheet);
            $this->assertStringContainsString('WITA', $sheet);
            $this->assertStringContainsString('Dibuat oleh,', $sheet);
            $this->assertStringContainsString('Dokumen ini dihasilkan otomatis oleh BuildWise PC Store.', $sheet);
        }
    }

    public function test_profit_loss_applies_pph_rate_to_positive_profit_only(): void
    {
        Setting::create(['key' => 'store', 'value' => ['pph_rate' => 22]]);

        $this->makeOrder('2031-08-10 10:00:00');
        $expense = OperatingExpense::create([
            'expense_date' => Carbon::parse('2031-08-12'),
            'category' => 'iklan',
            'description' => 'Iklan uji PPh',
            'amount' => 100_000,
        ]);
        $this->expenseIds[] = (string) $expense->_id;

        $this->getReport('profit-loss', '2031-08-01', '2031-08-31')
            ->assertOk()
            ->assertJsonPath('data.profit', 300_000)
            ->assertJsonPath('data.operating_expenses', 100_000)
            ->assertJsonPath('data.net_profit', 200_000)
            ->assertJsonPath('data.tax_rate_percent', 22)
            ->assertJsonPath('data.income_tax', 44_000)
            ->assertJsonPath('data.net_profit_after_tax', 156_000)
            ->assertJsonPath('data.net_profit_after_tax_margin_percent', 17.33);

        $loss = OperatingExpense::create([
            'expense_date' => Carbon::parse('2031-09-05'),
            'category' => 'sewa',
            'description' => 'Sewa uji rugi',
            'amount' => 50_000,
        ]);
        $this->expenseIds[] = (string) $loss->_id;

        $this->getReport('profit-loss', '2031-09-01', '2031-09-30')
            ->assertOk()
            ->assertJsonPath('data.net_profit', -50_000)
            ->assertJsonPath('data.income_tax', 0)
            ->assertJsonPath('data.net_profit_after_tax', -50_000);

        $csv = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->get('/api/admin/finance/profit-loss?from=2031-08-01&to=2031-08-31&format=csv')
            ->assertOk()
            ->streamedContent();

        $this->assertStringContainsString('Laba sebelum pajak (EBT)', $csv);
        $this->assertStringContainsString('Laba bersih setelah pajak', $csv);
        $this->assertStringContainsString('44000', $csv);
        $this->assertStringContainsString('156000', $csv);
    }

    public function test_tax_report_includes_input_vat_from_purchases_and_tax_payable(): void
    {
        $this->makeOrder('2031-10-05 10:00:00');
        [$product] = $this->makeProduct();

        $first = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/admin/finance/purchases', [
                'supplier' => 'PT Pajak Masukan',
                'invoice_number' => 'PO-PPN-1',
                'purchase_date' => '2031-10-06',
                'tax_rate' => 11,
                'tax_included' => false,
                'items' => [
                    ['product_id' => (string) $product->_id, 'qty' => 2, 'unit_cost' => 500_000],
                ],
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.total_amount', 1_000_000)
            ->assertJsonPath('data.tax_rate', 11)
            ->assertJsonPath('data.tax_included', false)
            ->assertJsonPath('data.tax_amount', 110_000)
            ->assertJsonPath('data.dpp_amount', 1_000_000)
            ->assertJsonPath('data.grand_total', 1_110_000);

        $this->purchaseIds[] = (string) $first->json('data.id');

        $second = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/admin/finance/purchases', [
                'supplier' => 'CV Termasuk PPN',
                'invoice_number' => 'PO-PPN-2',
                'purchase_date' => '2031-10-07',
                'tax_rate' => 11,
                'tax_included' => true,
                'items' => [
                    ['product_id' => (string) $product->_id, 'qty' => 1, 'unit_cost' => 555_000],
                ],
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.total_amount', 555_000)
            ->assertJsonPath('data.tax_amount', 55_000)
            ->assertJsonPath('data.dpp_amount', 500_000)
            ->assertJsonPath('data.grand_total', 555_000);

        $this->purchaseIds[] = (string) $second->json('data.id');

        $this->getReport('tax', '2031-10-01', '2031-10-31')
            ->assertOk()
            ->assertJsonPath('data.ppn', 101_576.58)
            ->assertJsonPath('data.input_purchases_count', 2)
            ->assertJsonPath('data.input_dpp', 1_500_000)
            ->assertJsonPath('data.input_ppn', 165_000)
            ->assertJsonPath('data.input_total', 1_665_000)
            ->assertJsonPath('data.tax_payable', -63_423.42)
            ->assertJsonPath('data.input_taxes.0.invoice_number', 'PO-PPN-1')
            ->assertJsonPath('data.input_taxes.1.invoice_number', 'PO-PPN-2');

        $csv = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->get('/api/admin/finance/tax?from=2031-10-01&to=2031-10-31&format=csv')
            ->assertOk()
            ->streamedContent();

        $this->assertStringContainsString('PPN Masukan', $csv);
        $this->assertStringContainsString('PO-PPN-1', $csv);
        $this->assertStringContainsString('-63423.42', $csv);

        $cash = $this->getReport('cash-flow', '2031-10-01', '2031-10-31');
        $cash->assertOk()
            ->assertJsonPath('data.cash_in', 1_025_000)
            ->assertJsonPath('data.purchases', 1_665_000)
            ->assertJsonPath('data.net_cash_flow', -640_000);
    }

    public function test_reconciliation_estimates_gateway_fee_from_settings(): void
    {
        [$bankTransfer] = $this->makeOrder('2031-06-01 09:00:00');
        [$qris] = $this->makeOrder('2031-06-02 09:00:00');
        [$creditCard] = $this->makeOrder('2031-06-03 09:00:00');
        [$refunded] = $this->makeOrder('2031-05-15 09:00:00', '2031-06-10 11:00:00');

        Payment::where('order_id', (string) $qris->_id)->update(['payment_method' => 'qris']);
        Payment::where('order_id', (string) $creditCard->_id)->update([
            'payment_method' => 'credit_card',
            'gateway_fee' => 25_000,
        ]);

        $response = $this->getReport('reconciliation', '2031-06-01', '2031-06-30');

        $response->assertOk()
            ->assertJsonPath('data.payments_count', 4)
            ->assertJsonPath('data.payments_total', 4_100_000)
            ->assertJsonPath('data.gateway_fee_total', 36_175)
            ->assertJsonPath('data.net_received_total', 4_063_825);

        $rows = collect($response->json('data.rows'))->keyBy('order_number');

        $this->assertSame(4_000.0, (float) $rows[$bankTransfer->order_number]['gateway_fee']);
        $this->assertTrue($rows[$bankTransfer->order_number]['gateway_fee_estimated']);
        $this->assertSame(1_021_000.0, (float) $rows[$bankTransfer->order_number]['net_received']);

        $this->assertSame(7_175.0, (float) $rows[$qris->order_number]['gateway_fee']);
        $this->assertTrue($rows[$qris->order_number]['gateway_fee_estimated']);

        $this->assertSame(25_000.0, (float) $rows[$creditCard->order_number]['gateway_fee']);
        $this->assertFalse($rows[$creditCard->order_number]['gateway_fee_estimated']);

        $this->assertSame(0.0, (float) $rows[$refunded->order_number]['gateway_fee']);
        $this->assertFalse($rows[$refunded->order_number]['gateway_fee_estimated']);
    }

    public function test_comparison_uses_previous_period_of_equal_length(): void
    {
        $this->makeOrder('2031-12-01 10:00:00');
        $this->makeOrder('2031-12-12 10:00:00');
        $this->makeOrder('2031-12-13 10:00:00');

        $response = $this->getReport('comparison', '2031-12-10', '2031-12-19');

        $response->assertOk()
            ->assertJsonPath('data.period.from', '2031-12-10')
            ->assertJsonPath('data.period.to', '2031-12-19')
            ->assertJsonPath('data.previous_period.from', '2031-11-30')
            ->assertJsonPath('data.previous_period.to', '2031-12-09')
            ->assertJsonPath('data.days', 10);

        $rows = collect($response->json('data.rows'))->keyBy('key');

        $this->assertSame(1_800_000, (int) $rows['revenue_net_after_refunds']['current']);
        $this->assertSame(900_000, (int) $rows['revenue_net_after_refunds']['previous']);
        $this->assertSame(900_000, (int) $rows['revenue_net_after_refunds']['change']);
        $this->assertEquals(100, $rows['revenue_net_after_refunds']['change_percent']);

        $this->assertSame(2, $rows['orders_count']['current']);
        $this->assertSame(1, $rows['orders_count']['previous']);
        $this->assertSame(1, $rows['orders_count']['change']);

        $this->assertSame(600_000, (int) $rows['net_profit_after_tax']['current']);
        $this->assertSame(300_000, (int) $rows['net_profit_after_tax']['previous']);

        $this->assertNull($rows['income_tax']['change_percent']);
    }

    /**
     * @return array{0: Product}
     */
    private function makeProduct(): array
    {
        $product = Product::create([
            'category' => 'CPU',
            'brand' => 'TestBrand',
            'name' => 'Produk Pajak '.uniqid(),
            'price' => 1_000_000,
            'discount_price' => 900_000,
            'hpp' => 600_000,
            'stock' => 10,
            'specs' => [],
        ]);
        $this->productIds[] = (string) $product->_id;

        return [$product];
    }

    private function getReport(string $kind, string $from, string $to, string $extra = ''): TestResponse
    {
        $query = "from={$from}&to={$to}".($extra !== '' ? "&{$extra}" : '');

        return $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->getJson("/api/admin/finance/{$kind}?{$query}");
    }

    /**
     * @return array{0: Order, 1: Product}
     */
    private function makeOrder(
        string $paidAt,
        ?string $refundedAt = null,
        string $orderStatus = 'processing',
        string $paymentStatus = 'paid',
        ?float $paymentAmount = null,
    ): array {
        $product = Product::create([
            'category' => 'CPU',
            'brand' => 'TestBrand',
            'name' => 'Produk Periode '.uniqid(),
            'price' => 1_000_000,
            'discount_price' => 900_000,
            'hpp' => 600_000,
            'stock' => 10,
            'specs' => [],
        ]);
        $this->productIds[] = (string) $product->_id;

        if ($refundedAt !== null) {
            $orderStatus = 'refunded';
            $paymentStatus = 'refunded';
        }

        $order = Order::create([
            'user_id' => (string) $this->financeUser->_id,
            'order_number' => 'ORD-FIN-'.uniqid(),
            'subtotal' => 900_000,
            'shipping_fee' => 25_000,
            'total_amount' => 1_025_000,
            'status' => $orderStatus,
            'shipping_address' => 'Jl. Laporan No. 1',
        ]);
        $this->orderIds[] = (string) $order->_id;

        OrderItem::create([
            'order_id' => (string) $order->_id,
            'product_id' => (string) $product->_id,
            'source_type' => 'catalog',
            'qty' => 1,
            'price_snapshot' => 900_000,
            'price_list_snapshot' => 1_000_000,
            'hpp_snapshot' => 600_000,
        ]);

        Payment::create([
            'order_id' => (string) $order->_id,
            'payment_method' => 'bank_transfer',
            'gateway_provider' => 'midtrans',
            'gateway_transaction_id' => 'TRX-FIN-'.uniqid(),
            'amount' => $paymentAmount ?? 1_025_000,
            'status' => $paymentStatus,
            'paid_at' => Carbon::parse($paidAt),
            'refunded_at' => $refundedAt !== null ? Carbon::parse($refundedAt) : null,
        ]);

        return [$order, $product];
    }

    /**
     * @return array{0: string, 1: string}
     */
    private function readXlsxSheet(string $binary): array
    {
        $path = tempnam(sys_get_temp_dir(), 'xlsx-test-');
        $this->assertNotFalse($path);
        file_put_contents($path, $binary);

        $zip = new ZipArchive;
        $this->assertSame(true, $zip->open($path));

        $workbook = $zip->getFromName('xl/workbook.xml');
        $sheet = $zip->getFromName('xl/worksheets/sheet1.xml');
        $zip->close();
        @unlink($path);

        $this->assertIsString($workbook);
        $this->assertIsString($sheet);
        $this->assertNotFalse(simplexml_load_string($workbook));
        $this->assertNotFalse(simplexml_load_string($sheet));

        return [$sheet, $workbook];
    }
}
