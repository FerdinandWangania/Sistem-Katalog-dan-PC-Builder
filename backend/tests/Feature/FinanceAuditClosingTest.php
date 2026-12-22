<?php

namespace Tests\Feature;

use App\Models\FinanceAuditLog;
use App\Models\OperatingExpense;
use App\Models\PeriodClosing;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class FinanceAuditClosingTest extends TestCase
{
    private User $financeUser;

    private string $token;

    private ?Setting $previousSettings = null;

    /** @var list<string> */
    private array $userIds = [];

    /** @var list<string> */
    private array $expenseIds = [];

    /** @var list<string> */
    private array $purchaseIds = [];

    /** @var list<string> */
    private array $productIds = [];

    /** @var list<string> */
    private array $closingIds = [];

    protected function setUp(): void
    {
        parent::setUp();

        $this->previousSettings = Setting::where('key', 'store')->first();
        Setting::where('key', 'store')->delete();

        $this->financeUser = $this->makeUser('Finance Audit', 'keuangan');
        $this->token = $this->tokenFor($this->financeUser);
    }

    protected function tearDown(): void
    {
        PeriodClosing::whereIn('_id', $this->closingIds)->delete();
        PeriodClosing::whereIn('period', ['2020-02', '2020-04'])->delete();
        FinanceAuditLog::whereIn('user_id', $this->userIds)->delete();
        OperatingExpense::whereIn('_id', $this->expenseIds)->delete();
        Purchase::whereIn('_id', $this->purchaseIds)->delete();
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

    public function test_finance_can_close_period_list_it_and_cannot_close_twice(): void
    {
        $this->createExpense('2020-02-10', 50_000, 'Sewa uji tutup buku');

        $response = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/admin/finance/closings', [
                'period' => '2020-02',
                'notes' => 'Tutup buku uji',
            ])
            ->assertCreated()
            ->assertJsonPath('data.period', '2020-02')
            ->assertJsonPath('data.period_start', '2020-02-01')
            ->assertJsonPath('data.period_end', '2020-02-29')
            ->assertJsonPath('data.summary.operating_expenses', 50_000)
            ->assertJsonPath('data.summary.net_profit', -50_000)
            ->assertJsonPath('data.summary.net_profit_after_tax', -50_000)
            ->assertJsonPath('data.summary.tax_payable', 0)
            ->assertJsonPath('data.summary.net_cash_flow', -50_000)
            ->assertJsonPath('data.notes', 'Tutup buku uji')
            ->assertJsonPath('data.closed_by_name', 'Finance Audit');

        $this->closingIds[] = (string) $response->json('data.id');

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->getJson('/api/admin/finance/closings')
            ->assertOk()
            ->assertJsonPath('data.0.period', '2020-02')
            ->assertJsonPath('data.0.closed_by_name', 'Finance Audit');

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/admin/finance/closings', ['period' => '2020-02'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('period');

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/admin/finance/closings', ['period' => '2020-13'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('period');

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/admin/finance/closings', ['period' => now()->addMonth()->format('Y-m')])
            ->assertStatus(422)
            ->assertJsonValidationErrors('period');
    }

    public function test_closed_period_blocks_expense_and_purchase_changes_until_reopened(): void
    {
        $febExpenseId = $this->createExpense('2020-02-10', 50_000, 'Biaya Februari terkunci');
        $closingId = $this->closePeriod('2020-02');
        [$product] = $this->makeProduct();

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/admin/finance/expenses', [
                'expense_date' => '2020-02-15',
                'category' => 'iklan',
                'description' => 'Tidak boleh masuk periode tertutup',
                'amount' => 10_000,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('expense_date');

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->putJson('/api/admin/finance/expenses/'.$febExpenseId, [
                'expense_date' => '2020-02-11',
                'category' => 'sewa',
                'description' => 'Ubah di periode tertutup',
                'amount' => 60_000,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('expense_date');

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->deleteJson('/api/admin/finance/expenses/'.$febExpenseId)
            ->assertStatus(422)
            ->assertJsonValidationErrors('expense_date');

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/admin/finance/purchases', [
                'supplier' => 'Supplier Terkunci',
                'purchase_date' => '2020-02-15',
                'items' => [
                    ['product_id' => (string) $product->_id, 'qty' => 1, 'unit_cost' => 100_000],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('purchase_date');

        $openPurchase = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/admin/finance/purchases', [
                'supplier' => 'Supplier Maret',
                'purchase_date' => '2020-03-05',
                'items' => [
                    ['product_id' => (string) $product->_id, 'qty' => 1, 'unit_cost' => 100_000],
                ],
            ])
            ->assertCreated();
        $this->purchaseIds[] = (string) $openPurchase->json('data.id');

        $this->createExpense('2020-03-05', 20_000, 'Biaya Maret terbuka');

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->deleteJson('/api/admin/finance/closings/'.$closingId)
            ->assertOk();

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->putJson('/api/admin/finance/expenses/'.$febExpenseId, [
                'expense_date' => '2020-02-11',
                'category' => 'sewa',
                'description' => 'Biaya Februari setelah dibuka',
                'amount' => 75_000,
            ])
            ->assertOk()
            ->assertJsonPath('data.amount', 75_000);

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->deleteJson('/api/admin/finance/expenses/'.$febExpenseId)
            ->assertOk();
    }

    public function test_audit_log_records_finance_mutations_and_supports_filters(): void
    {
        $marker = 'QA audit '.uniqid();
        $expenseId = $this->createExpense('2020-04-10', 50_000, $marker);

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->putJson('/api/admin/finance/expenses/'.$expenseId, [
                'expense_date' => '2020-04-11',
                'category' => 'iklan',
                'description' => $marker.' diubah',
                'amount' => 60_000,
            ])
            ->assertOk();

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->deleteJson('/api/admin/finance/expenses/'.$expenseId)
            ->assertOk();

        [$product] = $this->makeProduct();
        $purchase = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/admin/finance/purchases', [
                'supplier' => 'Supplier Audit '.$marker,
                'invoice_number' => 'PO-AUD-'.uniqid(),
                'purchase_date' => '2020-04-12',
                'items' => [
                    ['product_id' => (string) $product->_id, 'qty' => 2, 'unit_cost' => 250_000],
                ],
            ])
            ->assertCreated();
        $this->purchaseIds[] = (string) $purchase->json('data.id');

        $closingId = $this->closePeriod('2020-04');
        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->deleteJson('/api/admin/finance/closings/'.$closingId)
            ->assertOk();

        $superadmin = $this->makeUser('Super Audit', 'superadmin');
        $superToken = $this->tokenFor($superadmin);

        $this->withHeader('Authorization', 'Bearer '.$superToken)
            ->putJson('/api/admin/settings', ['pph_rate' => 21])
            ->assertOk()
            ->assertJsonPath('data.pph_rate', 21);

        $response = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->getJson('/api/admin/finance/audit-logs?per_page=100')
            ->assertOk();

        $logs = collect($response->json('data'));
        $financeActions = $logs->where('user_name', 'Finance Audit')->pluck('action')->all();

        foreach (['expense.created', 'expense.updated', 'expense.deleted', 'purchase.created', 'closing.created', 'closing.reopened'] as $action) {
            $this->assertContains($action, $financeActions, "Aksi {$action} tidak tercatat di jejak audit.");
        }

        $createdExpense = $logs->first(fn (array $log): bool => $log['action'] === 'expense.created' && str_contains((string) $log['description'], $marker));
        $this->assertNotNull($createdExpense);
        $this->assertSame(50_000.0, (float) $createdExpense['amount']);
        $this->assertSame('keuangan', $createdExpense['user_role']);

        $updatedExpense = $logs->first(fn (array $log): bool => $log['action'] === 'expense.updated' && str_contains((string) $log['description'], $marker));
        $this->assertNotNull($updatedExpense);
        $this->assertSame(50_000.0, (float) $updatedExpense['before']['amount']);
        $this->assertSame(60_000.0, (float) $updatedExpense['after']['amount']);

        $settingsLog = $logs->first(fn (array $log): bool => $log['action'] === 'settings.updated' && $log['user_name'] === 'Super Audit');
        $this->assertNotNull($settingsLog);
        $this->assertStringContainsString('pph_rate', (string) $settingsLog['description']);
        $this->assertSame(21, (int) $settingsLog['after']['pph_rate']);

        $searchResponse = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->getJson('/api/admin/finance/audit-logs?search='.rawurlencode($marker).'&action=expense.updated')
            ->assertOk();

        $searchLogs = collect($searchResponse->json('data'));
        $this->assertTrue($searchLogs->isNotEmpty());
        $this->assertTrue($searchLogs->every(fn (array $log): bool => $log['action'] === 'expense.updated'));
    }

    private function closePeriod(string $period): string
    {
        $response = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/admin/finance/closings', ['period' => $period])
            ->assertCreated();

        $id = (string) $response->json('data.id');
        $this->closingIds[] = $id;

        return $id;
    }

    private function createExpense(string $date, float $amount, string $description): string
    {
        $response = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/admin/finance/expenses', [
                'expense_date' => $date,
                'category' => 'sewa',
                'description' => $description,
                'amount' => $amount,
            ])
            ->assertCreated();

        $id = (string) $response->json('data.id');
        $this->expenseIds[] = $id;

        return $id;
    }

    /**
     * @return array{0: Product}
     */
    private function makeProduct(): array
    {
        $product = Product::create([
            'category' => 'CPU',
            'brand' => 'TestBrand',
            'name' => 'Produk Audit '.uniqid(),
            'price' => 500_000,
            'discount_price' => 0,
            'hpp' => 300_000,
            'stock' => 5,
            'specs' => [],
        ]);
        $this->productIds[] = (string) $product->_id;

        return [$product];
    }

    private function makeUser(string $name, string $role): User
    {
        $user = User::create([
            'name' => $name,
            'email' => 'audit-'.strtolower(str_replace(' ', '-', $name)).'-'.uniqid().'@example.com',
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
