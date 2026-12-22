<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\FinanceService;
use App\Services\StoreSettingsService;
use App\Support\ReportTemplate;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Laporan keuangan (FR-023).
 * Akses: role `keuangan` dan `superadmin` (middleware `finance`).
 * Semua ekspor CSV/XLSX memakai template seragam dari ReportTemplate.
 */
class FinanceController extends Controller
{
    /** @var array<int, string> */
    private const MONTHS_ID = [
        1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr', 5 => 'Mei', 6 => 'Jun',
        7 => 'Jul', 8 => 'Agu', 9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des',
    ];

    public function __construct(
        private readonly FinanceService $finance,
        private readonly StoreSettingsService $storeSettings,
    ) {}

    /**
     * Laba rugi per periode.
     * GET /api/admin/finance/profit-loss?from=2026-11-01&to=2026-11-30&format=csv|xlsx
     */
    public function profitLoss(Request $request): JsonResponse|StreamedResponse
    {
        [$from, $to] = $this->period($request);
        $report = $this->finance->profitLoss($from, $to);

        if ($this->wantsExport($request)) {
            return $this->exportDownload('laba-rugi', $request, $this->profitLossDefinition($report, $from, $to), $from, $to);
        }

        return response()->json([
            'status' => 'success',
            'data' => $report,
        ]);
    }

    /**
     * PPN keluaran per periode (PPN inklusif).
     * GET /api/admin/finance/tax?from=&to=&format=csv|xlsx
     */
    public function tax(Request $request): JsonResponse|StreamedResponse
    {
        [$from, $to] = $this->period($request);
        $report = $this->finance->tax($from, $to);

        if ($this->wantsExport($request)) {
            return $this->exportDownload('ppn-keluaran', $request, $this->taxDefinition($report, $from, $to), $from, $to);
        }

        return response()->json([
            'status' => 'success',
            'data' => $report,
        ]);
    }

    /**
     * Margin per produk / kategori / brand.
     * GET /api/admin/finance/margin?group_by=product|category|brand&format=csv|xlsx
     */
    public function margin(Request $request): JsonResponse|StreamedResponse
    {
        $validated = $request->validate([
            'group_by' => 'nullable|in:product,category,brand',
        ]);

        [$from, $to] = $this->period($request);
        $groupBy = $validated['group_by'] ?? 'product';
        $report = $this->finance->margin($from, $to, $groupBy);

        if ($this->wantsExport($request)) {
            return $this->exportDownload("margin-{$groupBy}", $request, $this->marginDefinition($report, $groupBy, $from, $to), $from, $to);
        }

        return response()->json([
            'status' => 'success',
            'data' => $report,
        ]);
    }

    /**
     * Laporan arus kas metode langsung.
     * GET /api/admin/finance/cash-flow?from=&to=&format=csv|xlsx
     */
    public function cashFlow(Request $request): JsonResponse|StreamedResponse
    {
        [$from, $to] = $this->period($request);
        $report = $this->finance->cashFlow($from, $to);

        if ($this->wantsExport($request)) {
            return $this->exportDownload('arus-kas', $request, $this->cashFlowDefinition($report, $from, $to), $from, $to);
        }

        return response()->json([
            'status' => 'success',
            'data' => $report,
        ]);
    }

    /**
     * Rekonsiliasi pembayaran vs total order dan status.
     * GET /api/admin/finance/reconciliation?from=&to=&format=csv|xlsx
     */
    public function reconciliation(Request $request): JsonResponse|StreamedResponse
    {
        [$from, $to] = $this->period($request);
        $report = $this->finance->reconciliation($from, $to);

        if ($this->wantsExport($request)) {
            return $this->exportDownload('rekonsiliasi', $request, $this->reconciliationDefinition($report, $from, $to), $from, $to);
        }

        return response()->json([
            'status' => 'success',
            'data' => $report,
        ]);
    }

