<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\FinanceAuditLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/**
 * Jejak audit transaksi keuangan.
 * Akses: role `keuangan` dan `superadmin` (middleware `finance`).
 */
class FinanceAuditController extends Controller
{
    /**
     * Daftar jejak audit terbaru dengan filter tanggal, aksi, dan pencarian.
     * GET /api/admin/finance/audit-logs?from=&to=&action=&search=&per_page=&page=
     */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
            'action' => ['nullable', 'string', 'max:100'],
            'search' => ['nullable', 'string', 'max:150'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        $from = ! empty($validated['from'])
            ? Carbon::parse($validated['from'])->startOfDay()
            : null;
        $to = ! empty($validated['to'])
            ? Carbon::parse($validated['to'])->endOfDay()
            : null;

        if ($from !== null && $to !== null && $to->lt($from)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Rentang tanggal tidak valid: `to` lebih awal dari `from`.',
            ], 422);
        }

        $query = FinanceAuditLog::query();

        if ($from !== null) {
            $query->where('created_at', '>=', $from);
        }

        if ($to !== null) {
            $query->where('created_at', '<=', $to);
        }

        if (! empty($validated['action'])) {
            $query->where('action', $validated['action']);
        }

        $search = trim((string) ($validated['search'] ?? ''));

        if ($search !== '') {
            $pattern = '/'.preg_quote($search, '/').'/i';
            $query->where(function ($builder) use ($pattern): void {
                $builder->where('description', 'regex', $pattern)
                    ->orWhere('user_name', 'regex', $pattern)
                    ->orWhere('action', 'regex', $pattern);
            });
        }

        $perPage = (int) ($validated['per_page'] ?? 50);
        $page = (int) ($validated['page'] ?? 1);
        $total = (clone $query)->count();

        $logs = $query->orderByDesc('created_at')
            ->orderByDesc('_id')
            ->skip(($page - 1) * $perPage)
            ->take($perPage)
            ->get();

        return response()->json([
            'status' => 'success',
            'data' => $logs
                ->map(fn (FinanceAuditLog $log): array => $this->present($log))
                ->values()
                ->all(),
            'meta' => [
                'current_page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'last_page' => max(1, (int) ceil($total / $perPage)),
            ],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function present(FinanceAuditLog $log): array
    {
        return [
            'id' => (string) $log->_id,
            '_id' => (string) $log->_id,
            'action' => $log->action,
            'entity_type' => $log->entity_type,
            'entity_id' => $log->entity_id,
            'description' => $log->description,
            'amount' => $log->amount !== null ? (float) $log->amount : null,
            'before' => $log->before,
            'after' => $log->after,
            'user_id' => $log->user_id,
            'user_name' => $log->user_name,
            'user_role' => $log->user_role,
            'created_at' => $log->created_at?->toIso8601String(),
        ];
    }
}
