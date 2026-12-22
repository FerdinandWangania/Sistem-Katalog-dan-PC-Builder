<?php

namespace App\Services;

use App\Models\OperatingExpense;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Product;
use App\Models\Purchase;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * Laporan keuangan (PRD FR-023).
 *
 * Dasar perhitungan:
 * - Penjualan diakui pada `paid_at` payment berstatus `paid` atau `refunded`,
 *   sehingga refund setelah periode tidak menghapus penjualan periode asal.
 * - Refund diakui pada `refunded_at` (fallback `updated_at` untuk data lama
 *   tanpa `refunded_at`) dan menjadi pengurang pada periode refund diproses.
 * - Diskon dihitung dari `price_list_snapshot - price_snapshot`.
 * - HPP memakai `hpp_snapshot` agar margin historis tidak berubah.
 * - PPN inklusif: DPP = total / (1 + ppn_rate/100).
 */
class FinanceService
{
    public function __construct(private readonly StoreSettingsService $storeSettings) {}

    public function profitLoss(Carbon $from, Carbon $to): array
    {
        $salesOrderIds = $this->soldOrderIds($from, $to);
        $refundOrderIds = $this->refundedOrderIds($from, $to);
        $expenses = OperatingExpense::where('expense_date', '>=', $from)
            ->where('expense_date', '<=', $to)
            ->get(['amount']);
        $operatingExpenses = round((float) $expenses->sum('amount'), 2);
        $pphRate = (float) $this->storeSettings->value('pph_rate');

        $base = [
            'period' => $this->period($from, $to),
            'orders_count' => 0,
            'items_sold' => 0,
            'revenue_gross' => 0.0,
            'discount_total' => 0.0,
            'revenue_net' => 0.0,
            'cogs' => 0.0,
            'refunds_count' => 0,
            'refunds_amount' => 0.0,
            'refunds_cogs' => 0.0,
            'revenue_net_after_refunds' => 0.0,
            'cogs_after_refunds' => 0.0,
            'profit' => 0.0,
            'profit_margin_percent' => 0.0,
            'operating_expenses' => $operatingExpenses,
            'operating_expenses_count' => $expenses->count(),
            'net_profit' => round(-$operatingExpenses, 2),
            'net_profit_margin_percent' => 0.0,
            'tax_rate_percent' => $pphRate,
            'income_tax' => 0.0,
            'net_profit_after_tax' => round(-$operatingExpenses, 2),
            'net_profit_after_tax_margin_percent' => 0.0,
            'missing_hpp_lines' => 0,
        ];

        if ($salesOrderIds->isEmpty() && $refundOrderIds->isEmpty()) {
            return $base;
        }

        $salesItems = $salesOrderIds->isEmpty()
            ? collect()
            : OrderItem::whereIn('order_id', $salesOrderIds)->get();
        $refundItems = $refundOrderIds->isEmpty()
            ? collect()
            : OrderItem::whereIn('order_id', $refundOrderIds)->get();

        $gross = 0.0;
        $net = 0.0;
        $discount = 0.0;
        $cogs = 0.0;
        $itemsSold = 0;
        $missingHpp = 0;

        foreach ($salesItems as $item) {
            $qty = (int) $item->qty;
            $price = (float) $item->price_snapshot;
            $list = $item->price_list_snapshot !== null
                ? (float) $item->price_list_snapshot
                : $price;

            $itemsSold += $qty;
            $gross += $list * $qty;
            $net += $price * $qty;
            $discount += max(0.0, $list - $price) * $qty;

            if ($item->hpp_snapshot !== null) {
                $cogs += (float) $item->hpp_snapshot * $qty;
            } else {
                $missingHpp++;
            }
        }

        $refundsAmount = 0.0;
        $refundsCogs = 0.0;

        foreach ($refundItems as $item) {
            $qty = (int) $item->qty;
            $refundsAmount += (float) $item->price_snapshot * $qty;

            if ($item->hpp_snapshot !== null) {
                $refundsCogs += (float) $item->hpp_snapshot * $qty;
            } else {
                $missingHpp++;
            }
        }

        $netAfterRefunds = $net - $refundsAmount;
        $cogsAfterRefunds = $cogs - $refundsCogs;
        $profit = $netAfterRefunds - $cogsAfterRefunds;
        $netProfit = $profit - $operatingExpenses;
        $incomeTax = $pphRate > 0 && $netProfit > 0 ? round($netProfit * $pphRate / 100, 2) : 0.0;
        $netProfitAfterTax = $netProfit - $incomeTax;

        return array_merge($base, [
            'orders_count' => $salesOrderIds->isEmpty() ? 0 : Order::whereIn('_id', $salesOrderIds)->count(),
            'items_sold' => $itemsSold,
            'revenue_gross' => round($gross, 2),
            'discount_total' => round($discount, 2),
            'revenue_net' => round($net, 2),
            'cogs' => round($cogs, 2),
            'refunds_count' => $refundOrderIds->count(),
            'refunds_amount' => round($refundsAmount, 2),
            'refunds_cogs' => round($refundsCogs, 2),
            'revenue_net_after_refunds' => round($netAfterRefunds, 2),
            'cogs_after_refunds' => round($cogsAfterRefunds, 2),
            'profit' => round($profit, 2),
            'profit_margin_percent' => $netAfterRefunds > 0 ? round($profit / $netAfterRefunds * 100, 2) : 0.0,
            'net_profit' => round($netProfit, 2),
            'net_profit_margin_percent' => $netAfterRefunds > 0 ? round($netProfit / $netAfterRefunds * 100, 2) : 0.0,
            'income_tax' => $incomeTax,
            'net_profit_after_tax' => round($netProfitAfterTax, 2),
            'net_profit_after_tax_margin_percent' => $netAfterRefunds > 0 ? round($netProfitAfterTax / $netAfterRefunds * 100, 2) : 0.0,
            'missing_hpp_lines' => $missingHpp,
        ]);
    }

