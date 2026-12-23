<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\OrderAccess;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\InvoiceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * Invoice pembayaran: unduh PDF & kirim ulang ke email pembeli.
 */
class InvoiceController extends Controller
{
    use OrderAccess;

    public function __construct(
        private readonly InvoiceService $invoices,
    ) {}

    /**
     * Unduh file PDF invoice pesanan (pemilik atau admin/keuangan).
     * GET /api/orders/{id}/invoice
     */
    public function download(Request $request, string $id): BinaryFileResponse|JsonResponse
    {
        $order = $this->findInvoiceable($request, $id);

        if ($order instanceof JsonResponse) {
            return $order;
        }

        $invoice = $this->invoices->ensureFor($order);

        if (! $invoice->pdf_path || ! Storage::disk('local')->exists($invoice->pdf_path)) {
            return response()->json([
                'status' => 'error',
                'message' => 'File invoice tidak ditemukan. Coba lagi.',
            ], 404);
        }

        return Storage::disk('local')->download(
            $invoice->pdf_path,
            $invoice->invoice_number.'.pdf',
            ['Content-Type' => 'application/pdf'],
        );
    }

    /**
     * Kirim (ulang) invoice PDF ke email pembeli.
     * POST /api/orders/{id}/invoice/send
     */
    public function send(Request $request, string $id): JsonResponse
    {
        $order = $this->findInvoiceable($request, $id);

        if ($order instanceof JsonResponse) {
            return $order;
        }

        $invoice = $this->invoices->ensureFor($order);
        $sent = $this->invoices->send($order, $invoice);

        if (! $sent) {
            return response()->json([
                'status' => 'error',
                'message' => 'Invoice gagal dikirim. Periksa alamat email atau konfigurasi pengiriman.',
            ], 502);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Invoice berhasil dikirim ke email Anda.',
            'data' => [
                'invoice_number' => $invoice->invoice_number,
                'email' => $invoice->user_email,
                'sent_at' => $invoice->fresh()->sent_at,
            ],
        ]);
    }

    /**
     * Cari pesanan yang boleh dibuatkan invoice (sudah dibayar).
     * Mengembalikan JsonResponse bila tidak ditemukan / tidak berhak / belum lunas.
     */
    private function findInvoiceable(Request $request, string $id): Order|JsonResponse
    {
        $order = Order::with(['items.product', 'user', 'payments'])->find($id);

        if (! $order) {
            return response()->json([
                'status' => 'error',
                'message' => 'Pesanan tidak ditemukan',
            ], 404);
        }

        if (! $this->canAccessOrder($request, $order)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Anda tidak berhak mengakses invoice pesanan ini',
            ], 403);
        }

        if (in_array($order->status, ['pending', 'cancelled'], true)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Invoice hanya tersedia untuk pesanan yang sudah dibayar',
            ], 422);
        }

        return $order;
    }
}
