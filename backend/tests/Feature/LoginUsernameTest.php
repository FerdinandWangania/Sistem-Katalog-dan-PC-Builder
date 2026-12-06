<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class LoginUsernameTest extends TestCase
{
    /** @var array<int, string> */
    private array $userIds = [];

    protected function tearDown(): void
    {
        User::whereIn('_id', $this->userIds)->delete();

        parent::tearDown();
    }

    public function test_register_accepts_optional_username(): void
    {
        config(['app.debug' => true]);

        $username = 'pengguna.'.uniqid();

        $this->postJson('/api/register', [
            'name' => 'Uji Username',
            'email' => 'username-'.uniqid().'@example.com',
            'username' => $username,
            'password' => 'Secret123!',
        ])->assertCreated()->assertJsonPath('data.user.username', $username);

        $this->userIds[] = (string) User::where('username', $username)->first()->_id;
    }

    public function test_duplicate_username_is_rejected(): void
    {
        config(['app.debug' => true]);

        $email = 'username-duplikat-'.uniqid().'@example.com';
        $this->postJson('/api/register', [
            'name' => 'Pemilik Username',
            'email' => $email,
            'username' => 'duplikat.user',
            'password' => 'Secret123!',
        ])->assertCreated();

        $this->userIds[] = (string) User::where('email', $email)->first()->_id;

        $this->postJson('/api/register', [
            'name' => 'Peniru Username',
            'email' => 'username-tiru-'.uniqid().'@example.com',
            'username' => 'Duplikat.User',
            'password' => 'Secret123!',
        ])->assertStatus(422)->assertJsonValidationErrors('username');
    }

    public function test_login_accepts_identifier_username_or_legacy_email(): void
    {
        config(['app.debug' => true]);

        $email = 'login-username-'.uniqid().'@example.com';
        $this->postJson('/api/register', [
            'name' => 'Login Username',
            'email' => $email,
            'username' => 'masuk.user',
            'password' => 'Secret123!',
        ])->assertCreated();

        $this->userIds[] = (string) User::where('email', $email)->first()->_id;

        $this->postJson('/api/login', [
            'identifier' => 'masuk.user',
            'password' => 'Secret123!',
        ])->assertOk()->assertJsonPath('data.user.username', 'masuk.user');

        $this->postJson('/api/login', [
            'email' => $email,
            'password' => 'Secret123!',
        ])->assertOk()->assertJsonPath('data.user.email', $email);

        $this->postJson('/api/login', [
            'identifier' => 'tidak-ada-'.uniqid(),
            'password' => 'Secret123!',
        ])->assertUnauthorized();
    }

    public function test_two_registrations_without_username_succeed(): void
    {
        config(['app.debug' => true]);

        $emailA = 'tanpa-username-a-'.uniqid().'@example.com';
        $emailB = 'tanpa-username-b-'.uniqid().'@example.com';

        $this->postJson('/api/register', [
            'name' => 'Tanpa Username A',
            'email' => $emailA,
            'password' => 'Secret123!',
        ])->assertCreated()->assertJsonMissingPath('data.user.username');

        $this->postJson('/api/register', [
            'name' => 'Tanpa Username B',
            'email' => $emailB,
            'password' => 'Secret123!',
        ])->assertCreated()->assertJsonMissingPath('data.user.username');

        $userA = User::where('email', $emailA)->firstOrFail();
        $userB = User::where('email', $emailB)->firstOrFail();
        $this->userIds[] = (string) $userA->_id;
        $this->userIds[] = (string) $userB->_id;

        $this->assertArrayNotHasKey('username', $userA->getAttributes());
        $this->assertArrayNotHasKey('username', $userB->getAttributes());
    }

    public function test_two_admin_accounts_without_username_succeed(): void
    {
        $token = $this->makeSuperadminToken();

        $emailA = 'admin-tanpa-username-a-'.uniqid().'@example.com';
        $emailB = 'admin-tanpa-username-b-'.uniqid().'@example.com';

        foreach ([$emailA, $emailB] as $email) {
            $this->withHeader('Authorization', 'Bearer '.$token)
                ->postJson('/api/admin/users', [
                    'name' => 'Admin Tanpa Username',
                    'email' => $email,
                    'role' => 'admin',
                ])
                ->assertCreated()
                ->assertJsonMissingPath('data.user.username');
        }

        $adminA = User::where('email', $emailA)->firstOrFail();
        $adminB = User::where('email', $emailB)->firstOrFail();
        $this->userIds[] = (string) $adminA->_id;
        $this->userIds[] = (string) $adminB->_id;

        $this->assertArrayNotHasKey('username', $adminA->getAttributes());
        $this->assertArrayNotHasKey('username', $adminB->getAttributes());
    }

    public function test_username_can_be_cleared_to_null_twice(): void
    {
        $token = $this->makeSuperadminToken();
        $email = 'hapus-username-'.uniqid().'@example.com';

        $created = $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/admin/users', [
                'name' => 'Admin Hapus Username',
                'email' => $email,
                'username' => 'sementara.'.uniqid(),
                'role' => 'admin',
                'password' => 'Secret123!',
            ])
            ->assertCreated();

        $id = (string) $created->json('data.user.id');
        $this->userIds[] = $id;

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->putJson("/api/admin/users/{$id}", ['username' => null])
            ->assertOk()
            ->assertJsonMissingPath('data.user.username');

        $this->assertArrayNotHasKey('username', User::find($id)->getAttributes());

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->putJson("/api/admin/users/{$id}", ['username' => null])
            ->assertOk()
            ->assertJsonMissingPath('data.user.username');

        $this->assertArrayNotHasKey('username', User::find($id)->getAttributes());
    }

    private function makeSuperadminToken(): string
    {
        $email = 'super-username-'.uniqid().'@example.com';

        $superadmin = User::create([
            'name' => 'Super Username',
            'email' => $email,
            'password' => Hash::make('Secret123!'),
            'role' => 'superadmin',
            'password_set' => true,
            'must_change_password' => false,
            'email_verified_at' => now(),
        ]);

        $this->userIds[] = (string) $superadmin->_id;

        return (string) $this->postJson('/api/login', [
            'email' => $email,
            'password' => 'Secret123!',
        ])->json('data.token');
    }
}