    public function tax(Carbon $from, Carbon $to): array
    {
        $orderIds = $this->soldOrderIds($from, $to);
        $rate = (float) $this->storeSettings->value('ppn_rate');

        $orders = $orderIds->isEmpty()
            ? collect()
            : Order::whereIn('_id', $orderIds)->orderBy('created_at')->get();

        $gross = 0.0;
        $lines = [];

        foreach ($orders as $order) {
            $amount = (float) $order->total_amount;
            $dpp = $amount / (1 + $rate / 100);
            $ppn = $amount - $dpp;

            $gross += $amount;

            $lines[] = [
                'order_id' => (string) $order->_id,
                'order_number' => $order->order_number,
                'date' => optional($order->created_at)->toDateString(),
                'gross_amount' => round($amount, 2),
                'dpp' => round($dpp, 2),
                'ppn' => round($ppn, 2),
            ];
        }

        $refundLines = [];
        $refundGross = 0.0;

        foreach ($this->refundDetails($from, $to) as $refund) {
            $amount = (float) $refund['amount'];
            $dpp = $amount / (1 + $rate / 100);
            $ppn = $amount - $dpp;

            $refundGross += $amount;

            $refundLines[] = [
                'order_id' => $refund['order_id'],
                'order_number' => $refund['order_number'],
                'date' => $refund['date'],
                'gross_amount' => round($amount, 2),
                'dpp' => round($dpp, 2),
                'ppn' => round($ppn, 2),
            ];
        }

        $dppTotal = $gross / (1 + $rate / 100);
        $ppnTotal = $gross - $dppTotal;
        $refundDpp = $refundGross / (1 + $rate / 100);
        $refundPpn = $refundGross - $refundDpp;
        $netPpn = $ppnTotal - $refundPpn;

        $inputLines = [];
        $inputDpp = 0.0;
        $inputPpn = 0.0;
        $inputTotal = 0.0;

        $purchases = Purchase::where('purchase_date', '>=', $from)
            ->where('purchase_date', '<=', $to)
            ->orderBy('purchase_date')
            ->get();

        foreach ($purchases as $purchase) {
            $taxAmount = round((float) ($purchase->tax_amount ?? 0), 2);

            if ($taxAmount <= 0) {
                continue;
            }

            $purchaseTotal = round((float) $purchase->total_amount, 2);
            $lineDpp = round((float) ($purchase->dpp_amount ?? ($purchaseTotal - $taxAmount)), 2);
            $lineTotal = round((float) ($purchase->grand_total ?? $purchaseTotal), 2);

            $inputDpp += $lineDpp;
            $inputPpn += $taxAmount;
            $inputTotal += $lineTotal;

            $inputLines[] = [
                'purchase_id' => (string) $purchase->_id,
                'invoice_number' => $purchase->invoice_number,
                'supplier' => $purchase->supplier,
                'date' => $purchase->purchase_date?->toDateString(),
                'tax_rate_percent' => (float) ($purchase->tax_rate ?? 0),
                'tax_included' => (bool) ($purchase->tax_included ?? false),
                'dpp' => $lineDpp,
                'ppn' => $taxAmount,
                'total' => $lineTotal,
            ];
        }

        return [
            'period' => $this->period($from, $to),
            'tax_rate_percent' => $rate,
            'orders_count' => $orders->count(),
            'gross_amount' => round($gross, 2),
            'dpp' => round($dppTotal, 2),
            'ppn' => round($ppnTotal, 2),
            'refunds_count' => count($refundLines),
            'refund_gross_amount' => round($refundGross, 2),
            'refund_dpp' => round($refundDpp, 2),
            'refund_ppn' => round($refundPpn, 2),
            'net_gross_amount' => round($gross - $refundGross, 2),
            'net_dpp' => round($dppTotal - $refundDpp, 2),
            'net_ppn' => round($netPpn, 2),
            'input_purchases_count' => count($inputLines),
            'input_dpp' => round($inputDpp, 2),
            'input_ppn' => round($inputPpn, 2),
            'input_total' => round($inputTotal, 2),
            'tax_payable' => round($netPpn - $inputPpn, 2),
            'orders' => $lines,
            'refunds' => $refundLines,
            'input_taxes' => $inputLines,
        ];
    }

