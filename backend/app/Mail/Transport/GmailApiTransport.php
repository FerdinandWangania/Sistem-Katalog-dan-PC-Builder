<?php

namespace App\Mail\Transport;

use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Symfony\Component\Mailer\Envelope;
use Symfony\Component\Mailer\Exception\TransportException;
use Symfony\Component\Mailer\SentMessage;
use Symfony\Component\Mailer\Transport\TransportInterface;
use Symfony\Component\Mime\RawMessage;

/**
 * Mengirim email lewat Gmail API (HTTPS) memakai OAuth2 refresh token.
 *
 * Dipakai saat host memblokir port SMTP keluar (mis. Railway).
 */
class GmailApiTransport implements TransportInterface
{
    public function __construct(
        private string $clientId,
        private string $clientSecret,
        private string $refreshToken,
    ) {}

    public function send(RawMessage $message, ?Envelope $envelope = null): ?SentMessage
    {
        $raw = rtrim(strtr(base64_encode($message->toString()), '+/', '-_'), '=');

        $response = $this->sendRaw($raw, $this->accessToken());

        if ($response->status() === 401) {
            Cache::forget($this->cacheKey());
            $response = $this->sendRaw($raw, $this->accessToken());
        }

        if ($response->failed()) {
            $error = $response->json('error.message') ?? $response->body();

            throw new TransportException('Gmail API gagal mengirim email: '.$error);
        }

        return new SentMessage($message, $envelope ?? Envelope::create($message));
    }

    public function __toString(): string
    {
        return 'gmail_api';
    }

    private function sendRaw(string $raw, string $accessToken): Response
    {
        return Http::withToken($accessToken)
            ->acceptJson()
            ->asJson()
            ->timeout(20)
            ->post('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', ['raw' => $raw]);
    }

    private function accessToken(): string
    {
        if ($this->clientId === '' || $this->clientSecret === '' || $this->refreshToken === '') {
            throw new TransportException('Gmail API belum dikonfigurasi: GMAIL_OAUTH_CLIENT_ID, GMAIL_OAUTH_CLIENT_SECRET, dan GMAIL_OAUTH_REFRESH_TOKEN wajib diisi.');
        }

        $cached = Cache::get($this->cacheKey());

        if (is_string($cached) && $cached !== '') {
            return $cached;
        }

        $response = Http::asForm()
            ->acceptJson()
            ->timeout(20)
            ->post('https://oauth2.googleapis.com/token', [
                'client_id' => $this->clientId,
                'client_secret' => $this->clientSecret,
                'refresh_token' => $this->refreshToken,
                'grant_type' => 'refresh_token',
            ]);

        $token = $response->json('access_token');

        if ($response->failed() || ! is_string($token) || $token === '') {
            $error = $response->json('error_description') ?? $response->json('error') ?? $response->body();

            throw new TransportException('Gagal mengambil access token Gmail: '.$error);
        }

        $ttl = max(60, (int) ($response->json('expires_in', 3600)) - 120);
        Cache::put($this->cacheKey(), $token, $ttl);

        return $token;
    }

    private function cacheKey(): string
    {
        return 'gmail_api_access_token_'.sha1($this->refreshToken);
    }
}
