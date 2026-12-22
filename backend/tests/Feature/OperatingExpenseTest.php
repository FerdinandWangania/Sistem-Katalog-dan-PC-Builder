<?php

namespace Tests\Feature;

use App\Models\OperatingExpense;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class OperatingExpenseTest extends TestCase
{
    /** @var list<string> */
    private array $userIds = [];

    /** @var list<string> */
    private array $expenseIds = [];

    private User $financeUser;

    private string $financeToken;

    private string $adminToken;

    protected function setUp(): void
    {
        parent::setUp();

        $this->financeUser = $this->makeUser('keuangan');
        $this->financeToken = $this->tokenFor($this->financeUser);
        $this->adminToken = $this->tokenFor($this->makeUser('admin'));
    }

    protected function tearDown(): void
    {
        OperatingExpense::whereIn('_id', $this->expenseIds)->delete();
        User::whereIn('_id', $this->userIds)->delete();

        parent::tearDown();
    }

    public function test_finance_user_can_create_list_update_and_delete_expense(): void
    {
        $today = '2031-03-15';

        $created = $this->withHeader('Authorization', 'Bearer '.$this->financeToken)
            ->postJson('/api/admin/finance/expenses', [
                'expense_date' => $today,
                'category' => 'listrik_internet',
                'description' => 'Tagihan listrik toko',
                'amount' => 250_000,
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.category', 'listrik_internet')
            ->assertJsonPath('data.category_label', 'Listrik & Internet')
            ->assertJsonPath('data.amount', 250000)
            ->assertJsonPath('data.date', $today)
            ->assertJsonPath('data.created_by_name', $this->financeUser->name);

        $id = (string) $created->json('data.id');
        $this->expenseIds[] = $id;

        $listed = $this->withHeader('Authorization', 'Bearer '.$this->financeToken)
            ->getJson("/api/admin/finance/expenses?from={$today}&to={$today}")
            ->assertOk()
            ->assertJsonPath('data.count', 1)
            ->assertJsonPath('data.total', 250000)
            ->assertJsonPath('data.expenses.0.id', $id);

        $this->assertNotEmpty($listed->json('data.expenses'));

        $this->withHeader('Authorization', 'Bearer '.$this->financeToken)
            ->putJson("/api/admin/finance/expenses/{$id}", [
                'expense_date' => $today,
                'category' => 'lainnya',
                'description' => 'Biaya kebersihan',
                'amount' => 300_000,
            ])
            ->assertOk()
            ->assertJsonPath('data.category', 'lainnya')
            ->assertJsonPath('data.description', 'Biaya kebersihan')
            ->assertJsonPath('data.amount', 300000)
            ->assertJsonPath('data.updated_by_name', $this->financeUser->name);

        $this->withHeader('Authorization', 'Bearer '.$this->financeToken)
            ->deleteJson("/api/admin/finance/expenses/{$id}")
            ->assertOk();

        $this->withHeader('Authorization', 'Bearer '.$this->financeToken)
            ->getJson("/api/admin/finance/expenses?from={$today}&to={$today}")
            ->assertOk()
            ->assertJsonPath('data.count', 0)
            ->assertJsonPath('data.total', 0);
    }

    public function test_expense_validation_rejects_invalid_payload(): void
    {
        $this->withHeader('Authorization', 'Bearer '.$this->financeToken)
            ->postJson('/api/admin/finance/expenses', [
                'expense_date' => '',
                'category' => 'tidak_ada',
                'description' => '',
                'amount' => 0,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['expense_date', 'category', 'description', 'amount']);
    }

    public function test_expense_endpoints_are_restricted_to_finance_roles(): void
    {
        $today = now()->toDateString();

        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->getJson("/api/admin/finance/expenses?from={$today}&to={$today}")
            ->assertStatus(403);

        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->postJson('/api/admin/finance/expenses', [
                'expense_date' => $today,
                'category' => 'sewa',
                'description' => 'Sewa ruko',
                'amount' => 1_000_000,
            ])
            ->assertStatus(403);
    }

    private function makeUser(string $role): User
    {
        $user = User::create([
            'name' => 'Uji Biaya '.$role,
            'email' => 'expense-'.$role.'-'.uniqid().'@example.com',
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
