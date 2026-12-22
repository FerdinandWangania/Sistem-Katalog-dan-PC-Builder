<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\Purchase;
use App\Services\FinanceAuditService;
use App\Services\PeriodClosingService;
use App\Services\PurchaseService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Throwable;

/**
 * Pembelian stok dari supplier.
 * Stok produk bertambah dan HPP diperbarui dengan rata-rata bergerak
 * (moving average) dari harga beli aktual.
 *
 * Akses: role `keuangan` dan `superadmin` (middleware `finance`).
 */
class PurchaseController extends Controller
{
    public function __construct(
        private readonly PurchaseService $purchases,
        private readonly PeriodClosingService $closings,
        private readonly FinanceAuditService $audit,
    ) {}

    /**
     * Daftar pembelian terbaru (maksimal 200 catatan).
     * GET /api/admin/finance/purchases?from=&to=&search=
     */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
            'search' => ['nullable', 'string', 'max:100'],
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

        $query = Purchase::query();

        if ($from !== null) {
            $query->where('purchase_date', '>=', $from);
        }

        if ($to !== null) {
            $query->where('purchase_date', '<=', $to);
        }

        $search = trim((string) ($validated['search'] ?? ''));

        if ($search !== '') {
            $pattern = '/'.preg_quote($search, '/').'/i';
            $query->where(function ($builder) use ($pattern): void {
                $builder->where('supplier', 'regex', $pattern)
                    ->orWhere('invoice_number', 'regex', $pattern)
                    ->orWhere('notes', 'regex', $pattern);
            });
        }

        $purchases = $query
            ->orderByDesc('purchase_date')
            ->orderByDesc('_id')
            ->limit(200)
            ->get();

        return response()->json([
            'status' => 'success',
            'data' => [
                'period' => [
                    'from' => $from?->toDateString(),
                    'to' => $to?->toDateString(),
                ],
                'count' => $purchases->count(),
                'total_amount' => round((float) $purchases->sum('total_amount'), 2),
                'total_qty' => (int) $purchases->sum('total_qty'),
                'purchases' => $purchases
                    ->map(fn (Purchase $purchase): array => $this->present($purchase))
                    ->values()
                    ->all(),
            ],
        ]);
    }

    /**
     * Catat pembelian baru, tambah stok, dan perbarui HPP rata-rata bergerak.
     * POST /api/admin/finance/purchases
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'supplier' => ['required', 'string', 'max:150'],
            'invoice_number' => ['nullable', 'string', 'max:100'],
            'purchase_date' => ['required', 'date'],
            'notes' => ['nullable', 'string', 'max:500'],
            'tax_rate' => ['nullable', 'numeric', 'min:0', 'max:30'],
            'tax_included' => ['sometimes', 'boolean'],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.product_id' => ['required', 'string', 'distinct'],
            'items.*.qty' => ['required', 'integer', 'min:1', 'max:100000'],
            'items.*.unit_cost' => ['required', 'numeric', 'min:1'],
        ]);

        $purchaseDate = Carbon::parse($validated['purchase_date'])->startOfDay();
        $this->closings->assertOpen($purchaseDate, 'purchase_date');

        $productIds = array_map(
            static fn (array $item): string => (string) $item['product_id'],
            $validated['items'],
        );

        $products = Product::whereIn('_id', $productIds)
            ->get()
            ->keyBy(static fn (Product $product): string => (string) $product->_id);

        $missing = array_values(array_filter(
            $productIds,
            static fn (string $id): bool => ! $products->has($id),
        ));

        if ($missing !== []) {
            return response()->json([
                'status' => 'error',
                'message' => 'Sebagian produk pada pembelian tidak ditemukan',
                'errors' => [
                    'items' => ['Produk tidak ditemukan: '.implode(', ', $missing)],
                ],
            ], 422);
        }

        $notes = trim((string) ($validated['notes'] ?? ''));
        $invoice = trim((string) ($validated['invoice_number'] ?? ''));
        $taxRate = (float) ($validated['tax_rate'] ?? 0);
        $taxIncluded = (bool) ($validated['tax_included'] ?? false);

        try {
            $purchase = $this->purchases->record(
                supplier: trim($validated['supplier']),
                invoiceNumber: $invoice !== '' ? $invoice : null,
                purchaseDate: $purchaseDate,
                items: $validated['items'],
                products: $products,
                notes: $notes !== '' ? $notes : null,
                user: $request->user(),
                taxRate: $taxRate,
                taxIncluded: $taxIncluded,
            );
        } catch (Throwable $exception) {
            report($exception);

            return response()->json([
                'status' => 'error',
                'message' => 'Pembelian gagal disimpan. Perubahan stok dibatalkan.',
            ], 500);
        }

        $this->audit->log(
            'purchase.created',
            'Pembelian stok dari '.$purchase->supplier.($purchase->invoice_number ? " ({$purchase->invoice_number})" : ''),
            $request->user(),
            'purchase',
            (string) $purchase->_id,
            (float) ($purchase->grand_total ?? $purchase->total_amount),
            null,
            [
                'supplier' => $purchase->supplier,
                'invoice_number' => $purchase->invoice_number,
                'total_amount' => (float) $purchase->total_amount,
                'tax_amount' => (float) ($purchase->tax_amount ?? 0),
                'grand_total' => (float) ($purchase->grand_total ?? $purchase->total_amount),
                'total_qty' => (int) $purchase->total_qty,
            ],
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Pembelian berhasil dicatat. Stok dan HPP produk diperbarui.',
            'data' => $this->present($purchase),
        ], 201);
    }

    /**
     * @return array<string, mixed>
     */
    private function present(Purchase $purchase): array
    {
        $items = is_array($purchase->items) ? $purchase->items : [];

        return [
            'id' => (string) $purchase->_id,
            '_id' => (string) $purchase->_id,
            'date' => $purchase->purchase_date?->toDateString(),
            'supplier' => $purchase->supplier,
            'invoice_number' => $purchase->invoice_number,
            'notes' => $purchase->notes,
            'items' => array_map(static fn (array $item): array => [
                'product_id' => (string) ($item['product_id'] ?? ''),
                'sku' => $item['sku'] ?? null,
                'name' => (string) ($item['name'] ?? ''),
                'qty' => (int) ($item['qty'] ?? 0),
                'unit_cost' => (float) ($item['unit_cost'] ?? 0),
                'subtotal' => (float) ($item['subtotal'] ?? 0),
                'stock_before' => (int) ($item['stock_before'] ?? 0),
                'stock_after' => (int) ($item['stock_after'] ?? 0),
                'hpp_before' => isset($item['hpp_before']) ? (float) $item['hpp_before'] : null,
                'hpp_after' => (float) ($item['hpp_after'] ?? 0),
            ], $items),
            'total_amount' => (float) $purchase->total_amount,
            'total_qty' => (int) $purchase->total_qty,
            'tax_rate' => (float) ($purchase->tax_rate ?? 0),
            'tax_included' => (bool) ($purchase->tax_included ?? false),
            'tax_amount' => (float) ($purchase->tax_amount ?? 0),
            'dpp_amount' => (float) ($purchase->dpp_amount ?? $purchase->total_amount),
            'grand_total' => (float) ($purchase->grand_total ?? $purchase->total_amount),
            'created_by' => $purchase->created_by,
            'created_by_name' => $purchase->created_by_name,
            'created_at' => $purchase->created_at?->toIso8601String(),
        ];
    }
}
