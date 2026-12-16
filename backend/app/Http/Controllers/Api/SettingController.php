<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\StoreSettingsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Pengaturan toko (PRD §12).
 *
 * GET /settings publik hanya membuka nilai yang dipakai halaman checkout;
 * nilai operasional lain (PPN, TTL) hanya untuk admin lewat /admin/settings.
 */
class SettingController extends Controller
{
    public function __construct(private readonly StoreSettingsService $settings) {}

    /**
     * Nilai publik untuk checkout.
     * GET /api/settings
     */
    public function show(): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => $this->settings->publicValues(),
        ]);
    }

    /**
     * Seluruh pengaturan untuk admin/superadmin/keuangan.
     * GET /api/admin/settings
     */
    public function adminShow(): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => $this->settings->all(),
        ]);
    }

    /**
     * Ubah pengaturan toko.
     * PUT /api/admin/settings
     */
    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'shipping_fee' => ['sometimes', 'numeric', 'min:0', 'max:1000000'],
            'qris_max_amount' => ['sometimes', 'numeric', 'min:1000'],
            'payment_ttl_hours' => ['sometimes', 'integer', 'min:1', 'max:168'],
            'credit_card_service_fee_percent' => ['sometimes', 'numeric', 'min:0', 'max:10'],
            'ppn_rate' => ['sometimes', 'numeric', 'min:0', 'max:30'],
            'store_name' => ['sometimes', 'string', 'max:100'],
            'store_email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'store_phone' => ['sometimes', 'nullable', 'string', 'max:30'],
            'store_address' => ['sometimes', 'nullable', 'string', 'max:255'],
        ]);

        foreach (['store_email', 'store_phone', 'store_address'] as $field) {
            if (array_key_exists($field, $validated) && $validated[$field] === '') {
                $validated[$field] = null;
            }
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Pengaturan toko disimpan.',
            'data' => $this->settings->update($validated),
        ]);
    }
}
