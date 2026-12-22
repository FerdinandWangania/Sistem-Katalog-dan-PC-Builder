<?php

namespace App\Services;

use App\Models\Setting;

/**
 * Pengaturan toko (PRD §12).
 *
 * Nilai tersimpan di koleksi `settings` (dokumen `key: store`) dan menimpa
 * default dari config. Bila dokumen belum ada, seluruh nilai berasal dari
 * `config/orders.php` dan `config/finance.php` sehingga perilaku lama tetap.
 */
class StoreSettingsService
{
    public const KEY = 'store';

    /**
     * Nilai default dari config/env.
     *
     * @return array<string, float|int|string>
     */
    public function defaults(): array
    {
        return [
            'shipping_fee' => (float) config('orders.shipping_fee', 25_000),
            'qris_max_amount' => (float) config('orders.qris_max_amount', 10_000_000),
            'payment_ttl_hours' => (int) config('orders.payment_ttl_hours', 24),
            'credit_card_service_fee_percent' => (float) config('orders.credit_card_service_fee_percent', 2.9),
            'ppn_rate' => (float) config('finance.ppn_rate', 11),
            'pph_rate' => (float) config('finance.pph_rate', 0),
            'gateway_fee_bank_transfer' => (float) config('finance.gateway_fee_bank_transfer', 4_000),
            'gateway_fee_qris_percent' => (float) config('finance.gateway_fee_qris_percent', 0.7),
            'gateway_fee_credit_card_percent' => (float) config('finance.gateway_fee_credit_card_percent', 2.9),
            'store_name' => 'BuildWise PC Store',
            'store_email' => 'halo@buildwise.id',
            'store_phone' => '0361-1234567',
            'store_address' => 'Bali, Indonesia',
        ];
    }

    /**
     * Seluruh nilai aktif (default + override tersimpan).
     *
     * @return array<string, mixed>
     */
    public function all(): array
    {
        $defaults = $this->defaults();
        $stored = Setting::where('key', self::KEY)->first()?->value;

        if (! is_array($stored)) {
            return $defaults;
        }

        return array_merge($defaults, array_intersect_key($stored, $defaults));
    }

    /**
     * Satu nilai aktif.
     */
    public function value(string $key): mixed
    {
        return $this->all()[$key] ?? null;
    }

    /**
     * Subset yang aman dibuka ke publik (dipakai halaman checkout).
     *
     * @return array<string, mixed>
     */
    public function publicValues(): array
    {
        $all = $this->all();

        return [
            'shipping_fee' => $all['shipping_fee'],
            'qris_max_amount' => $all['qris_max_amount'],
            'credit_card_service_fee_percent' => $all['credit_card_service_fee_percent'],
            'store_name' => $all['store_name'],
            'store_email' => $all['store_email'],
            'store_phone' => $all['store_phone'],
            'store_address' => $all['store_address'],
        ];
    }

    /**
     * Simpan perubahan. Key yang tidak dikenal diabaikan.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function update(array $data): array
    {
        $defaults = $this->defaults();
        $values = array_merge($this->all(), array_intersect_key($data, $defaults));

        Setting::updateOrCreate(
            ['key' => self::KEY],
            ['key' => self::KEY, 'value' => $values],
        );

        return $this->all();
    }
}
