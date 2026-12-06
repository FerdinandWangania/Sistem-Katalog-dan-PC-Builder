<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuthJwtTest extends TestCase
{
    /** @var array<int, string> */
    private array $userIds = [];

    protected function tearDown(): void
    {
        User::whereIn('_id', $this->userIds)->delete();

        parent::tearDown();
    }

    public function test_login_issues_jwt_with_expected_claims(): void
    {
        $user = $this->makeUser();

        $token = $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'Secret123!',
        ])->assertOk()->json('data.token');

        $parts = explode('.', (string) $token);
        $this->assertCount(3, $parts);

        $payload = json_decode($this->base64UrlDecode($parts[1]), true);
        $this->assertSame((string) $user->_id, $payload['sub']);
        $this->assertSame('customer', $payload['role']);
        $this->assertArrayHasKey('iat', $payload);
        $this->assertArrayHasKey('exp', $payload);
        $this->assertSame(config('jwt.ttl') * 60, $payload['exp'] - $payload['iat']);
    }

    public function test_tampered_signature_is_rejected(): void
    {
        $user = $this->makeUser();

        $token = $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'Secret123!',
        ])->json('data.token');

        $tampered = substr((string) $token, 0, -1).(((string) $token)[-1] === 'a' ? 'b' : 'a');

        $this->withHeader('Authorization', 'Bearer '.$tampered)
            ->getJson('/api/me')
            ->assertUnauthorized();
    }

    public function test_expired_jwt_is_rejected(): void
    {
        $user = $this->makeUser();

        $expired = $this->craftToken((string) $user->_id, 'customer', now()->subHour()->timestamp);
        $user->update([
            'api_token' => hash('sha256', $expired),
            'token_expires_at' => now()->addDay(),
        ]);

        $this->withHeader('Authorization', 'Bearer '.$expired)
            ->getJson('/api/me')
            ->assertUnauthorized();
    }

    public function test_legacy_token_still_accepted_until_expiry(): void
    {
        $user = $this->makeUser();
        $plain = 'legacy-token-'.uniqid();
        $user->update([
            'api_token' => hash('sha256', $plain),
            'token_expires_at' => now()->addDay(),
        ]);

        $this->withHeader('Authorization', 'Bearer '.$plain)
            ->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('data.email', $user->email);
    }

    public function test_login_rotates_token_and_revokes_previous(): void
    {
        $user = $this->makeUser();

        $first = $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'Secret123!',
        ])->json('data.token');

        $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'Secret123!',
        ])->assertOk();

        $this->withHeader('Authorization', 'Bearer '.$first)
            ->getJson('/api/me')
            ->assertUnauthorized();
    }

    private function makeUser(): User
    {
        $user = User::create([
            'name' => 'Uji JWT',
            'email' => 'jwt-'.uniqid().'@example.com',
            'password' => Hash::make('Secret123!'),
            'role' => 'customer',
            'password_set' => true,
            'must_change_password' => false,
            'email_verified_at' => now(),
        ]);

        $this->userIds[] = (string) $user->_id;

        return $user;
    }

    private function craftToken(string $sub, string $role, int $exp): string
    {
        $header = $this->base64UrlEncode((string) json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
        $payload = $this->base64UrlEncode((string) json_encode([
            'sub' => $sub,
            'role' => $role,
            'iat' => now()->subHours(2)->timestamp,
            'exp' => $exp,
        ]));
        $signature = $this->base64UrlEncode(
            hash_hmac('sha256', $header.'.'.$payload, (string) (config('jwt.secret') ?: config('app.key')), true)
        );

        return $header.'.'.$payload.'.'.$signature;
    }

    private function base64UrlEncode(string $value): string
    {
        return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
    }

    private function base64UrlDecode(string $value): string
    {
        $padding = strlen($value) % 4;

        if ($padding !== 0) {
            $value .= str_repeat('=', 4 - $padding);
        }

        return (string) base64_decode(strtr($value, '-_', '+/'), true);
    }
}