    /**
     * Margin per produk / kategori / brand.
     * Order yang direfund pada periode dikurangkan dari grupnya (qty negatif).
     *
     * @param  'product'|'category'|'brand'  $groupBy
     */
    public function margin(Carbon $from, Carbon $to, string $groupBy = 'product'): array
    {
        $salesOrderIds = $this->soldOrderIds($from, $to);
        $refundOrderIds = $this->refundedOrderIds($from, $to);

        if ($salesOrderIds->isEmpty() && $refundOrderIds->isEmpty()) {
            return [
                'period' => $this->period($from, $to),
                'group_by' => $groupBy,
                'rows' => [],
            ];
        }

        $allOrderIds = $salesOrderIds->merge($refundOrderIds)->unique()->values();
        $itemsByOrder = OrderItem::whereIn('order_id', $allOrderIds)
            ->get()
            ->groupBy(fn (OrderItem $item): string => (string) $item->order_id);

        $productIds = collect();

        foreach ($itemsByOrder as $orderItems) {
            foreach ($orderItems as $item) {
                if ($item->product_id) {
                    $productIds->push((string) $item->product_id);
                }
            }
        }

        $productIds = $productIds->unique()->values();

        $products = Product::whereIn('_id', $productIds)
            ->get()
            ->keyBy(fn (Product $product) => (string) $product->_id);

        $groups = [];

        $applyItems = function (Collection $orderIds, int $sign) use (&$groups, $itemsByOrder, $products, $groupBy): void {
            foreach ($orderIds as $orderId) {
                foreach ($itemsByOrder->get((string) $orderId, collect()) as $item) {
                    $product = $products[(string) $item->product_id] ?? null;

                    $key = match ($groupBy) {
                        'category' => $product?->category ?? 'Tidak diketahui',
                        'brand' => $product?->brand ?? 'Tidak diketahui',
                        default => (string) $item->product_id,
                    };

                    $groups[$key] ??= [
                        'key' => $key,
                        'label' => $groupBy === 'product'
                            ? ($product?->name ?? 'Produk terhapus')
                            : $key,
                        'quantity' => 0,
                        'revenue' => 0.0,
                        'cogs' => 0.0,
                        'profit' => 0.0,
                        'margin_percent' => 0.0,
                        'missing_hpp_lines' => 0,
                    ];

                    $qty = (int) $item->qty;
                    $price = (float) $item->price_snapshot;

                    $groups[$key]['quantity'] += $sign * $qty;
                    $groups[$key]['revenue'] += $sign * $price * $qty;

                    if ($item->hpp_snapshot !== null) {
                        $groups[$key]['cogs'] += $sign * (float) $item->hpp_snapshot * $qty;
                    } else {
                        $groups[$key]['missing_hpp_lines']++;
                    }
                }
            }
        };

        $applyItems($salesOrderIds, 1);
        $applyItems($refundOrderIds, -1);

        $rows = array_map(function (array $row): array {
            $row['profit'] = $row['revenue'] - $row['cogs'];
            $row['margin_percent'] = $row['revenue'] > 0
                ? round($row['profit'] / $row['revenue'] * 100, 2)
                : 0.0;

            $row['revenue'] = round($row['revenue'], 2);
            $row['cogs'] = round($row['cogs'], 2);
            $row['profit'] = round($row['profit'], 2);

            return $row;
        }, array_values($groups));

        usort($rows, fn (array $a, array $b) => $b['profit'] <=> $a['profit']);

        return [
            'period' => $this->period($from, $to),
            'group_by' => $groupBy,
            'rows' => $rows,
        ];
    }

