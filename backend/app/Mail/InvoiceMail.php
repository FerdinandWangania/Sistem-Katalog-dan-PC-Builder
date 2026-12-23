<?php

namespace App\Mail;

use App\Models\Invoice;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/**
 * Email pengiriman invoice PDF kepada pembeli.
 */
class InvoiceMail extends Mailable
{
    public function __construct(
        public Invoice $invoice,
        public string $pdfPath,
        public string $name,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Invoice Pembayaran BuildWise — '.$this->invoice->invoice_number);
    }

    public function content(): Content
    {
        $name = e($this->name);
        $number = e($this->invoice->invoice_number);

        return new Content(htmlString: <<<HTML
            <p>Halo {$name},</p>
            <p>Terima kasih atas pembelian Anda di BuildWise. Pembayaran Anda telah kami terima.</p>
            <p>Invoice resmi <strong>{$number}</strong> terlampir pada email ini dalam format PDF.</p>
            <p>Anda juga dapat mengunduh ulang invoice kapan saja melalui halaman detail pesanan.</p>
            <p>Salam,<br>Tim BuildWise</p>
            HTML);
    }

    /**
     * @return array<int, Attachment>
     */
    public function attachments(): array
    {
        return [
            Attachment::fromStorageDisk('local', $this->pdfPath)
                ->as($this->invoice->invoice_number.'.pdf')
                ->withMime('application/pdf'),
        ];
    }
}
