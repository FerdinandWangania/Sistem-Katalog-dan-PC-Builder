<?php

namespace Tests\Feature;

use App\Mail\ResetPasswordMail;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class PasswordPolicyTest extends TestCase
{
    /** @var array<int, string> */
    private array $userIds = [];

    protected function setUp(): void
    {
        parent::setUp();

        Mail::fake();
    }

    protected function tearDown(): void
    {
        User::whereIn('_id', $this->userIds)->delete();

        parent::tearDown();
    }

    public function test_register_rejects_password_without_uppercase(): void
    {
        $this->postJson('/api/register', [
            'name' => 'Uji Password',
            'email' => 'policy-'.uniqid().'@example.com',
            'password' => 'secret123',
        ])->assertStatus(422)->assertJsonValidationErrors('password');
    }

    public function test_register_rejects_password_without_number(): void
    {
        $this->postJson('/api/register', [
            'name' => 'Uji Password',
            'email' => 'policy-'.uniqid().'@example.com',
            'password' => 'SecretOnly',
        ])->assertStatus(422)->assertJsonValidationErrors('password');
    }

    public function test_register_rejects_password_without_symbol(): void
    {
        $this->postJson('/api/register', [
            'name' => 'Uji Password',
            'email' => 'policy-'.uniqid().'@example.com',
            'password' => 'Secret123',
        ])->assertStatus(422)->assertJsonValidationErrors('password');
    }

    public function test_register_accepts_strong_password(): void
    {
        $email = 'policy-ok-'.uniqid().'@example.com';

        $this->postJson('/api/register', [
            'name' => 'Uji Password Kuat',
            'email' => $email,
            'password' => 'Secret123!',
        ])->assertCreated();

        $user = User::where('email', $email)->first();
        $this->userIds[] = (string) $user->_id;
        $this->assertTrue(Hash::check('Secret123!', $user->password));
    }

    public function test_change_password_rejects_weak_new_password(): void
    {
        $user = $this->makeUser();
        $token = $this->login($user);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->putJson('/api/me/password', [
                'old_password' => 'Secret123!',
                'password' => 'weakpass1',
            ])->assertStatus(422)->assertJsonValidationErrors('password');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->putJson('/api/me/password', [
                'old_password' => 'Secret123!',
                'password' => 'NewSecret1!',
            ])->assertOk();

        $this->assertTrue(Hash::check('NewSecret1!', $user->fresh()->password));
    }

    public function test_reset_password_applies_the_same_policy(): void
    {
        $user = $this->makeUser();

        $this->postJson('/api/forgot-password', ['email' => $user->email])->assertOk();

        $token = Mail::sent(ResetPasswordMail::class)->last()->token;

        $this->postJson('/api/reset-password', [
            'email' => $user->email,
            'token' => $token,
            'password' => 'weakpass1',
        ])->assertStatus(422)->assertJsonValidationErrors('password');

        $this->postJson('/api/reset-password', [
            'email' => $user->email,
            'token' => $token,
            'password' => 'NewSecret1!',
        ])->assertOk();

        $this->assertTrue(Hash::check('NewSecret1!', $user->fresh()->password));
    }

    private function makeUser(): User
    {
        $user = User::create([
            'name' => 'Uji Policy',
            'email' => 'policy-user-'.uniqid().'@example.com',
            'password' => Hash::make('Secret123!'),
            'role' => 'customer',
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
}
