<?php

namespace Tests\Feature;

use App\Models\User;
use Tests\TestCase;

class DebugTokenTest extends TestCase
{
    /** @var array<int, string> */
    private array $userIds = [];

    protected function tearDown(): void
    {
        User::whereIn('_id', $this->userIds)->delete();

        parent::tearDown();
    }

    public function test_production_mode_hides_debug_tokens(): void
    {
        config(['app.debug' => false]);

        $email = 'debug-mati-'.uniqid().'@example.com';

        $register = $this->postJson('/api/register', [
            'name' => 'Uji Debug Mati',
            'email' => $email,
            'password' => 'secret123',
        ])->assertCreated();

        $register->assertJsonMissingPath('data.otp');
        $register->assertJsonMissingPath('data.verify_token');
        $this->userIds[] = (string) User::where('email', $email)->first()->_id;

        $this->postJson('/api/forgot-password', ['email' => $email])
            ->assertOk()
            ->assertJsonMissingPath('data.reset_token');
    }

    public function test_otp_is_never_exposed_even_in_debug_mode(): void
    {
        config(['app.debug' => true]);

        $email = 'debug-nyala-'.uniqid().'@example.com';

        $register = $this->postJson('/api/register', [
            'name' => 'Uji Debug Nyala',
            'email' => $email,
            'password' => 'secret123',
        ])->assertCreated();

        $register->assertJsonMissingPath('data.otp');
        $register->assertJsonPath('data.email_sent', true);
        $this->userIds[] = (string) User::where('email', $email)->first()->_id;

        // Token reset password tetap tersedia di debug untuk kebutuhan dev.
        $this->postJson('/api/forgot-password', ['email' => $email])
            ->assertOk()
            ->assertJsonStructure(['data' => ['reset_token']]);
    }
}