    /**
     * Rekonsiliasi pembayaran: nominal payment vs total order dan status.
     *
     * @return array<string, mixed>
     */
    public function reconciliation(Carbon $from, Carbon $to): array
    {
        $payments = Payment::query()
            ->where(function (Builder $query) use ($from, $to): void {
                $query->where(function (Builder $sales) use ($from, $to): void {
                    $sales->whereIn('status', ['paid', 'refunded'])
                        ->where('paid_at', '>=', $from)
                        ->where('paid_at', '<=', $to);
                })->orWhere(function (Builder $refund) use ($from, $to): void {
                    $this->scopeRefundedInPeriod($refund, $from, $to);
                });
            })
            ->orderBy('paid_at')
            ->get();

        $orderIds = $payments->pluck('order_id')
            ->filter()
            ->map(fn ($id) => (string) $id)
            ->unique()
            ->values();

        $orders = $orderIds->isEmpty()
            ? collect()
            : Order::whereIn('_id', $orderIds)->get()->keyBy(fn (Order $order) => (string) $order->_id);

        $rows = [];
        $paymentsTotal = 0.0;
        $ordersTotal = 0.0;
        $mismatchTotal = 0.0;
        $gatewayFeeTotal = 0.0;
        $netReceivedTotal = 0.0;
        $matchedCount = 0;
        $amountMismatchCount = 0;
        $orderMissingCount = 0;
        $statusMismatchCount = 0;
        $refundsTotal = 0.0;
        $refundsCount = 0;

        $feeSettings = [
            'bank_transfer' => (float) $this->storeSettings->value('gateway_fee_bank_transfer'),
            'qris' => (float) $this->storeSettings->value('gateway_fee_qris_percent'),
            'credit_card' => (float) $this->storeSettings->value('gateway_fee_credit_card_percent'),
        ];

        foreach ($payments as $payment) {
            $orderId = (string) $payment->order_id;
            $order = $orders[$orderId] ?? null;
            $paymentAmount = round((float) $payment->amount, 2);
            $orderTotal = $order ? round((float) $order->total_amount, 2) : null;
            $difference = $orderTotal !== null ? round($paymentAmount - $orderTotal, 2) : null;

            $issue = 'ok';
            $issueLabel = 'Cocok';

            if (! $order) {
                $issue = 'order_missing';
                $issueLabel = 'Order tidak ditemukan';
                $orderMissingCount++;
            } elseif ($difference !== null && abs($difference) > 0.01) {
                $issue = 'amount_mismatch';
                $issueLabel = 'Nominal tidak cocok';
                $amountMismatchCount++;
                $mismatchTotal += abs($difference);
            } elseif ($payment->status === 'paid' && ! in_array($order->status, ['processing', 'shipped', 'delivered'], true)) {
                $issue = 'status_mismatch';
                $issueLabel = 'Status order belum sesuai';
                $statusMismatchCount++;
            } elseif ($payment->status === 'refunded' && $order->status !== 'refunded') {
                $issue = 'status_mismatch';
                $issueLabel = 'Order belum ditandai refund';
                $statusMismatchCount++;
            }

            if ($issue === 'ok') {
                $matchedCount++;
            }

            $paymentsTotal += $paymentAmount;
            $ordersTotal += $orderTotal ?? 0.0;

            if ($payment->status === 'refunded') {
                $refundsCount++;
                $refundsTotal += $paymentAmount;
            }

            $storedFee = $payment->gateway_fee;
            $feeEstimated = false;

            if ($storedFee !== null) {
                $gatewayFee = round((float) $storedFee, 2);
            } elseif ($payment->status === 'paid') {
                $gatewayFee = $this->estimateGatewayFee((string) $payment->payment_method, $paymentAmount, $feeSettings);
                $feeEstimated = true;
            } else {
                $gatewayFee = 0.0;
            }

            $netReceived = round($paymentAmount - $gatewayFee, 2);
            $gatewayFeeTotal += $gatewayFee;
            $netReceivedTotal += $netReceived;

            $refundedAt = $payment->refunded_at ?? ($payment->status === 'refunded' ? $payment->updated_at : null);

            $rows[] = [
                'order_id' => $orderId,
                'order_number' => $order?->order_number ?? '-',
                'paid_at' => optional($payment->paid_at)->toDateTimeString(),
                'refunded_at' => $refundedAt ? Carbon::parse($refundedAt)->toDateTimeString() : null,
                'payment_method' => $payment->payment_method,
                'gateway_provider' => $payment->gateway_provider,
                'payment_status' => $payment->status,
                'order_status' => $order?->status,
                'payment_amount' => $paymentAmount,
                'order_total' => $orderTotal,
                'difference' => $difference,
                'gateway_fee' => $gatewayFee,
                'gateway_fee_estimated' => $feeEstimated,
                'net_received' => $netReceived,
                'issue' => $issue,
                'issue_label' => $issueLabel,
                'is_match' => $issue === 'ok',
            ];
        }

        usort($rows, static function (array $a, array $b): int {
            if ($a['is_match'] !== $b['is_match']) {
                return $a['is_match'] ? 1 : -1;
            }

            return strcmp((string) ($b['paid_at'] ?? $b['refunded_at']), (string) ($a['paid_at'] ?? $a['refunded_at']));
        });

        return [
            'period' => $this->period($from, $to),
            'payments_count' => count($rows),
            'payments_total' => round($paymentsTotal, 2),
            'orders_total' => round($ordersTotal, 2),
            'gateway_fee_total' => round($gatewayFeeTotal, 2),
            'net_received_total' => round($netReceivedTotal, 2),
            'matched_count' => $matchedCount,
            'issue_count' => count($rows) - $matchedCount,
            'amount_mismatch_count' => $amountMismatchCount,
            'mismatch_total' => round($mismatchTotal, 2),
            'order_missing_count' => $orderMissingCount,
            'status_mismatch_count' => $statusMismatchCount,
            'refunds_count' => $refundsCount,
            'refunds_total' => round($refundsTotal, 2),
            'rows' => $rows,
        ];
    }

