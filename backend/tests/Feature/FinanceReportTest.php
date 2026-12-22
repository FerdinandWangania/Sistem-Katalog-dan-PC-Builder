<?php

namespace Tests\Feature;

use App\Models\OperatingExpense;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;
use ZipArchive;

class FinanceReportTest extends TestCase
{
    private User $financeUser;

    private Product $product;

    private Order $order;

    private string $token;

    private string $period;

    private ?Setting $previousSettings = null;

    /** @var list<string> */
    private array $expenseIds = [];

    protected function setUp(): void
    {
        parent::setUp();

        // Laporan PPN harus diuji dengan default config, bukan override tersimpan.
        $this->previousSettings = Setting::where('key', 'store')->first();
        Setting::where('key', 'store')->delete();

        $this->financeUser = User::create([
            'name' => 'Finance Test',
            'email' => 'finance-'.uniqid().'@example.com',
            'password' => Hash::make('Secret123!'),
            'role' => 'keuangan',
            'email_verified_at' => now(),
        ]);

        $this->token = $this->postJson('/api/login', [
            'email' => $this->financeUser->email,
            'password' => 'Secret123!',
        ])->json('data.token');

        $this->product = Product::create([
            'category' => 'CPU',
            'brand' => 'TestBrand',
            'name' => 'Produk Finance '.uniqid(),
            'price' => 1_000_000,
            'discount_price' => 900_000,
            'hpp' => 600_000,
            'stock' => 10,
            'specs' => [],
        ]);

        $this->order = Order::create([
            'user_id' => (string) $this->financeUser->_id,
            'order_number' => 'ORD-TEST-'.uniqid(),
            'subtotal' => 900_000,
            'shipping_fee' => 25_000,
            'total_amount' => 1_025_000,
            'status' => 'processing',
            'shipping_address' => 'Jl. Finance No. 1',
        ]);

        OrderItem::create([
            'order_id' => (string) $this->order->_id,
            'product_id' => (string) $this->product->_id,
            'source_type' => 'catalog',
            'qty' => 1,
            'price_snapshot' => 900_000,
            'price_list_snapshot' => 1_000_000,
            'hpp_snapshot' => 600_000,
        ]);

        Payment::create([
            'order_id' => (string) $this->order->_id,
            'gateway_provider' => 'midtrans',
            'gateway_transaction_id' => 'TRX-TEST-'.uniqid(),
            'amount' => 1_025_000,
            'status' => 'paid',
            'paid_at' => now(),
        ]);

        $this->period = now()->toDateString();
    }

