<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/**
 * Email verifikasi akun berisi kode OTP 6 digit.
 */
class VerifyEmailMail extends Mailable
{
    public function __construct(
        public string $code,
        public string $name,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Kode Verifikasi Email Akun BuildWise');
    }

    public function content(): Content
    {
        $code = e($this->code);
        $name = e($this->name);

        return new Content(htmlString: <<<HTML
            <p>Halo {$name},</p>
            <p>Terima kasih sudah mendaftar di BuildWise. Kode verifikasi email kamu:</p>
            <p style="font-size:28px;font-weight:bold;letter-spacing:8px">{$code}</p>
            <p>Kode berlaku 10 menit. Masukkan kode ini di halaman verifikasi email.</p>
            <p>Jika bukan kamu yang mendaftar, abaikan email ini.</p>
            HTML);
    }
}