    /**
     * Laporan arus kas metode langsung dari transaksi kas aktual.
     *
     * @return array<string, mixed>
     */
    public function cashFlow(Carbon $from, Carbon $to): array
    {
        $salesPayments = $this->salesPayments($from, $to);
        $cashIn = round((float) $salesPayments->sum('amount'), 2);

        $refundPayments = $this->refundedPayments($from, $to);
        $refunds = round((float) $refundPayments->sum('amount'), 2);

        $purchases = Purchase::where('purchase_date', '>=', $from)
            ->where('purchase_date', '<=', $to)
            ->get(['total_amount', 'grand_total']);
        $purchasesTotal = round((float) $purchases->sum(
            static fn (Purchase $purchase): float => (float) ($purchase->grand_total ?? $purchase->total_amount),
        ), 2);

        $expenses = OperatingExpense::where('expense_date', '>=', $from)
            ->where('expense_date', '<=', $to)
            ->get(['amount']);
        $expensesTotal = round((float) $expenses->sum('amount'), 2);

        $cashOutTotal = round($refunds + $purchasesTotal + $expensesTotal, 2);
        $netCashFlow = round($cashIn - $cashOutTotal, 2);

        return [
            'period' => $this->period($from, $to),
            'cash_in' => $cashIn,
            'sales_payments_count' => $salesPayments->count(),
            'refunds' => $refunds,
            'refunds_count' => $refundPayments->count(),
            'purchases' => $purchasesTotal,
            'purchases_count' => $purchases->count(),
            'operating_expenses' => $expensesTotal,
            'operating_expenses_count' => $expenses->count(),
            'cash_out_total' => $cashOutTotal,
            'net_cash_flow' => $netCashFlow,
            'rows' => [
                [
                    'category' => 'Operasi',
                    'label' => 'Penerimaan pembayaran penjualan',
                    'direction' => 'in',
                    'amount' => $cashIn,
                    'signed_amount' => $cashIn,
                    'count' => $salesPayments->count(),
                ],
                [
                    'category' => 'Operasi',
                    'label' => 'Refund pelanggan',
                    'direction' => 'out',
                    'amount' => $refunds,
                    'signed_amount' => round(-$refunds, 2),
                    'count' => $refundPayments->count(),
                ],
                [
                    'category' => 'Operasi',
                    'label' => 'Biaya operasional',
                    'direction' => 'out',
                    'amount' => $expensesTotal,
                    'signed_amount' => round(-$expensesTotal, 2),
                    'count' => $expenses->count(),
                ],
                [
                    'category' => 'Pembelian',
                    'label' => 'Pembelian stok',
                    'direction' => 'out',
                    'amount' => $purchasesTotal,
                    'signed_amount' => round(-$purchasesTotal, 2),
                    'count' => $purchases->count(),
                ],
            ],
        ];
    }

