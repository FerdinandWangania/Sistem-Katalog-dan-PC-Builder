<?php

namespace Tests\Feature;

use App\Mail\VerifyEmailMail;
use App\Models\User;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class EmailVerificationGateTest extends TestCase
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

    public function test_unverified_account_is_blocked_until_email_verified(): void
    {
        $email = 'gate-'.uniqid().'@example.com';
        $register = $this->postJson('/api/register', [
            'name' => 'Uji Gate',
            'email' => $email,
            'password' => 'Secret123!',
        ])->assertCreated();

        $token = (string) $register->json('data.token');
        $userId = (string) $register->json('data.user.id');
        $this->userIds[] = $userId;

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/cart?user_id='.$userId)
            ->assertForbidden()
            ->assertJsonPath('email_verified', false);

        // Profil dasar tetap boleh dibaca selama belum verifikasi.
        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/me')
            ->assertOk();

        $otp = Mail::sent(VerifyEmailMail::class)->last()->code;

        $this->postJson('/api/verify-email', [
            'email' => $email,
            'otp' => $otp,
        ])->assertOk();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/cart?user_id='.$userId)
            ->assertOk();
    }

    public function test_verified_account_is_not_blocked(): void
    {
        $user = User::create([
            'name' => 'Uji Verified',
            'email' => 'gate-verified-'.uniqid().'@example.com',
            'password' => 'Secret123!',
            'role' => 'customer',
            'password_set' => true,
            'must_change_password' => false,
            'email_verified_at' => now(),
        ]);
        $this->userIds[] = (string) $user->_id;

        $token = (string) $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'Secret123!',
        ])->json('data.token');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/cart?user_id='.(string) $user->_id)
            ->assertOk();
    }
}
