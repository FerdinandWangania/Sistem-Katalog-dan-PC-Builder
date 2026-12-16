<?php

namespace Tests\Feature;

use App\Mail\VerifyEmailMail;
use App\Models\User;
use Illuminate\Mail\MailManager;
use Illuminate\Support\Facades\Mail;
use Mockery;
use Tests\TestCase;

class AuthOtpTest extends TestCase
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

    public function test_register_sends_otp_email_and_verify_succeeds(): void
    {
        $email = 'otp-'.uniqid().'@example.com';
        $response = $this->postJson('/api/register', [
            'name' => 'Uji OTP',
            'email' => $email,
            'password' => 'Secret123!',
        ])->assertCreated()->assertJsonPath('data.email_sent', true);

        // OTP tidak boleh ikut di respons, baik debug maupun tidak.
        $this->assertArrayNotHasKey('otp', $response->json('data'));

        $otp = $this->lastSentOtp();
        Mail::assertSent(VerifyEmailMail::class);

        $this->postJson('/api/verify-email', [
            'email' => $email,
            'otp' => $otp,
        ])->assertOk()->assertJsonPath('status', 'success');

        $this->assertNotNull(User::where('email', $email)->first()->email_verified_at);

        $this->userIds[] = (string) User::where('email', $email)->first()->_id;
    }

    public function test_five_wrong_otps_lock_verification(): void
    {
        $email = 'otp-salah-'.uniqid().'@example.com';
        $this->postJson('/api/register', [
            'name' => 'Uji OTP Salah',
            'email' => $email,
            'password' => 'Secret123!',
        ])->assertCreated();

        $otp = $this->lastSentOtp();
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
        $email = 'otp-kedaluwarsa-'.uniqid().'@example.com';
        $this->postJson('/api/register', [
            'name' => 'Uji OTP Expired',
            'email' => $email,
            'password' => 'Secret123!',
        ])->assertCreated();

        $otp = $this->lastSentOtp();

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
        $email = 'otp-kirim-ulang-'.uniqid().'@example.com';
        $register = $this->postJson('/api/register', [
            'name' => 'Uji OTP Resend',
            'email' => $email,
            'password' => 'Secret123!',
        ])->assertCreated();

        $oldOtp = $this->lastSentOtp();
        $token = $register->json('data.token');
        $this->userIds[] = (string) User::where('email', $email)->first()->_id;

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/resend-verification')
            ->assertStatus(429)
            ->assertJsonPath('status', 'error');

        User::where('email', $email)->update(['otp_last_sent_at' => now()->subMinutes(5)]);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/resend-verification')
            ->assertOk()
            ->assertJsonPath('data.email_sent', true)
            ->assertJsonMissingPath('data.otp');

        $newOtp = $this->lastSentOtp();
        $this->assertNotSame($oldOtp, $newOtp);

        $this->postJson('/api/verify-email', [
            'email' => $email,
            'otp' => $oldOtp,
        ])->assertStatus(422);

        $this->postJson('/api/verify-email', [
            'email' => $email,
            'otp' => $newOtp,
        ])->assertOk();
    }

    public function test_register_reports_when_email_delivery_fails(): void
    {
        $manager = Mockery::mock(MailManager::class);
        $manager->shouldReceive('to')->once()->andThrow(new \RuntimeException('SMTP mati'));
        Mail::swap($manager);

        $email = 'otp-gagal-'.uniqid().'@example.com';
        $response = $this->postJson('/api/register', [
            'name' => 'Uji Email Gagal',
            'email' => $email,
            'password' => 'Secret123!',
        ])->assertCreated()->assertJsonPath('data.email_sent', false);

        $this->assertArrayNotHasKey('otp', $response->json('data'));

        $user = User::where('email', $email)->first();
        $this->userIds[] = (string) $user->_id;

        // Cooldown dikosongkan agar tombol kirim ulang langsung aktif.
        $this->assertNull($user->otp_last_sent_at);
        $this->assertNotNull($user->otp_hash);
    }

    public function test_legacy_verify_token_still_accepted(): void
    {
        $email = 'otp-legacy-'.uniqid().'@example.com';
        $plain = 'legacy-verify-token-'.uniqid();

        $user = User::create([
            'name' => 'Uji Token Lama',
            'email' => $email,
            'password' => 'Secret123!',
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

    private function lastSentOtp(): string
    {
        $mail = Mail::sent(VerifyEmailMail::class)->last();

        $this->assertInstanceOf(VerifyEmailMail::class, $mail);

        return $mail->code;
    }
}