    /**
     * Perbandingan laba rugi dan arus kas terhadap periode sebelumnya
     * dengan panjang hari yang sama.
     *
     * @return array<string, mixed>
     */
    public function comparison(Carbon $from, Carbon $to): array
    {
        $days = max(1, (int) $from->copy()->startOfDay()->diffInDays($to->copy()->startOfDay()) + 1);
        $previousTo = $from->copy()->subDay()->endOfDay();
        $previousFrom = $from->copy()->subDays($days)->startOfDay();

        $current = $this->profitLoss($from, $to);
        $previous = $this->profitLoss($previousFrom, $previousTo);
        $currentCash = $this->cashFlow($from, $to);
        $previousCash = $this->cashFlow($previousFrom, $previousTo);

        $definitions = [
            ['key' => 'orders_count', 'label' => 'Order terbayar', 'unit' => 'integer'],
            ['key' => 'revenue_net_after_refunds', 'label' => 'Pendapatan bersih', 'unit' => 'currency'],
            ['key' => 'cogs_after_refunds', 'label' => 'HPP bersih', 'unit' => 'currency'],
            ['key' => 'profit', 'label' => 'Laba kotor', 'unit' => 'currency'],
            ['key' => 'operating_expenses', 'label' => 'Biaya operasional', 'unit' => 'currency'],
            ['key' => 'net_profit', 'label' => 'Laba sebelum pajak', 'unit' => 'currency'],
            ['key' => 'income_tax', 'label' => 'PPh estimasi', 'unit' => 'currency'],
            ['key' => 'net_profit_after_tax', 'label' => 'Laba bersih setelah pajak', 'unit' => 'currency'],
            ['key' => 'net_cash_flow', 'label' => 'Arus kas bersih', 'unit' => 'currency'],
        ];

        $rows = [];

        foreach ($definitions as $definition) {
            $key = $definition['key'];
            $isCashFlow = $key === 'net_cash_flow';
            $currentValue = $isCashFlow ? (float) $currentCash[$key] : $current[$key];
            $previousValue = $isCashFlow ? (float) $previousCash[$key] : $previous[$key];
            $isInteger = $definition['unit'] === 'integer';

            $change = $isInteger
                ? (int) $currentValue - (int) $previousValue
                : round((float) $currentValue - (float) $previousValue, 2);
            $changePercent = abs((float) $previousValue) > 0.000001
                ? round(((float) $currentValue - (float) $previousValue) / abs((float) $previousValue) * 100, 2)
                : null;

            $rows[] = [
                'key' => $key,
                'label' => $definition['label'],
                'unit' => $definition['unit'],
                'current' => $isInteger ? (int) $currentValue : round((float) $currentValue, 2),
                'previous' => $isInteger ? (int) $previousValue : round((float) $previousValue, 2),
                'change' => $change,
                'change_percent' => $changePercent,
            ];
        }

        return [
            'period' => $this->period($from, $to),
            'previous_period' => [
                'from' => $previousFrom->toDateString(),
                'to' => $previousTo->toDateString(),
            ],
            'days' => $days,
            'tax_rate_percent' => (float) $current['tax_rate_percent'],
            'rows' => $rows,
        ];
    }

