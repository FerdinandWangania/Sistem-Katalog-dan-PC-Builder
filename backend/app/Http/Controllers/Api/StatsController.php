<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use App\Models\User;
use App\Services\FinanceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/**
 * StatsController — ringkasan dashboard admin.
 * GET /api/admin/stats (admin)
 */
class StatsController extends Controller
{
    public function index(): JsonResponse
    {
        $paidStatuses = ['processing', 'shipped', 'delivered'];

        $ordersByStatus = [];
        foreach (['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'] as $status) {
            $ordersByStatus[$status] = Order::where('status', $status)->count();
        }

        return response()->json([
            'status' => 'success',
            'data' => [
                'users' => [
                    'total' => User::count(),
                    'admin' => User::whereIn('role', ['admin', 'superadmin'])->count(),
                    'customer' => User::where('role', 'customer')->count(),
                    'keuangan' => User::where('role', 'keuangan')->count(),
                ],
                'products' => [
                    'total' => Product::count(),
                    'low_stock' => Product::where('stock', '<', 5)->get(['_id', 'name', 'stock'])->values(),
                ],
                'orders' => array_merge(
                    ['total' => Order::count()],
                    $ordersByStatus,
                ),
                'revenue' => (float) Order::whereIn('status', $paidStatuses)->sum('total_amount'),
            ],
        ]);
    }

    /**
     * Tren pendapatan per hari/bulan.
     * GET /api/admin/stats/trend?from=&to=&group=day|month
     */
    public function trend(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'from' => ['sometimes', 'date'],
            'to' => ['sometimes', 'date'],
            'group' => ['sometimes', 'string', 'in:day,month'],
        ]);

        $from = Carbon::parse($validated['from'] ?? now()->subDays(29)->toDateString())->startOfDay();
        $to = Carbon::parse($validated['to'] ?? now()->toDateString())->endOfDay();

        if ($to->lt($from)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Tanggal akhir harus setelah tanggal mulai',
            ], 422);
        }

        $group = $validated['group'] ?? 'day';
        $dateFormat = $group === 'month' ? 'Y-m' : 'Y-m-d';

        $buckets = [];
        $cursor = $group === 'month' ? $from->copy()->startOfMonth() : $from->copy();
        $last = $group === 'month' ? $to->copy()->startOfMonth() : $to->copy();

        while ($cursor->lte($last)) {
            $key = $cursor->format($dateFormat);
            $buckets[$key] = [
                'date' => $key,
                'revenue' => 0.0,
                'orders' => 0,
                'paid_orders' => 0,
            ];

            $group === 'month' ? $cursor->addMonthNoOverflow() : $cursor->addDay();
        }

        $orders = Order::where('created_at', '>=', $from)
            ->where('created_at', '<=', $to)
            ->get(['_id', 'total_amount', 'created_at']);

        foreach ($orders as $order) {
            $key = Carbon::parse($order->created_at)->format($dateFormat);

            if (isset($buckets[$key])) {
                $buckets[$key]['orders']++;
            }
        }

        $payments = Payment::where('status', 'paid')
            ->where('paid_at', '>=', $from)
            ->where('paid_at', '<=', $to)
            ->get(['order_id', 'paid_at']);

        $paidOrderIds = $payments
            ->pluck('order_id')
            ->map(fn ($id) => (string) $id)
            ->unique()
            ->values();

        $paidOrders = Order::whereIn('_id', $paidOrderIds->all())
            ->get(['_id', 'total_amount'])
            ->keyBy(fn (Order $order) => (string) $order->_id);

        $seenPaidOrders = [];

        foreach ($payments as $payment) {
            $key = Carbon::parse($payment->paid_at)->format($dateFormat);
            $orderId = (string) $payment->order_id;

            if (! isset($buckets[$key]) || isset($seenPaidOrders[$key][$orderId])) {
                continue;
            }

            $seenPaidOrders[$key][$orderId] = true;
            $buckets[$key]['paid_orders']++;
            $buckets[$key]['revenue'] += (float) ($paidOrders->get($orderId)?->total_amount ?? 0);
        }

        return response()->json([
            'status' => 'success',
            'data' => array_values($buckets),
        ]);
    }

    /**
     * Produk terlaris pada periode (admin/keuangan).
     * GET /api/admin/top-products?from=2026-11-01&to=2026-11-30&limit=10
     */
    public function topProducts(Request $request, FinanceService $financeService): JsonResponse
    {
        $validated = $request->validate([
            'from' => ['sometimes', 'date'],
            'to' => ['sometimes', 'date'],
            'limit' => ['sometimes', 'integer', 'min:1', 'max:50'],
        ]);

        $from = Carbon::parse($validated['from'] ?? now()->startOfMonth()->toDateString())->startOfDay();
        $to = Carbon::parse($validated['to'] ?? now()->toDateString())->endOfDay();

        if ($to->lt($from)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Tanggal akhir harus setelah tanggal mulai',
            ], 422);
        }

        return response()->json([
            'status' => 'success',
            'data' => $financeService->topProducts($from, $to, (int) ($validated['limit'] ?? 10)),
        ]);
    }
}
