<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Str;

/**
 * JWT HS256 minimal tanpa dependency tambahan.
 *
 * Token tetap dirotasi tiap login dengan menyimpan hash SHA256 di
 * `users.api_token`, sehingga logout/rotate dapat mencabut token JWT lama.
 */
class JwtService
{
    /**
     * @return array{sub: string, role: string, iat: int, exp: int, jti: string}
     */
    public function issue(User $user): array
    {
        $issuedAt = now()->timestamp;
        $expiresAt = now()->addMinutes($this->ttlMinutes())->timestamp;

        $claims = [
            'sub' => (string) $user->_id,
            'role' => (string) $user->role,
            // ID unik per penerbitan agar dua login dalam detik yang sama
            // tetap menghasilkan token berbeda dan rotasi benar-benar mencabut token lama.
            'jti' => (string) Str::uuid(),
            'iat' => $issuedAt,
            'exp' => $expiresAt,
        ];

        $header = $this->base64UrlEncode(json_encode([
            'alg' => 'HS256',
            'typ' => 'JWT',
        ], JSON_THROW_ON_ERROR));

        $payload = $this->base64UrlEncode(json_encode($claims, JSON_THROW_ON_ERROR));
        $signature = $this->sign($header.'.'.$payload);

        return [
            'token' => $header.'.'.$payload.'.'.$signature,
            'claims' => $claims,
        ];
    }

    /**
     * @return array{sub: string, role: string, iat: int, exp: int}|null
     */
    public function parse(string $token): ?array
    {
        $parts = explode('.', $token);

        if (count($parts) !== 3) {
            return null;
        }

        [$encodedHeader, $encodedPayload, $signature] = $parts;
        $expected = $this->sign($encodedHeader.'.'.$encodedPayload);

        if (! hash_equals($expected, $signature)) {
            return null;
        }

        try {
            $header = json_decode($this->base64UrlDecode($encodedHeader), true, 512, JSON_THROW_ON_ERROR);
            $claims = json_decode($this->base64UrlDecode($encodedPayload), true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            return null;
        }

        if (! is_array($header) || ($header['alg'] ?? null) !== 'HS256') {
            return null;
        }

        if (! is_array($claims)
            || empty($claims['sub'])
            || empty($claims['role'])
            || ! isset($claims['iat'], $claims['exp'])
            || (int) $claims['exp'] <= now()->timestamp
            || (int) $claims['iat'] > now()->addMinute()->timestamp) {
            return null;
        }

        return [
            'sub' => (string) $claims['sub'],
            'role' => (string) $claims['role'],
            'iat' => (int) $claims['iat'],
            'exp' => (int) $claims['exp'],
        ];
    }

    public function userFromToken(string $token): ?User
    {
        $claims = $this->parse($token);

        if ($claims === null) {
            return null;
        }

        return User::find($claims['sub']);
    }

    public function ttlMinutes(): int
    {
        return max(1, (int) config('jwt.ttl', 43200));
    }

    private function sign(string $value): string
    {
        return $this->base64UrlEncode(hash_hmac('sha256', $value, $this->secret(), true));
    }

    private function secret(): string
    {
        return (string) (config('jwt.secret') ?: config('app.key'));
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

        return base64_decode(strtr($value, '-_', '+/'), true) ?: '';
    }
}
