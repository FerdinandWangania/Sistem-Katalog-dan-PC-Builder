<?php

namespace App\Services;

use App\Mail\InvoiceMail;
use App\Models\Invoice;
use App\Models\Order;
use Dompdf\Dompdf;
use Dompdf\Options;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use MongoDB\BSON\ObjectId;

/**
 * Penerbitan invoice PDF: generate, simpan ke storage, dan kirim email.
 *
 * Alur: saat pembayaran terkonfirmasi, PaymentController memanggil
 * ensureFor() (idempotent) lalu send(). File PDF disimpan permanen di disk
 * lokal supaya bisa diunduh ulang kapan saja.
 */
class InvoiceService
{
    public function __construct(
        private readonly StoreSettingsService $storeSettings,
    ) {}

    /**
     * Pastikan invoice + file PDF tersedia untuk sebuah pesanan.
     * Idempotent: bila sudah ada dan PDF-nya masih ada di disk, tidak dibuat ulang.
     */
    public function ensureFor(Order $order): Invoice
    {
        $order->loadMissing(['items.product', 'user', 'payments']);

        $invoice = Invoice::where('order_id', $order->_id)->first();

        if ($invoice && $invoice->pdf_path && Storage::disk('local')->exists($invoice->pdf_path)) {
            return $invoice;
        }

        if (! $invoice) {
            $invoice = Invoice::create([
                'order_id' => $order->_id,
                'order_number' => (string) $order->order_number,
                'invoice_number' => $this->generateNumber(),
                'user_id' => $order->user_id,
                'user_email' => $order->user?->email,
                'user_name' => $order->user?->name,
                'amount' => (float) $order->total_amount,
            ]);
        }

        $invoice->update(['pdf_path' => $this->storePdf($order, $invoice)]);

        return $invoice->fresh();
    }

    /**
     * Kirim invoice ke email pembeli (best-effort). Gagal kirim tidak melempar,
     * hanya dicatat ke log; invoice tetap tersimpan dan bisa dikirim ulang.
     */
    public function send(Order $order, ?Invoice $invoice = null): bool
    {
        $invoice ??= $this->ensureFor($order);

        $email = $invoice->user_email ?? $order->user?->email;

        if (! $email || ! $invoice->pdf_path) {
            Log::warning('Invoice tidak bisa dikirim: alamat email/PDF kosong untuk '.$invoice->invoice_number);

            return false;
        }

        try {
            Mail::to($email)->send(new InvoiceMail(
                $invoice,
                $invoice->pdf_path,
                (string) ($invoice->user_name ?? 'Pembeli'),
            ));
        } catch (\Throwable $exception) {
            Log::error('Kirim invoice gagal untuk '.$invoice->invoice_number.': '.$exception->getMessage());

            return false;
        }

        $invoice->update(['sent_at' => now()]);

        return true;
    }

    /**
     * Render Blade invoice menjadi PDF, simpan, lalu kembalikan path relatif.
     */
    private function storePdf(Order $order, Invoice $invoice): string
    {
        $payment = $order->payments
            ? $order->payments->sortByDesc('created_at')->first()
            : null;

        $html = view('invoice', [
            'store' => $this->storeSettings->all(),
            'invoice' => $invoice,
            'order' => $order,
            'payment' => $payment,
            'signature' => $this->signatureDataUri(),
            'logo' => $this->logoDataUri(),
        ])->render();

        $options = new Options;
        $options->set('isRemoteEnabled', true);
        $options->set('defaultFont', 'DejaVu Sans');

        $dompdf = new Dompdf($options);
        $dompdf->loadHtml($html);
        $dompdf->setPaper('A4', 'portrait');
        $dompdf->render();

        $path = 'invoices/'.$invoice->invoice_number.'.pdf';
        Storage::disk('local')->put($path, $dompdf->output());

        return $path;
    }

    /**
     * Logo BuildWise sebagai data URI (SVG base64) untuk header invoice.
     * Null bila file tidak tersedia.
     */
    private function logoDataUri(): ?string
    {
        $path = resource_path('images/logo-buildwise.svg');

        if (! is_file($path)) {
            return null;
        }

        $contents = file_get_contents($path);

        if ($contents === false) {
            return null;
        }

        return 'data:image/svg+xml;base64,'.base64_encode($contents);
    }

    /**
     * Tanda tangan toko sebagai data URI (base64) untuk disematkan ke PDF.
     * Null bila file tidak tersedia.
     */
    private function signatureDataUri(): ?string
    {
        $path = resource_path('images/signature.png');

        if (! is_file($path)) {
            return null;
        }

        $contents = file_get_contents($path);

        if ($contents === false) {
            return null;
        }

        return 'data:image/png;base64,'.base64_encode($contents);
    }

    /**
     * Nomor invoice unik: INV-YYYYMMDD-XXXX (retry bila bentrok).
     */
    private function generateNumber(): string
    {
        for ($i = 0; $i < 10; $i++) {
            $number = 'INV-'.now()->format('Ymd').'-'.rand(1000, 9999);

            if (! Invoice::where('invoice_number', $number)->exists()) {
                return $number;
            }
        }

        return 'INV-'.now()->format('YmdHis').'-'.strtoupper(substr((string) new ObjectId, -6));
    }
}
