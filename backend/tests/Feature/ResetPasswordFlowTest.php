<?php

namespace Tests\Feature;

use App\Mail\ResetPasswordMail;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class ResetPasswordFlowTest extends TestCase
{
    /** @var array<int, string> */
    private array $userIds = [];

    protected function setUp(): void
    {
        parent::setUp();

        Mail::fake();
        config(['app.frontend_url' => 'https://buildwise.test']);
    }

    protected function tearDown(): void
    {
        User::whereIn('_id', $this->userIds)->delete();

        parent::tearDown();
    }

    public function test_forgot_password_emails_link_and_token_resets_password(): void
    {
        $email = 'reset-'.uniqid().'@example.com';
        $user = User::create([
            'name' => 'Uji Reset',
            'email' => $email,
            'password' => Hash::make('Secret123!'),
            'role' => 'customer',
            'password_set' => true,
            'must_change_password' => false,
        ]);
        $this->userIds[] = (string) $user->_id;

        $this->postJson('/api/forgot-password', ['email' => $email])
            ->assertOk()
            ->assertJsonMissingPath('data.reset_token');

        $mail = Mail::sent(ResetPasswordMail::class)->last();
        $this->assertInstanceOf(ResetPasswordMail::class, $mail);
        $this->assertSame($email, $mail->email);
        $this->assertMatchesRegularExpression('/^[A-Za-z0-9]{40}$/', $mail->token);

        $html = $mail->content()->htmlString;
        $this->assertStringContainsString(
            'https://buildwise.test/reset-password?email='.urlencode($email),
            $html,
        );
        $this->assertStringContainsString('token='.urlencode($mail->token), $html);

        $this->postJson('/api/reset-password', [
            'email' => $email,
            'token' => $mail->token,
            'password' => 'Secret456!',
        ])->assertOk()->assertJsonPath('status', 'success');

        $this->assertTrue(Hash::check('Secret456!', $user->fresh()->password));
        $this->assertNull($user->fresh()->reset_token);

        // Token sekali pakai.
        $this->postJson('/api/reset-password', [
            'email' => $email,
            'token' => $mail->token,
            'password' => 'Secret789!',
        ])->assertStatus(422);
    }

    public function test_forgot_password_for_unknown_email_sends_nothing(): void
    {
        $this->postJson('/api/forgot-password', ['email' => 'tidak-ada-'.uniqid().'@example.com'])
            ->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonMissingPath('data.reset_token');

        Mail::assertNothingSent();
    }
}