    protected function tearDown(): void
    {
        OrderItem::where('order_id', (string) $this->order->_id)->delete();
        Payment::where('order_id', (string) $this->order->_id)->delete();
        Order::where('_id', (string) $this->order->_id)->delete();
        OperatingExpense::whereIn('_id', $this->expenseIds)->delete();
        $this->product->delete();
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

    public function test_profit_loss_report(): void
    {
        $response = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->getJson("/api/admin/finance/profit-loss?from={$this->period}&to={$this->period}");

        $response->assertOk()
            ->assertJsonPath('data.revenue_gross', 1_000_000)
            ->assertJsonPath('data.discount_total', 100_000)
            ->assertJsonPath('data.revenue_net', 900_000)
            ->assertJsonPath('data.cogs', 600_000)
            ->assertJsonPath('data.profit', 300_000)
            ->assertJsonPath('data.profit_margin_percent', 33.33);
    }

    public function test_tax_report_uses_inclusive_ppn(): void
    {
        $response = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->getJson("/api/admin/finance/tax?from={$this->period}&to={$this->period}");

        $response->assertOk()
            ->assertJsonPath('data.tax_rate_percent', 11)
            ->assertJsonPath('data.gross_amount', 1_025_000)
            ->assertJsonPath('data.dpp', 923_423.42)
            ->assertJsonPath('data.ppn', 101_576.58);
    }

    public function test_margin_report_per_category(): void
    {
        $response = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->getJson("/api/admin/finance/margin?group_by=category&from={$this->period}&to={$this->period}");

        $response->assertOk()
            ->assertJsonPath('data.group_by', 'category')
            ->assertJsonPath('data.rows.0.label', 'CPU')
            ->assertJsonPath('data.rows.0.revenue', 900_000)
            ->assertJsonPath('data.rows.0.cogs', 600_000)
            ->assertJsonPath('data.rows.0.profit', 300_000)
            ->assertJsonPath('data.rows.0.margin_percent', 33.33);
    }

    public function test_report_can_be_exported_as_csv(): void
    {
        $response = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->get("/api/admin/finance/profit-loss?from={$this->period}&to={$this->period}&format=csv");

        $response->assertOk();
        $content = $response->streamedContent();

        $this->assertStringContainsString('text/csv', (string) $response->headers->get('content-type'));
        $this->assertStringStartsWith("\xEF\xBB\xBF", $content);
        $this->assertStringContainsString('Metrik', $content);
        $this->assertStringContainsString('Pendapatan bersih', $content);
        $this->assertStringContainsString('Laba kotor', $content);
        $this->assertStringContainsString('Biaya operasional', $content);
        $this->assertStringContainsString('Laba bersih', $content);
    }

    public function test_profit_loss_subtracts_operating_expenses_for_net_profit(): void
    {
        $this->makeExpense($this->period, 100_000, 'iklan');

        $response = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->getJson("/api/admin/finance/profit-loss?from={$this->period}&to={$this->period}");

        $response->assertOk()
            ->assertJsonPath('data.profit', 300_000)
            ->assertJsonPath('data.profit_margin_percent', 33.33)
            ->assertJsonPath('data.operating_expenses', 100_000)
            ->assertJsonPath('data.operating_expenses_count', 1)
            ->assertJsonPath('data.net_profit', 200_000)
            ->assertJsonPath('data.net_profit_margin_percent', 22.22);

        $excel = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->get("/api/admin/finance/profit-loss?from={$this->period}&to={$this->period}&format=xlsx")
            ->assertOk();

        [$sheet] = $this->readXlsxSheet($excel->streamedContent());

        $this->assertStringContainsString('Biaya operasional', $sheet);
        $this->assertStringContainsString('Laba bersih', $sheet);
        $this->assertStringContainsString('<v>100000</v>', $sheet);
        $this->assertStringContainsString('<v>200000</v>', $sheet);
        $this->assertStringContainsString('<v>22.22</v>', $sheet);
    }

    public function test_profit_loss_without_paid_orders_still_counts_operating_expenses(): void
    {
        $this->makeExpense('2020-01-15', 50_000, 'sewa');

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->getJson('/api/admin/finance/profit-loss?from=2020-01-15&to=2020-01-15')
            ->assertOk()
            ->assertJsonPath('data.orders_count', 0)
            ->assertJsonPath('data.revenue_net', 0)
            ->assertJsonPath('data.operating_expenses', 50_000)
            ->assertJsonPath('data.net_profit', -50_000)
            ->assertJsonPath('data.net_profit_margin_percent', 0);
    }

    private function makeExpense(string $date, float $amount, string $category): OperatingExpense
    {
        $expense = OperatingExpense::create([
            'expense_date' => Carbon::parse($date)->startOfDay(),
            'category' => $category,
            'description' => 'Biaya uji laporan',
            'amount' => $amount,
        ]);

        $this->expenseIds[] = (string) $expense->_id;

        return $expense;
    }

    public function test_profit_loss_report_can_be_exported_to_excel(): void
    {
        $response = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->get("/api/admin/finance/profit-loss?from={$this->period}&to={$this->period}&format=xlsx");

        $response->assertOk();
        $this->assertStringContainsString('spreadsheetml.sheet', (string) $response->headers->get('content-type'));
        $this->assertStringContainsString(
            "laba-rugi-{$this->period}-{$this->period}.xlsx",
            (string) $response->headers->get('content-disposition'),
        );

        [$sheet, $workbook] = $this->readXlsxSheet($response->streamedContent());

        $this->assertStringContainsString('Laba Rugi', $workbook);
        $this->assertStringContainsString('LAPORAN LABA RUGI', $sheet);
        $this->assertStringContainsString('BuildWise PC Store', $sheet);
        $this->assertStringContainsString('Dicetak oleh: Finance Test', $sheet);
        $this->assertStringContainsString('Dibuat oleh,', $sheet);
        $this->assertStringContainsString('Dokumen ini dihasilkan otomatis oleh BuildWise PC Store.', $sheet);
        $this->assertStringContainsString('Pendapatan bersih', $sheet);
        $this->assertStringContainsString('<v>900000</v>', $sheet);
        $this->assertStringContainsString('<v>300000</v>', $sheet);
        $this->assertStringContainsString('<v>33.33</v>', $sheet);
    }

    public function test_all_report_exports_use_uniform_template(): void
    {
        $queries = [
            'profit-loss' => "from={$this->period}&to={$this->period}",
            'tax' => "from={$this->period}&to={$this->period}",
            'margin' => "group_by=category&from={$this->period}&to={$this->period}",
            'cash-flow' => "from={$this->period}&to={$this->period}",
            'reconciliation' => "from={$this->period}&to={$this->period}",
        ];
        $titles = [
            'profit-loss' => 'LAPORAN LABA RUGI',
            'tax' => 'LAPORAN PPN KELUARAN',
            'margin' => 'LAPORAN MARGIN',
            'cash-flow' => 'LAPORAN ARUS KAS',
            'reconciliation' => 'LAPORAN REKONSILIASI PEMBAYARAN',
        ];

        foreach ($queries as $kind => $query) {
            $csv = $this->withHeader('Authorization', 'Bearer '.$this->token)
                ->get("/api/admin/finance/{$kind}?{$query}&format=csv")
                ->assertOk()
                ->streamedContent();

            $this->assertStringStartsWith("\xEF\xBB\xBF", $csv);
            $this->assertStringContainsString('BuildWise PC Store', $csv);
            $this->assertStringContainsString('Bali, Indonesia', $csv);
            $this->assertStringContainsString('0361-1234567', $csv);
            $this->assertStringContainsString($titles[$kind], $csv);
            $this->assertStringContainsString('Periode ', $csv);
            $this->assertStringContainsString('Dicetak oleh: Finance Test', $csv);
            $this->assertStringContainsString('WITA', $csv);
            $this->assertStringNotContainsString('WIB', $csv);
            $this->assertStringContainsString('Dibuat oleh,', $csv);
            $this->assertStringContainsString('Staff Keuangan', $csv);
            $this->assertStringContainsString('Dokumen ini dihasilkan otomatis oleh BuildWise PC Store.', $csv);

            $xlsx = $this->withHeader('Authorization', 'Bearer '.$this->token)
                ->get("/api/admin/finance/{$kind}?{$query}&format=xlsx")
                ->assertOk()
                ->streamedContent();

            [$sheet] = $this->readXlsxSheet($xlsx);
            $this->assertStringContainsString('xl/media/image1.png', $xlsx);
            $this->assertStringContainsString('<drawing r:id="rId1"/>', $sheet);
            $this->assertStringContainsString($titles[$kind], $sheet);
            $this->assertStringContainsString('BuildWise PC Store', $sheet);
            $this->assertStringContainsString('Bali, Indonesia', $sheet);
            $this->assertStringContainsString('0361-1234567', $sheet);
            $this->assertStringContainsString('Dicetak oleh: Finance Test', $sheet);
            $this->assertStringContainsString('WITA', $sheet);
            $this->assertStringNotContainsString('Jakarta', $sheet);
            $this->assertStringContainsString('Dibuat oleh,', $sheet);
            $this->assertStringContainsString('Dokumen ini dihasilkan otomatis oleh BuildWise PC Store.', $sheet);
        }
    }

    public function test_all_reports_can_be_exported_as_pdf(): void
    {
        $queries = [
            'profit-loss' => "from={$this->period}&to={$this->period}",
            'tax' => "from={$this->period}&to={$this->period}",
            'margin' => "group_by=category&from={$this->period}&to={$this->period}",
            'cash-flow' => "from={$this->period}&to={$this->period}",
            'reconciliation' => "from={$this->period}&to={$this->period}",
        ];
        $titles = [
            'profit-loss' => 'LAPORAN LABA RUGI',
            'tax' => 'LAPORAN PPN KELUARAN',
            'margin' => 'LAPORAN MARGIN',
            'cash-flow' => 'LAPORAN ARUS KAS',
            'reconciliation' => 'LAPORAN REKONSILIASI PEMBAYARAN',
        ];

        foreach ($queries as $kind => $query) {
            $response = $this->withHeader('Authorization', 'Bearer '.$this->token)
                ->get("/api/admin/finance/{$kind}?{$query}&format=pdf")
                ->assertOk();

            $this->assertStringContainsString('application/pdf', (string) $response->headers->get('content-type'));
            $this->assertStringContainsString('.pdf', (string) $response->headers->get('content-disposition'));

            $content = $response->streamedContent();

            $this->assertStringStartsWith('%PDF-1.4', $content);
            $this->assertStringContainsString($titles[$kind], $content);
            $this->assertStringContainsString('BuildWise PC Store', $content);
            $this->assertStringContainsString('Bali, Indonesia', $content);
            $this->assertStringContainsString('0361-1234567', $content);
            $this->assertStringContainsString('Dicetak oleh: Finance Test', $content);
            $this->assertStringContainsString('WITA', $content);
            $this->assertStringContainsString('Dibuat oleh,', $content);
            $this->assertStringContainsString('Staff Keuangan', $content);
            $this->assertStringContainsString('Dokumen ini dihasilkan otomatis oleh BuildWise PC Store.', $content);
            $this->assertStringContainsString('/Subtype /Image', $content);
            $this->assertStringContainsString('/SMask', $content);
            $this->assertStringContainsString('Halaman 1 dari', $content);
        }
    }

    public function test_tax_report_can_be_exported_to_excel(): void
    {
        $response = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->get("/api/admin/finance/tax?from={$this->period}&to={$this->period}&format=xlsx");

        $response->assertOk();
        $this->assertStringContainsString('spreadsheetml.sheet', (string) $response->headers->get('content-type'));
        $this->assertStringContainsString(
            "ppn-keluaran-{$this->period}-{$this->period}.xlsx",
            (string) $response->headers->get('content-disposition'),
        );

        [$sheet, $workbook] = $this->readXlsxSheet($response->streamedContent());

        $this->assertStringContainsString('PPN Keluaran', $workbook);
        $this->assertStringContainsString((string) $this->order->order_number, $sheet);
        $this->assertStringContainsString('TOTAL', $sheet);
        $this->assertStringContainsString('<v>1025000</v>', $sheet);
        $this->assertStringContainsString('<v>923423.42</v>', $sheet);
        $this->assertStringContainsString('<v>101576.58</v>', $sheet);

        $date = \DateTimeImmutable::createFromFormat('!Y-m-d', $this->period, new \DateTimeZone('UTC'));
        $serial = (int) round(((float) $date->format('U')) / 86400) + 25569;
        $this->assertStringContainsString('<v>'.$serial.'</v>', $sheet);
    }

    public function test_margin_report_can_be_exported_to_excel(): void
    {
        $response = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->get("/api/admin/finance/margin?group_by=category&from={$this->period}&to={$this->period}&format=xlsx");

        $response->assertOk();
        $this->assertStringContainsString('spreadsheetml.sheet', (string) $response->headers->get('content-type'));
        $this->assertStringContainsString(
            "margin-category-{$this->period}-{$this->period}.xlsx",
            (string) $response->headers->get('content-disposition'),
        );

        [$sheet, $workbook] = $this->readXlsxSheet($response->streamedContent());

        $this->assertStringContainsString('Margin', $workbook);
        $this->assertStringContainsString('CPU', $sheet);
        $this->assertStringContainsString('TOTAL', $sheet);
        $this->assertStringContainsString('<v>900000</v>', $sheet);
        $this->assertStringContainsString('<v>600000</v>', $sheet);
        $this->assertStringContainsString('<v>33.33</v>', $sheet);
    }

    public function test_margin_csv_escapes_formula_like_group_label(): void
    {
        $this->product->update(['name' => '=1+1']);

        $response = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->get("/api/admin/finance/margin?group_by=product&from={$this->period}&to={$this->period}&format=csv");

        $response->assertOk();
        $content = $response->streamedContent();

        $this->assertStringContainsString("'=1+1", $content);
        $this->assertStringContainsString('TOTAL', $content);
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

        $contentTypes = $zip->getFromName('[Content_Types].xml');
        $workbook = $zip->getFromName('xl/workbook.xml');
        $styles = $zip->getFromName('xl/styles.xml');
        $sheet = $zip->getFromName('xl/worksheets/sheet1.xml');
        $zip->close();
        @unlink($path);

        $this->assertIsString($contentTypes);
        $this->assertIsString($workbook);
        $this->assertIsString($styles);
        $this->assertIsString($sheet);

        foreach ([$contentTypes, $workbook, $styles, $sheet] as $xml) {
            $this->assertNotFalse(simplexml_load_string($xml));
        }

        return [$sheet, $workbook];
    }
}
