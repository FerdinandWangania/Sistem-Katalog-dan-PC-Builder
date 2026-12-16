<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AdminLoginTest extends TestCase
{
    /** @var array<int, string> */
    private array $userIds = [];

    protected function tearDown(): void
    {
        User::whereIn('_id', $this->userIds)->delete();

        parent::tearDown();
    }

    public function test_customer_is_forbidden_from_admin_login(): void
    {
        $customer = $this->makeUser('customer');

        $this->postJson('/api/admin/login', [
            'email' => $customer->email,
            'password' => 'Secret123!',
        ])->assertForbidden()->assertJsonPath('status', 'error');
    }

    public function test_admin_and_finance_can_use_admin_login(): void
    {
        $admin = $this->makeUser('admin');
        $finance = $this->makeUser('keuangan');

        $this->postJson('/api/admin/login', [
            'email' => $admin->email,
            'password' => 'Secret123!',
        ])->assertOk()
            ->assertJsonPath('data.user.role', 'admin')
            ->assertJsonStructure(['data' => ['token', 'user']]);

        $this->postJson('/api/admin/login', [
            'email' => $finance->email,
            'password' => 'Secret123!',
        ])->assertOk()->assertJsonPath('data.user.role', 'keuangan');
    }

    public function test_admin_login_has_own_rate_limit(): void
    {
        $admin = $this->makeUser('admin');

        for ($i = 1; $i <= 5; $i++) {
            $this->postJson('/api/admin/login', [
                'email' => $admin->email,
                'password' => 'salah',
            ])->assertUnauthorized();
        }

        $this->postJson('/api/admin/login', [
            'email' => $admin->email,
            'password' => 'salah',
        ])->assertStatus(429);
    }

    private function makeUser(string $role): User
    {
        $user = User::create([
            'name' => 'Uji Admin Login '.$role,
            'email' => 'admin-login-'.$role.'-'.uniqid().'@example.com',
            'password' => Hash::make('Secret123!'),
            'role' => $role,
            'password_set' => true,
            'must_change_password' => false,
            'email_verified_at' => now(),
        ]);

        $this->userIds[] = (string) $user->_id;

        return $user;
    }
}
