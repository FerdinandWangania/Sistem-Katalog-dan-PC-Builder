<?php

namespace Tests\Feature;

use App\Models\User;
use Tests\TestCase;

class AuthOtpTest extends TestCase
{
    /** @var array<int, string> */
    private array $userIds = [];

    protected function tearDown(): void
    {
        User::whereIn('_id', $this->userIds)->delete();

        parent::tearDown();
    }

    public function test_register_returns_otp_and_verify_succeeds(): void
    {
        config(['app.debug' => true]);

        $email = 'otp-'.uniqid().'@example.com';
        $otp = $this->postJson('/api/register', [
            'name' => 'Uji OTP',
            'email' => $email,
            'password' => 'secret123',
        ])->assertCreated()->json('data.otp');

        $this->assertMatchesRegularExpression('/^\d{6}$/', (string) $otp);

        $this->postJson('/api/verify-email', [
            'email' => $email,
            'otp' => $otp,
        ])->assertOk()->assertJsonPath('status', 'success');

        $this->assertNotNull(User::where('email', $email)->first()->email_verified_at);

        $this->userIds[] = (string) User::where('email', $email)->first()->_id;
    }

    public function test_five_wrong_otps_lock_verification(): void
    {
        config(['app.debug' => true]);

        $email = 'otp-salah-'.uniqid().'@example.com';
        $otp = $this->postJson('/api/register', [
            'name' => 'Uji OTP Salah',
            'email' => $email,
            'password' => 'secret123',
        ])->json('data.otp');

        $wrong = $otp === '000000' ? '000001' : '000000';

        for ($i = 1; $i <= 4; $i++) {
            $this->postJson('/api/verify-email', [
                'email' => $email,
                'otp' => $wrong,
            ])->assertStatus(422);
        }

        $this->postJson('/api/verify-email', [
            'email' => $email,
            'otp' => $wrong,
        ])->assertStatus(429);

        $this->userIds[] = (string) User::where('email', $email)->first()->_id;
    }

    public function test_expired_otp_is_rejected(): void
    {
        config(['app.debug' => true]);

        $email = 'otp-kedaluwarsa-'.uniqid().'@example.com';
        $otp = $this->postJson('/api/register', [
            'name' => 'Uji OTP Expired',
            'email' => $email,
            'password' => 'secret123',
        ])->json('data.otp');

        $user = User::where('email', $email)->first();
        $user->update(['otp_expires_at' => now()->subMinute()]);
        $this->userIds[] = (string) $user->_id;

        $this->postJson('/api/verify-email', [
            'email' => $email,
            'otp' => $otp,
        ])->assertStatus(422)->assertJsonPath('status', 'error');
    }

    public function test_resend_has_cooldown_and_invalidates_old_otp(): void
    {
        config(['app.debug' => true]);

        $email = 'otp-kirim-ulang-'.uniqid().'@example.com';
        $register = $this->postJson('/api/register', [
            'name' => 'Uji OTP Resend',
            'email' => $email,
            'password' => 'secret123',
        ])->assertCreated();

        $oldOtp = $register->json('data.otp');
        $token = $register->json('data.token');
        $this->userIds[] = (string) User::where('email', $email)->first()->_id;

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/resend-verification')
            ->assertStatus(429)
            ->assertJsonPath('status', 'error');

        User::where('email', $email)->update(['otp_last_sent_at' => now()->subMinutes(5)]);

        $newOtp = $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/resend-verification')
            ->assertOk()
            ->json('data.otp');

        $this->assertNotEmpty($newOtp);

        $this->postJson('/api/verify-email', [
            'email' => $email,
            'otp' => $oldOtp,
        ])->assertStatus(422);

        $this->postJson('/api/verify-email', [
            'email' => $email,
            'otp' => $newOtp,
        ])->assertOk();
    }

    public function test_legacy_verify_token_still_accepted(): void
    {
        $email = 'otp-legacy-'.uniqid().'@example.com';
        $plain = 'legacy-verify-token-'.uniqid();

        $user = User::create([
            'name' => 'Uji Token Lama',
            'email' => $email,
            'password' => 'secret123',
            'role' => 'customer',
            'password_set' => true,
            'must_change_password' => false,
            'verify_token' => hash('sha256', $plain),
        ]);
        $this->userIds[] = (string) $user->_id;

        $this->postJson('/api/verify-email', [
            'email' => $email,
            'token' => $plain,
        ])->assertOk();

        $this->assertNotNull($user->fresh()->email_verified_at);
    }
}
