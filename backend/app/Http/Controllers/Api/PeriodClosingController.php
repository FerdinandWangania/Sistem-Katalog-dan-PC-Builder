<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PeriodClosing;
use App\Services\PeriodClosingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Tutup buku periode akuntansi bulanan.
 * Akses: role `keuangan` dan `superadmin` (middleware `finance`).
 */
class PeriodClosingController extends Controller
{
    public function __construct(private readonly PeriodClosingService $closings) {}

    /**
     * Daftar periode yang sudah ditutup.
     * GET /api/admin/finance/closings
     */
    public function index(): JsonResponse
    {
        $closings = PeriodClosing::orderByDesc('period')
            ->limit(60)
            ->get();

        return response()->json([
            'status' => 'success',
            'data' => $closings
                ->map(fn (PeriodClosing $closing): array => $this->present($closing))
                ->values()
                ->all(),
        ]);
    }

    /**
     * Tutup periode (YYYY-MM) dan simpan snapshot laporan.
     * POST /api/admin/finance/closings
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'period' => ['required', 'string', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $closing = $this->closings->close(
            $validated['period'],
            $request->user(),
            $validated['notes'] ?? null,
        );

        return response()->json([
            'status' => 'success',
            'message' => "Periode {$closing->period} berhasil ditutup.",
            'data' => $this->present($closing),
        ], 201);
    }

    /**
     * Buka kembali periode yang sudah ditutup.
     * DELETE /api/admin/finance/closings/{id}
     */
    public function destroy(Request $request, string $id): JsonResponse
    {
        $closing = PeriodClosing::find($id);

        if (! $closing) {
            return response()->json([
                'status' => 'error',
                'message' => 'Periode tutup buku tidak ditemukan',
            ], 404);
        }

        $period = $closing->period;
        $this->closings->reopen($closing, $request->user());

        return response()->json([
            'status' => 'success',
            'message' => "Periode {$period} dibuka kembali.",
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function present(PeriodClosing $closing): array
    {
        return [
            'id' => (string) $closing->_id,
            '_id' => (string) $closing->_id,
            'period' => $closing->period,
            'period_start' => $closing->period_start?->toDateString(),
            'period_end' => $closing->period_end?->toDateString(),
            'summary' => $closing->summary ?? [],
            'notes' => $closing->notes,
            'closed_by' => $closing->closed_by,
            'closed_by_name' => $closing->closed_by_name,
            'closed_at' => $closing->closed_at?->toIso8601String(),
        ];
    }
}
