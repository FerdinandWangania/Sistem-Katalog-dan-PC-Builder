<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/**
 * Email reset password berisi token (berlaku 1 jam).
 */
class ResetPasswordMail extends Mailable
{
    public function __construct(
        public string $token,
        public string $name,
        public string $email,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Reset Password Akun BuildWise');
    }

    public function content(): Content
    {
        $name = e($this->name);
        $link = e(rtrim((string) config('app.frontend_url'), '/')
            .'/reset-password?email='.urlencode($this->email)
            .'&token='.urlencode($this->token));

        return new Content(htmlString: <<<HTML
            <p>Halo {$name},</p>
            <p>Kami menerima permintaan reset password untuk akun BuildWise kamu. Tautan ini berlaku 1 jam:</p>
            <p><a href="{$link}">Buat password baru</a></p>
            <p>Kalau tombol di atas tidak bisa diklik, salin tautan berikut ke browser:</p>
            <p style="font-size:13px;word-break:break-all">{$link}</p>
            <p>Abaikan email ini bila kamu tidak memintanya.</p>
            HTML);
    }
}
