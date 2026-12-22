<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\OperatingExpense;
use App\Services\FinanceAuditService;
use App\Services\PeriodClosingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

/**
 * Biaya operasional toko (beban di luar HPP).
 * Akses: role `keuangan` dan `superadmin` (middleware `finance`).
 */
class OperatingExpenseController extends Controller
{
    public function __construct(
        private readonly PeriodClosingService $closings,
        private readonly FinanceAuditService $audit,
    ) {}

    /**
     * Daftar biaya operasional pada rentang tanggal (opsional).
     * GET /api/admin/finance/expenses?from=&to=
     */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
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

        $query = OperatingExpense::query();

        if ($from !== null) {
            $query->where('expense_date', '>=', $from);
        }

        if ($to !== null) {
            $query->where('expense_date', '<=', $to);
        }

        $expenses = $query->orderByDesc('expense_date')->orderByDesc('_id')->get();

        return response()->json([
            'status' => 'success',
            'data' => [
                'period' => [
                    'from' => $from?->toDateString(),
                    'to' => $to?->toDateString(),
                ],
                'count' => $expenses->count(),
                'total' => round((float) $expenses->sum('amount'), 2),
                'expenses' => $expenses
                    ->map(fn (OperatingExpense $expense): array => $this->present($expense))
                    ->values()
                    ->all(),
            ],
        ]);
    }

    /**
     * Catat biaya operasional baru.
     * POST /api/admin/finance/expenses
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate($this->rules());
        $user = $request->user();
        $expenseDate = Carbon::parse($validated['expense_date'])->startOfDay();
        $this->closings->assertOpen($expenseDate, 'expense_date');

        $expense = OperatingExpense::create([
            'expense_date' => $expenseDate,
            'category' => $validated['category'],
            'description' => trim($validated['description']),
            'amount' => round((float) $validated['amount'], 2),
            'created_by' => $user ? (string) $user->_id : null,
            'created_by_name' => $user?->name,
        ]);

        $this->audit->log(
            'expense.created',
            'Biaya operasional ditambah: '.$expense->description,
            $user,
            'operating_expense',
            (string) $expense->_id,
            (float) $expense->amount,
            null,
            $this->auditSnapshot($expense),
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Biaya operasional berhasil dicatat',
            'data' => $this->present($expense),
        ], 201);
    }

    /**
     * Ubah biaya operasional.
     * PUT /api/admin/finance/expenses/{id}
     */
    public function update(Request $request, string $id): JsonResponse
    {
        $expense = OperatingExpense::find($id);

        if (! $expense) {
            return response()->json([
                'status' => 'error',
                'message' => 'Biaya operasional tidak ditemukan',
            ], 404);
        }

        $validated = $request->validate($this->rules());
        $user = $request->user();
        $before = $this->auditSnapshot($expense);
        $expenseDate = Carbon::parse($validated['expense_date'])->startOfDay();
        $this->closings->assertOpen(Carbon::parse($expense->expense_date), 'expense_date');
        $this->closings->assertOpen($expenseDate, 'expense_date');

        $expense->update([
            'expense_date' => $expenseDate,
            'category' => $validated['category'],
            'description' => trim($validated['description']),
            'amount' => round((float) $validated['amount'], 2),
            'updated_by' => $user ? (string) $user->_id : null,
            'updated_by_name' => $user?->name,
        ]);

        $fresh = $expense->fresh();
        $this->audit->log(
            'expense.updated',
            'Biaya operasional diubah: '.$fresh->description,
            $user,
            'operating_expense',
            (string) $fresh->_id,
            (float) $fresh->amount,
            $before,
            $this->auditSnapshot($fresh),
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Biaya operasional berhasil diperbarui',
            'data' => $this->present($expense->fresh()),
        ]);
    }

    /**
     * Hapus biaya operasional.
     * DELETE /api/admin/finance/expenses/{id}
     */
    public function destroy(string $id): JsonResponse
    {
        $expense = OperatingExpense::find($id);

        if (! $expense) {
            return response()->json([
                'status' => 'error',
                'message' => 'Biaya operasional tidak ditemukan',
            ], 404);
        }

        $this->closings->assertOpen(Carbon::parse($expense->expense_date), 'expense_date');
        $before = $this->auditSnapshot($expense);
        $expense->delete();

        $this->audit->log(
            'expense.deleted',
            'Biaya operasional dihapus: '.$expense->description,
            request()->user(),
            'operating_expense',
            (string) $expense->_id,
            (float) $expense->amount,
            $before,
            null,
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Biaya operasional berhasil dihapus',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function auditSnapshot(OperatingExpense $expense): array
    {
        return [
            'date' => $expense->expense_date?->toDateString(),
            'category' => $expense->category,
            'description' => $expense->description,
            'amount' => (float) $expense->amount,
        ];
    }

    /**
     * @return array<string, list<string>>
     */
    private function rules(): array
    {
        return [
            'expense_date' => ['required', 'date'],
            'category' => ['required', 'string', Rule::in(array_keys(OperatingExpense::CATEGORIES))],
            'description' => ['required', 'string', 'max:255'],
            'amount' => ['required', 'numeric', 'min:1'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function present(OperatingExpense $expense): array
    {
        return [
            'id' => (string) $expense->_id,
            '_id' => (string) $expense->_id,
            'date' => $expense->expense_date?->toDateString(),
            'category' => $expense->category,
            'category_label' => OperatingExpense::CATEGORIES[$expense->category] ?? $expense->category,
            'description' => $expense->description,
            'amount' => (float) $expense->amount,
            'created_by' => $expense->created_by,
            'created_by_name' => $expense->created_by_name,
            'updated_by_name' => $expense->updated_by_name,
            'created_at' => $expense->created_at?->toIso8601String(),
        ];
    }
}
