<?php

namespace App\Services;

use App\Models\Order;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Klien Midtrans Snap (sandbox/production).
 */
class SnapService
{
    /**
     * @return array{token: string, redirect_url: string}
     */
    public function createTransaction(Order $order, ?string $provider = null): array
    {
        $serverKey = (string) config('midtrans.server_key');

        if ($serverKey === '') {
            throw new RuntimeException('MIDTRANS_SERVER_KEY belum dikonfigurasi');
        }

        $response = Http::withBasicAuth($serverKey, '')
            ->acceptJson()
            ->asJson()
            ->connectTimeout(5)
            ->timeout(20)
            ->post($this->snapUrl(), $this->payload($order, $provider));

        if (! $response->successful()) {
            $message = $response->json('error_messages.0')
                ?? $response->json('status_message')
                ?? 'Midtrans menolak permintaan pembayaran';

            throw new RuntimeException($message);
        }

        $token = (string) $response->json('token');
        $redirectUrl = (string) $response->json('redirect_url');

        if ($token === '') {
            throw new RuntimeException('Midtrans tidak mengembalikan snap token');
        }

        return [
            'token' => $token,
            'redirect_url' => $redirectUrl,
        ];
    }

    public function signature(string $orderId, string $statusCode, string $grossAmount): string
    {
        return hash(
            'sha512',
            $orderId.$statusCode.$grossAmount.(string) config('midtrans.server_key'),
        );
    }

    public function clientKey(): ?string
    {
        $clientKey = config('midtrans.client_key');

        return $clientKey !== null && $clientKey !== '' ? (string) $clientKey : null;
    }

    /**
     * Gateway siap dipakai hanya bila key terisi dan cocok dengan environment.
     */
    public function isConfigured(): bool
    {
        return $this->configurationHint() === null;
    }

    /**
     * Alasan gateway belum siap, null bila sudah siap.
     */
    public function configurationHint(): ?string
    {
        $serverKey = (string) config('midtrans.server_key');
        $clientKey = (string) config('midtrans.client_key');

        if ($serverKey === '' || $clientKey === '') {
            return 'MIDTRANS_SERVER_KEY / MIDTRANS_CLIENT_KEY belum diisi.';
        }

        $prefix = $this->isProduction() ? 'Mid-' : 'SB-Mid-';

        if (! str_starts_with($serverKey, $prefix)) {
            return $this->isProduction()
                ? 'Server key tidak cocok untuk production (harus berawalan Mid-).'
                : 'Server key tidak cocok untuk sandbox (harus berawalan SB-Mid-).';
        }

        return null;
    }

    /**
     * Status transaksi dari Core API. Null bila transaksi belum ada (404).
     *
     * @return array<string, mixed>|null
     */
    public function transactionStatus(string $orderNumber): ?array
    {
        $serverKey = (string) config('midtrans.server_key');

        if ($serverKey === '') {
            throw new RuntimeException('MIDTRANS_SERVER_KEY belum dikonfigurasi');
        }

        $response = Http::withBasicAuth($serverKey, '')
            ->acceptJson()
            ->connectTimeout(5)
            ->timeout(20)
            ->get($this->coreUrl().'/v2/'.rawurlencode($orderNumber).'/status');

        if ($response->status() === 404) {
            return null;
        }

        if (! $response->successful()) {
            $message = $response->json('status_message') ?? 'Midtrans menolak permintaan status';

            throw new RuntimeException((string) $message);
        }

        return $response->json();
    }

    public function snapScriptUrl(): string
    {
        $configured = config('midtrans.snap_script_url');

        if ($configured !== null && $configured !== '') {
            return (string) $configured;
        }

        return $this->isProduction()
            ? 'https://app.midtrans.com/snap/snap.js'
            : 'https://app.sandbox.midtrans.com/snap/snap.js';
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(Order $order, ?string $provider = null): array
    {
        $order->loadMissing(['items.product', 'user']);

        $itemDetails = [];
        $itemsTotal = 0.0;

        foreach ($order->items as $item) {
            $name = $item->product?->name ?? $item->build_name ?? 'Produk';
            $price = (int) round((float) $item->price_snapshot);
            $quantity = (int) $item->qty;

            $itemDetails[] = [
                'id' => (string) $item->product_id,
                'price' => $price,
                'quantity' => $quantity,
                'name' => mb_substr((string) $name, 0, 50),
            ];

            $itemsTotal += $price * $quantity;
        }

        if ((float) $order->shipping_fee > 0) {
            $itemDetails[] = [
                'id' => 'SHIPPING',
                'price' => (int) round((float) $order->shipping_fee),
                'quantity' => 1,
                'name' => 'Ongkos Kirim',
            ];
            $itemsTotal += (float) $order->shipping_fee;
        }

        if ((float) $order->service_fee > 0) {
            $itemDetails[] = [
                'id' => 'SERVICE-FEE',
                'price' => (int) round((float) $order->service_fee),
                'quantity' => 1,
                'name' => 'Biaya Layanan',
            ];
            $itemsTotal += (float) $order->service_fee;
        }

        $grossAmount = (int) round((float) $order->total_amount);
        $rounding = $grossAmount - (int) round($itemsTotal);

        if ($rounding !== 0) {
            $itemDetails[] = [
                'id' => 'ADJUSTMENT',
                'price' => $rounding,
                'quantity' => 1,
                'name' => 'Penyesuaian',
            ];
        }

        $name = (string) ($order->user?->name ?: 'Pembeli');
        $email = (string) ($order->user?->email ?: '');
        $phone = (string) ($order->user?->phone ?: '');

        $payload = [
            'transaction_details' => [
                'order_id' => $order->order_number,
                'gross_amount' => $grossAmount,
            ],
            'item_details' => $itemDetails,
            'customer_details' => array_filter([
                'first_name' => mb_substr($name, 0, 50),
                'email' => $email !== '' ? $email : null,
                'phone' => $phone !== '' ? $phone : null,
            ], static fn ($value): bool => $value !== null && $value !== ''),
            'enabled_payments' => $this->enabledPayments((string) $order->payment_method, $provider),
        ];

        $finishUrl = config('midtrans.finish_url');

        if ($finishUrl !== null && $finishUrl !== '') {
            $payload['callbacks'] = ['finish' => (string) $finishUrl];
        }

        return $payload;
    }

    /**
     * @return array<int, string>
     */
    private function enabledPayments(string $paymentMethod, ?string $provider = null): array
    {
        return match (true) {
            $paymentMethod === 'qris' => ['qris'],
            $paymentMethod === 'credit_card' => ['credit_card'],
            $provider === 'bca_va' => ['bca_va'],
            $provider === 'mandiri_va' => ['echannel'],
            $provider === 'bni_va' => ['bni_va'],
            $provider === 'bri_va' => ['bri_va'],
            default => ['bank_transfer'],
        };
    }

    private function snapUrl(): string
    {
        $configured = config('midtrans.snap_url');

        if ($configured !== null && $configured !== '') {
            return (string) $configured;
        }

        return $this->isProduction()
            ? 'https://app.midtrans.com/snap/v1/transactions'
            : 'https://app.sandbox.midtrans.com/snap/v1/transactions';
    }

    private function coreUrl(): string
    {
        $configured = config('midtrans.core_url');

        if ($configured !== null && $configured !== '') {
            return rtrim((string) $configured, '/');
        }

        return $this->isProduction()
            ? 'https://api.midtrans.com'
            : 'https://api.sandbox.midtrans.com';
    }

    private function isProduction(): bool
    {
        return (bool) config('midtrans.is_production', false);
    }
}