    /**
     * Produk terlaris berdasarkan order berbayar pada periode.
     *
     * @return array{period: array{from: string, to: string}, rows: array<int, array<string, mixed>>}
     */
    public function topProducts(Carbon $from, Carbon $to, int $limit = 10): array
    {
        $orderIds = $this->soldOrderIds($from, $to);

        if ($orderIds->isEmpty()) {
            return [
                'period' => $this->period($from, $to),
                'rows' => [],
            ];
        }

        $items = OrderItem::whereIn('order_id', $orderIds)->get();
        $productIds = $items->pluck('product_id')
            ->filter()
            ->map(static fn ($id): string => (string) $id)
            ->unique()
            ->values();

        $products = Product::whereIn('_id', $productIds)
            ->get()
            ->keyBy(static fn (Product $product): string => (string) $product->_id);

        $rows = [];

        foreach ($items as $item) {
            $productId = (string) $item->product_id;
            $product = $products[$productId] ?? null;

            $rows[$productId] ??= [
                'product_id' => $productId,
                'name' => $product?->name ?? 'Produk terhapus',
                'brand' => $product?->brand,
                'category' => $product?->category,
                'quantity' => 0,
                'revenue' => 0.0,
                'orders_count' => 0,
                'order_ids' => [],
            ];

            $quantity = (int) $item->qty;

            $rows[$productId]['quantity'] += $quantity;
            $rows[$productId]['revenue'] += (float) $item->price_snapshot * $quantity;
            $rows[$productId]['order_ids'][(string) $item->order_id] = true;
        }

        $result = array_map(static function (array $row): array {
            $row['orders_count'] = count($row['order_ids']);
            unset($row['order_ids']);
            $row['revenue'] = round($row['revenue'], 2);

            return $row;
        }, array_values($rows));

        usort($result, static fn (array $a, array $b): int => $b['revenue'] <=> $a['revenue']);

        return [
            'period' => $this->period($from, $to),
            'rows' => array_slice($result, 0, max(1, $limit)),
        ];
    }

