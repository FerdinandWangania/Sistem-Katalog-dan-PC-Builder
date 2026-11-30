<?php

namespace Tests\Feature;

use App\Models\User;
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
            'password' => 'secret123',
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
            'password' => 'secret123',
        ])->assertCreated();

        $this->userIds[] = (string) User::where('email', $email)->first()->_id;

        $this->postJson('/api/register', [
            'name' => 'Peniru Username',
            'email' => 'username-tiru-'.uniqid().'@example.com',
            'username' => 'Duplikat.User',
            'password' => 'secret123',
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
            'password' => 'secret123',
        ])->assertCreated();

        $this->userIds[] = (string) User::where('email', $email)->first()->_id;

        $this->postJson('/api/login', [
            'identifier' => 'masuk.user',
            'password' => 'secret123',
        ])->assertOk()->assertJsonPath('data.user.username', 'masuk.user');

        $this->postJson('/api/login', [
            'email' => $email,
            'password' => 'secret123',
        ])->assertOk()->assertJsonPath('data.user.email', $email);

        $this->postJson('/api/login', [
            'identifier' => 'tidak-ada-'.uniqid(),
            'password' => 'secret123',
        ])->assertUnauthorized();
    }
}
