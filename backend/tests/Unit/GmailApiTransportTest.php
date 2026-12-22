<?php

namespace Tests\Unit;

use App\Mail\Transport\GmailApiTransport;
use Illuminate\Mail\Mailer;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Symfony\Component\Mailer\Exception\TransportException;
use Symfony\Component\Mime\Email;
use Tests\TestCase;

class GmailApiTransportTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Cache::flush();
    }

    public function test_mengirim_email_lewat_gmail_api(): void
    {
        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response([
                'access_token' => 'access-token-123',
                'expires_in' => 3600,
            ]),
            'https://gmail.googleapis.com/gmail/v1/users/me/messages/send' => Http::response(['id' => 'msg-1']),
        ]);

        $transport = new GmailApiTransport('client-id', 'client-secret', 'refresh-token');
        $email = (new Email)
            ->from('sender@example.com')
            ->to('penerima@example.com')
            ->subject('Kode Verifikasi')
            ->text('Isi email OTP 123456');

        $sent = $transport->send($email);

        $this->assertNotNull($sent);

        Http::assertSent(fn ($request) => $request->url() === 'https://oauth2.googleapis.com/token'
            && $request['grant_type'] === 'refresh_token'
            && $request['refresh_token'] === 'refresh-token');

        Http::assertSent(function ($request) {
            if ($request->url() !== 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send') {
                return false;
            }

            $raw = base64_decode(strtr($request['raw'], '-_', '+/'));

            return $request->hasHeader('Authorization', 'Bearer access-token-123')
                && str_contains($raw, 'penerima@example.com')
                && str_contains($raw, 'Isi email OTP 123456');
        });
    }

    public function test_memakai_ulang_access_token_dari_cache(): void
    {
        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response([
                'access_token' => 'access-token-123',
                'expires_in' => 3600,
            ]),
            'https://gmail.googleapis.com/gmail/v1/users/me/messages/send' => Http::response(['id' => 'msg-1']),
        ]);

        $transport = new GmailApiTransport('client-id', 'client-secret', 'refresh-token');

        foreach (['satu@example.com', 'dua@example.com'] as $to) {
            $transport->send((new Email)->from('sender@example.com')->to($to)->subject('Tes')->text('Isi'));
        }

        Http::assertSentCount(3);
    }

    public function test_melempar_error_saat_refresh_token_gagal(): void
    {
        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response([
                'error' => 'invalid_grant',
                'error_description' => 'Token has been expired or revoked.',
            ], 400),
        ]);

        $transport = new GmailApiTransport('client-id', 'client-secret', 'refresh-token');

        $this->expectException(TransportException::class);
        $this->expectExceptionMessage('Token has been expired or revoked.');

        $transport->send((new Email)->from('sender@example.com')->to('penerima@example.com')->subject('Tes')->text('Isi'));
    }

    public function test_melempar_error_bila_kredensial_belum_diisi(): void
    {
        $transport = new GmailApiTransport('', '', '');

        $this->expectException(TransportException::class);
        $this->expectExceptionMessage('Gmail API belum dikonfigurasi');

        $transport->send((new Email)->from('sender@example.com')->to('penerima@example.com')->subject('Tes')->text('Isi'));
    }

    public function test_mailer_gmail_api_terdaftar(): void
    {
        config()->set('mail.mailers.gmail_api', [
            'transport' => 'gmail_api',
            'client_id' => 'client-id',
            'client_secret' => 'client-secret',
            'refresh_token' => 'refresh-token',
        ]);

        $mailer = Mail::mailer('gmail_api');

        $this->assertInstanceOf(Mailer::class, $mailer);
        $this->assertSame('gmail_api', (string) $mailer->getSymfonyTransport());
    }
}