    /**
     * Payment yang pernah terbayar pada periode (paid atau refunded).
     *
     * @return Collection<int, Payment>
     */
    private function salesPayments(Carbon $from, Carbon $to): Collection
    {
        return Payment::whereIn('status', ['paid', 'refunded'])
            ->where('paid_at', '>=', $from)
            ->where('paid_at', '<=', $to)
            ->get();
    }

    /**
     * @return Collection<int, string>
     */
    private function soldOrderIds(Carbon $from, Carbon $to): Collection
    {
        return $this->salesPayments($from, $to)
            ->pluck('order_id')
            ->filter()
            ->map(fn ($id) => (string) $id)
            ->unique()
            ->values();
    }

    /**
     * Payment yang direfund pada periode.
     *
     * @return Collection<int, Payment>
     */
    private function refundedPayments(Carbon $from, Carbon $to): Collection
    {
        $query = Payment::query();
        $this->scopeRefundedInPeriod($query, $from, $to);

        return $query->get();
    }

    /**
     * @return Collection<int, string>
     */
    private function refundedOrderIds(Carbon $from, Carbon $to): Collection
    {
        return $this->refundedPayments($from, $to)
            ->pluck('order_id')
            ->filter()
            ->map(fn ($id) => (string) $id)
            ->unique()
            ->values();
    }

    /**
     * Detail refund per order pada periode (untuk laporan PPN).
     *
     * @return list<array{order_id: string, order_number: string|null, date: string|null, amount: float}>
     */
    private function refundDetails(Carbon $from, Carbon $to): array
    {
        $firstPaymentByOrder = [];

        foreach ($this->refundedPayments($from, $to) as $payment) {
            $orderId = (string) $payment->order_id;

            if ($orderId !== '' && ! isset($firstPaymentByOrder[$orderId])) {
                $firstPaymentByOrder[$orderId] = $payment;
            }
        }

        if ($firstPaymentByOrder === []) {
            return [];
        }

        $orders = Order::whereIn('_id', array_keys($firstPaymentByOrder))
            ->get()
            ->keyBy(fn (Order $order) => (string) $order->_id);

        $details = [];

        foreach ($firstPaymentByOrder as $orderId => $payment) {
            $order = $orders[$orderId] ?? null;
            $refundedAt = $payment->refunded_at ?? $payment->updated_at;
            $refundDate = $refundedAt ? Carbon::parse($refundedAt) : null;

            $details[] = [
                'order_id' => $orderId,
                'order_number' => $order?->order_number,
                'date' => $refundDate?->toDateString(),
                'amount' => round((float) ($order?->total_amount ?? $payment->amount), 2),
                '_sort' => $refundDate?->getTimestamp() ?? 0,
            ];
        }

        usort($details, static fn (array $a, array $b): int => $a['_sort'] <=> $b['_sort']);

        return array_map(static function (array $row): array {
            unset($row['_sort']);

            return $row;
        }, $details);
    }

    private function scopeRefundedInPeriod(Builder $query, Carbon $from, Carbon $to): void
    {
        $query->where('status', 'refunded')
            ->where(function (Builder $builder) use ($from, $to): void {
                $builder->where(function (Builder $withDate) use ($from, $to): void {
                    $withDate->whereNotNull('refunded_at')
                        ->where('refunded_at', '>=', $from)
                        ->where('refunded_at', '<=', $to);
                })->orWhere(function (Builder $legacy) use ($from, $to): void {
                    $legacy->whereNull('refunded_at')
                        ->where('updated_at', '>=', $from)
                        ->where('updated_at', '<=', $to);
                });
            });
    }

    /**
     * @param  array{bank_transfer: float, qris: float, credit_card: float}  $settings
     */
    private function estimateGatewayFee(string $paymentMethod, float $amount, array $settings): float
    {
        $fee = match ($paymentMethod) {
            'bank_transfer' => $settings['bank_transfer'],
            'qris' => $amount * $settings['qris'] / 100,
            'credit_card' => $amount * $settings['credit_card'] / 100,
            default => 0.0,
        };

        return round(max(0.0, $fee), 2);
    }

    private function period(Carbon $from, Carbon $to): array
    {
        return [
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
        ];
    }
}