    /**
     * Perbandingan laba rugi & arus kas dengan periode sebelumnya (panjang sama).
     * GET /api/admin/finance/comparison?from=&to=
     */
    public function comparison(Request $request): JsonResponse
    {
        [$from, $to] = $this->period($request);

        return response()->json([
            'status' => 'success',
            'data' => $this->finance->comparison($from, $to),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function profitLossDefinition(array $report, Carbon $from, Carbon $to): array
    {
        $rows = array_map(static fn (array $row): array => [
            ['value' => $row[0], 'type' => 'text', 'emphasis' => $row[3]],
            ['value' => $row[1], 'type' => $row[2], 'emphasis' => $row[3]],
        ], $this->profitLossRows($report));

        $notes = [
            'Refund menjadi pengurang pada periode refund diproses, bukan mengubah pendapatan periode penjualan.',
            'Refund dihitung dari nilai item tanpa ongkos kirim.',
            'Laba sebelum pajak = laba kotor - biaya operasional. Laba bersih setelah pajak = laba sebelum pajak - PPh estimasi.',
            'Tarif PPh estimasi '.$this->percentLabel((float) $report['tax_rate_percent']).' dari Pengaturan toko (0% berarti PPh belum dihitung).',
        ];
        $missing = (int) $report['missing_hpp_lines'];
        $refundsCount = (int) $report['refunds_count'];

        if ($refundsCount > 0) {
            $notes[] = "Terdapat {$refundsCount} order refund pada periode ini.";
        }

        if ($missing > 0) {
            $notes[] = "{$missing} baris item belum memiliki HPP dan dihitung dengan HPP 0.";
        }

        return [
            'sheet' => 'Laba Rugi',
            'title' => 'LAPORAN LABA RUGI',
            'period' => $this->periodLabel($from, $to),
            'meta' => 'Sumber: Order terbayar (payment paid/refunded), refund periode, biaya operasional, dan tarif PPh',
            'columns' => [
                ['header' => 'Metrik', 'width' => 40, 'type' => 'text'],
                ['header' => 'Nilai', 'width' => 22, 'type' => 'currency'],
            ],
            'rows' => $rows,
            'totals' => null,
            'notes' => $notes,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function taxDefinition(array $report, Carbon $from, Carbon $to): array
    {
        $rows = [];

        foreach ($report['orders'] as $line) {
            $rows[] = [
                ['value' => 'Penjualan', 'type' => 'text'],
                ['value' => $line['order_number'], 'type' => 'text'],
                ['value' => $line['date'] ?? '', 'type' => 'date'],
                ['value' => (float) $line['gross_amount'], 'type' => 'currency'],
                ['value' => (float) $line['dpp'], 'type' => 'currency'],
                ['value' => (float) $line['ppn'], 'type' => 'currency'],
            ];
        }

        foreach ($report['refunds'] as $line) {
            $rows[] = [
                ['value' => 'Refund', 'type' => 'text'],
                ['value' => $line['order_number'], 'type' => 'text'],
                ['value' => $line['date'] ?? '', 'type' => 'date'],
                ['value' => -(float) $line['gross_amount'], 'type' => 'currency'],
                ['value' => -(float) $line['dpp'], 'type' => 'currency'],
                ['value' => -(float) $line['ppn'], 'type' => 'currency'],
            ];
        }

        foreach ($report['input_taxes'] as $line) {
            $rows[] = [
                ['value' => 'PPN Masukan', 'type' => 'text'],
                ['value' => $line['invoice_number'] ?: $line['supplier'], 'type' => 'text'],
                ['value' => $line['date'] ?? '', 'type' => 'date'],
                ['value' => -(float) $line['total'], 'type' => 'currency'],
                ['value' => -(float) $line['dpp'], 'type' => 'currency'],
                ['value' => -(float) $line['ppn'], 'type' => 'currency'],
            ];
        }

        $totals = [
            ['value' => 'TOTAL', 'type' => 'text'],
            ['value' => '', 'type' => 'text'],
            ['value' => '', 'type' => 'text'],
            ['value' => (float) $report['net_gross_amount'] - (float) $report['input_total'], 'type' => 'currency'],
            ['value' => (float) $report['net_dpp'] - (float) $report['input_dpp'], 'type' => 'currency'],
            ['value' => (float) $report['tax_payable'], 'type' => 'currency'],
        ];

        $notes = [
            'PPN dihitung inklusif dari total transaksi order yang telah dibayar.',
            'PPN masukan berasal dari pembelian stok yang dicatat dengan tarif PPN masukan.',
            'TOTAL kolom PPN adalah PPN kurang bayar = PPN neto keluaran - PPN masukan.',
        ];

        if ((int) $report['refunds_count'] > 0) {
            $notes[] = 'Refund mengurangi PPN keluaran pada periode refund diproses (tanggal refund).';
        }

        return [
            'sheet' => 'PPN Keluaran',
            'title' => 'LAPORAN PPN KELUARAN',
            'period' => $this->periodLabel($from, $to),
            'meta' => 'PPN inklusif '.$this->percentLabel((float) $report['tax_rate_percent']).' dari total transaksi · Refund dan PPN masukan menjadi pengurang',
            'columns' => [
                ['header' => 'Jenis', 'width' => 12, 'type' => 'text'],
                ['header' => 'No. Order', 'width' => 24, 'type' => 'text'],
                ['header' => 'Tanggal', 'width' => 14, 'type' => 'date'],
                ['header' => 'Total', 'width' => 18, 'type' => 'currency'],
                ['header' => 'DPP', 'width' => 18, 'type' => 'currency'],
                ['header' => 'PPN', 'width' => 18, 'type' => 'currency'],
            ],
            'rows' => $rows,
            'totals' => $totals,
            'notes' => $notes,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function cashFlowDefinition(array $report, Carbon $from, Carbon $to): array
    {
        $rows = array_map(static fn (array $row): array => [
            ['value' => $row['category'], 'type' => 'text'],
            ['value' => $row['label'], 'type' => 'text'],
            ['value' => $row['direction'] === 'in' ? 'Masuk' : 'Keluar', 'type' => 'text'],
            ['value' => (float) $row['signed_amount'], 'type' => 'currency'],
        ], $report['rows']);

        $totals = [
            ['value' => 'TOTAL', 'type' => 'text'],
            ['value' => 'Arus kas bersih', 'type' => 'text'],
            ['value' => '', 'type' => 'text'],
            ['value' => (float) $report['net_cash_flow'], 'type' => 'currency'],
        ];

        return [
            'sheet' => 'Arus Kas',
            'title' => 'LAPORAN ARUS KAS',
            'period' => $this->periodLabel($from, $to),
            'meta' => 'Metode langsung · Penerimaan dan pengeluaran kas aktual',
            'columns' => [
                ['header' => 'Kategori', 'width' => 16, 'type' => 'text'],
                ['header' => 'Keterangan', 'width' => 40, 'type' => 'text'],
                ['header' => 'Arus', 'width' => 12, 'type' => 'text'],
                ['header' => 'Jumlah', 'width' => 20, 'type' => 'currency'],
            ],
            'rows' => $rows,
            'totals' => $totals,
            'notes' => [
                'Kas masuk dihitung dari payments.amount yang terbayar pada periode; refund dari payments.amount yang direfund pada periode.',
                'Pembelian stok memakai grand_total (termasuk PPN masukan bila ada) dan biaya operasional dari operating_expenses.amount.',
                'Jumlah negatif berarti kas keluar. Biaya gateway belum dikurangkan dari kas masuk; lihat laporan rekonsiliasi.',
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function reconciliationDefinition(array $report, Carbon $from, Carbon $to): array
    {
        $rows = array_map(static fn (array $row): array => [
            ['value' => $row['order_number'], 'type' => 'text'],
            ['value' => $row['paid_at'] ? Carbon::parse($row['paid_at'])->toDateString() : '', 'type' => 'date'],
            ['value' => match ($row['payment_method']) {
                'bank_transfer' => 'Transfer Bank',
                'qris' => 'QRIS',
                'credit_card' => 'Kartu Kredit',
                default => (string) $row['payment_method'],
            }, 'type' => 'text'],
            ['value' => (string) $row['payment_status'], 'type' => 'text'],
            ['value' => (string) ($row['order_status'] ?? '-'), 'type' => 'text'],
            ['value' => (float) $row['payment_amount'], 'type' => 'currency'],
            ['value' => $row['order_total'] !== null ? (float) $row['order_total'] : 0.0, 'type' => 'currency'],
            ['value' => $row['difference'] !== null ? (float) $row['difference'] : 0.0, 'type' => 'currency'],
            ['value' => (float) ($row['gateway_fee'] ?? 0), 'type' => 'currency'],
            ['value' => (float) ($row['net_received'] ?? $row['payment_amount']), 'type' => 'currency'],
            ['value' => (string) $row['issue_label'], 'type' => 'text'],
        ], $report['rows']);

        $totals = [
            ['value' => 'TOTAL', 'type' => 'text'],
            ['value' => '', 'type' => 'text'],
            ['value' => '', 'type' => 'text'],
            ['value' => '', 'type' => 'text'],
            ['value' => '', 'type' => 'text'],
            ['value' => (float) $report['payments_total'], 'type' => 'currency'],
            ['value' => (float) $report['orders_total'], 'type' => 'currency'],
            ['value' => (float) $report['mismatch_total'], 'type' => 'currency'],
            ['value' => (float) ($report['gateway_fee_total'] ?? 0), 'type' => 'currency'],
            ['value' => (float) ($report['net_received_total'] ?? $report['payments_total']), 'type' => 'currency'],
            ['value' => (int) $report['issue_count'].' perlu ditinjau', 'type' => 'text'],
        ];

        $notes = [
            'Rekonsiliasi membandingkan payments.amount dengan orders.total_amount serta status payment dan order.',
            'Biaya gateway memakai payment.gateway_fee bila tersedia; jika belum ada, dihitung estimasi dari pengaturan toko per metode pembayaran (VA, QRIS, kartu kredit).',
            'Diterima bersih = nominal bayar - biaya gateway. Refund tidak dikenakan estimasi biaya gateway.',
        ];

        if ((int) $report['issue_count'] > 0) {
            $notes[] = (int) $report['issue_count'].' transaksi perlu ditinjau.';
        }

        return [
            'sheet' => 'Rekonsiliasi',
            'title' => 'LAPORAN REKONSILIASI PEMBAYARAN',
            'period' => $this->periodLabel($from, $to),
            'meta' => 'Sumber: payments (paid/refunded), orders, dan biaya gateway',
            'columns' => [
                ['header' => 'No. Order', 'width' => 21, 'type' => 'text'],
                ['header' => 'Tanggal Bayar', 'width' => 12, 'type' => 'date'],
                ['header' => 'Metode', 'width' => 17, 'type' => 'text'],
                ['header' => 'Status Bayar', 'width' => 11, 'type' => 'text'],
                ['header' => 'Status Order', 'width' => 12, 'type' => 'text'],
                ['header' => 'Nominal Bayar', 'width' => 16, 'type' => 'currency'],
                ['header' => 'Total Order', 'width' => 16, 'type' => 'currency'],
                ['header' => 'Selisih', 'width' => 13, 'type' => 'currency'],
                ['header' => 'Biaya Gateway', 'width' => 15, 'type' => 'currency'],
                ['header' => 'Diterima Bersih', 'width' => 16, 'type' => 'currency'],
                ['header' => 'Keterangan', 'width' => 22, 'type' => 'text'],
            ],
            'rows' => $rows,
            'totals' => $report['rows'] !== [] ? $totals : null,
            'notes' => $notes,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function marginDefinition(array $report, string $groupBy, Carbon $from, Carbon $to): array
    {
        $rows = array_map(static fn (array $row): array => [
            ['value' => $row['label'], 'type' => 'text'],
            ['value' => (int) $row['quantity'], 'type' => 'integer'],
            ['value' => (float) $row['revenue'], 'type' => 'currency'],
            ['value' => (float) $row['cogs'], 'type' => 'currency'],
            ['value' => (float) $row['profit'], 'type' => 'currency'],
            ['value' => (float) $row['margin_percent'], 'type' => 'percent'],
            ['value' => (int) $row['missing_hpp_lines'], 'type' => 'integer'],
        ], $report['rows']);

        $summary = $this->marginSummary($report['rows']);
        $totals = [
            ['value' => 'TOTAL', 'type' => 'text'],
            ['value' => $summary['quantity'], 'type' => 'integer'],
            ['value' => $summary['revenue'], 'type' => 'currency'],
            ['value' => $summary['cogs'], 'type' => 'currency'],
            ['value' => $summary['profit'], 'type' => 'currency'],
            ['value' => $summary['margin_percent'], 'type' => 'percent'],
            ['value' => $summary['missing_hpp_lines'], 'type' => 'integer'],
        ];

        return [
            'sheet' => 'Margin',
            'title' => 'LAPORAN MARGIN',
            'period' => $this->periodLabel($from, $to),
            'meta' => 'Dikelompokkan per '.$this->groupLabel($groupBy).' · Pendapatan bersih setelah diskon',
            'columns' => [
                ['header' => 'Grup', 'width' => 40, 'type' => 'text'],
                ['header' => 'Qty', 'width' => 10, 'type' => 'integer'],
                ['header' => 'Pendapatan', 'width' => 18, 'type' => 'currency'],
                ['header' => 'HPP', 'width' => 18, 'type' => 'currency'],
                ['header' => 'Laba', 'width' => 18, 'type' => 'currency'],
                ['header' => 'Margin %', 'width' => 12, 'type' => 'percent'],
                ['header' => 'Tanpa HPP', 'width' => 13, 'type' => 'integer'],
            ],
            'rows' => $rows,
            'totals' => $report['rows'] !== [] ? $totals : null,
            'notes' => ['Margin = laba / pendapatan bersih. Baris tanpa HPP dihitung dengan HPP 0.'],
        ];
    }

    /**
     * @return array{0: Carbon, 1: Carbon}
     */
    private function period(Request $request): array
    {
        $validated = $request->validate([
            'from' => 'nullable|date',
            'to' => 'nullable|date',
        ]);

        $from = ! empty($validated['from'])
            ? Carbon::parse($validated['from'])->startOfDay()
            : now()->startOfMonth()->startOfDay();

        $to = ! empty($validated['to'])
            ? Carbon::parse($validated['to'])->endOfDay()
            : now()->endOfDay();

        if ($to->lt($from)) {
            abort(response()->json([
                'status' => 'error',
                'message' => 'Rentang tanggal tidak valid: `to` lebih awal dari `from`.',
            ], 422));
        }

        return [$from, $to];
    }

    private function wantsFormat(Request $request, string $format): bool
    {
        return strtolower((string) $request->query('format', 'json')) === $format;
    }

    private function wantsExport(Request $request): bool
    {
        return in_array(strtolower((string) $request->query('format', 'json')), ['csv', 'xlsx', 'pdf'], true);
    }

    /**
     * @param  array<string, mixed>  $definition
     */
    private function exportDownload(string $baseName, Request $request, array $definition, Carbon $from, Carbon $to): StreamedResponse
    {
        $dateRange = "{$from->toDateString()}-{$to->toDateString()}";

        return match (strtolower((string) $request->query('format', 'csv'))) {
            'xlsx' => $this->xlsxDownload("{$baseName}-{$dateRange}.xlsx", $request, $definition),
            'pdf' => $this->pdfDownload("{$baseName}-{$dateRange}.pdf", $request, $definition),
            default => $this->csvDownload("{$baseName}-{$dateRange}.csv", $request, $definition),
        };
    }

    /**
     * Baris laporan laba rugi: [label, nilai, tipe sel XLSX, tebal/emphasis].
     *
     * @return list<array{0: string, 1: int|float, 2: string, 3: bool}>
     */
    private function profitLossRows(array $report): array
    {
        return [
            ['Order terbayar', (int) $report['orders_count'], 'integer', false],
            ['Item terjual', (int) $report['items_sold'], 'integer', false],
            ['Pendapatan kotor (harga list)', (float) $report['revenue_gross'], 'currency', false],
            ['Diskon', (float) $report['discount_total'], 'currency', false],
            ['Pendapatan bersih penjualan', (float) $report['revenue_net'], 'currency', true],
            ['Refund (nilai item)', (float) $report['refunds_amount'], 'currency', false],
            ['Pendapatan bersih setelah refund', (float) $report['revenue_net_after_refunds'], 'currency', true],
            ['HPP penjualan (COGS)', (float) $report['cogs'], 'currency', false],
            ['HPP refund (pengembalian)', (float) $report['refunds_cogs'], 'currency', false],
            ['HPP bersih', (float) $report['cogs_after_refunds'], 'currency', false],
            ['Laba kotor', (float) $report['profit'], 'currency', true],
            ['Biaya operasional', (float) $report['operating_expenses'], 'currency', false],
            ['Laba sebelum pajak (EBT)', (float) $report['net_profit'], 'currency', true],
            ['PPh estimasi ('.$this->percentLabel((float) $report['tax_rate_percent']).')', (float) $report['income_tax'], 'currency', false],
            ['Laba bersih setelah pajak', (float) $report['net_profit_after_tax'], 'currency', true],
            ['Margin kotor (%)', (float) $report['profit_margin_percent'], 'percent', false],
            ['Margin bersih sebelum pajak (%)', (float) $report['net_profit_margin_percent'], 'percent', false],
            ['Margin bersih setelah pajak (%)', (float) $report['net_profit_after_tax_margin_percent'], 'percent', false],
            ['Baris tanpa HPP', (int) $report['missing_hpp_lines'], 'integer', false],
        ];
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     * @return array{quantity: int, revenue: float, cogs: float, profit: float, margin_percent: float, missing_hpp_lines: int}
     */
    private function marginSummary(array $rows): array
    {
        $quantity = 0;
        $revenue = 0.0;
        $cogs = 0.0;
        $profit = 0.0;
        $missingHpp = 0;

        foreach ($rows as $row) {
            $quantity += (int) $row['quantity'];
            $revenue += (float) $row['revenue'];
            $cogs += (float) $row['cogs'];
            $profit += (float) $row['profit'];
            $missingHpp += (int) $row['missing_hpp_lines'];
        }

        return [
            'quantity' => $quantity,
            'revenue' => round($revenue, 2),
            'cogs' => round($cogs, 2),
            'profit' => round($profit, 2),
            'margin_percent' => $revenue > 0 ? round($profit / $revenue * 100, 2) : 0.0,
            'missing_hpp_lines' => $missingHpp,
        ];
    }

    private function periodLabel(Carbon $from, Carbon $to): string
    {
        return $this->dateLabel($from).' – '.$this->dateLabel($to);
    }

    private function dateLabel(Carbon $date): string
    {
        return $date->day.' '.self::MONTHS_ID[$date->month].' '.$date->year;
    }

    private function percentLabel(float $value): string
    {
        $formatted = rtrim(rtrim(number_format($value, 2, ',', '.'), '0'), ',');

        return $formatted.'%';
    }

    private function groupLabel(string $groupBy): string
    {
        return match ($groupBy) {
            'category' => 'kategori',
            'brand' => 'brand',
            default => 'produk',
        };
    }

    /**
     * @return array<string, mixed>
     */
    private function storeContext(): array
    {
        return $this->storeSettings->all();
    }

    /**
     * @return array{name: string, role: string}
     */
    private function actor(Request $request): array
    {
        $user = $request->user();
        $role = $user?->role;

        return [
            'name' => $user?->name ?? 'Sistem',
            'role' => match ($role) {
                'keuangan' => 'Staff Keuangan',
                'superadmin' => 'Superadmin',
                'admin' => 'Admin',
                default => $role ? ucfirst((string) $role) : 'Sistem',
            },
        ];
    }

    /**
     * @param  array<string, mixed>  $report
     */
    private function xlsxDownload(string $filename, Request $request, array $report): StreamedResponse
    {
        $contents = ReportTemplate::xlsx($this->storeContext(), $this->actor($request), $report);

        return response()->streamDownload(function () use ($contents): void {
            echo $contents;
        }, $filename, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Length' => (string) strlen($contents),
        ]);
    }

    /**
     * @param  array<string, mixed>  $report
     */
    private function csvDownload(string $filename, Request $request, array $report): StreamedResponse
    {
        $contents = ReportTemplate::csv($this->storeContext(), $this->actor($request), $report);

        return response()->streamDownload(function () use ($contents): void {
            echo $contents;
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * @param  array<string, mixed>  $report
     */
    private function pdfDownload(string $filename, Request $request, array $report): StreamedResponse
    {
        $contents = ReportTemplate::pdf($this->storeContext(), $this->actor($request), $report);

        return response()->streamDownload(function () use ($contents): void {
            echo $contents;
        }, $filename, [
            'Content-Type' => 'application/pdf',
            'Content-Length' => (string) strlen($contents),
        ]);
    }
}
