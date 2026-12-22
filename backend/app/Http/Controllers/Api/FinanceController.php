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
            $definition = $this->profitLossDefinition($report, $from, $to);
            $dateRange = "{$from->toDateString()}-{$to->toDateString()}";

            return $this->wantsFormat($request, 'csv')
                ? $this->csvDownload("laba-rugi-{$dateRange}.csv", $request, $definition)
                : $this->xlsxDownload("laba-rugi-{$dateRange}.xlsx", $request, $definition);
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
            $definition = $this->taxDefinition($report, $from, $to);
            $dateRange = "{$from->toDateString()}-{$to->toDateString()}";

            return $this->wantsFormat($request, 'csv')
                ? $this->csvDownload("ppn-keluaran-{$dateRange}.csv", $request, $definition)
                : $this->xlsxDownload("ppn-keluaran-{$dateRange}.xlsx", $request, $definition);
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
            $definition = $this->marginDefinition($report, $groupBy, $from, $to);
            $dateRange = "{$from->toDateString()}-{$to->toDateString()}";

            return $this->wantsFormat($request, 'csv')
                ? $this->csvDownload("margin-{$groupBy}-{$dateRange}.csv", $request, $definition)
                : $this->xlsxDownload("margin-{$groupBy}-{$dateRange}.xlsx", $request, $definition);
        }

        return response()->json([
            'status' => 'success',
            'data' => $report,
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

        $notes = ['Laba bersih = laba kotor - biaya operasional; belum termasuk PPh.'];
        $missing = (int) $report['missing_hpp_lines'];

        if ($missing > 0) {
            $notes[] = "{$missing} baris item belum memiliki HPP dan dihitung dengan HPP 0.";
        }

        return [
            'sheet' => 'Laba Rugi',
            'title' => 'LAPORAN LABA RUGI',
            'period' => $this->periodLabel($from, $to),
            'meta' => 'Sumber: Order terbayar (payment paid)',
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
        $rows = array_map(static fn (array $line): array => [
            ['value' => $line['order_number'], 'type' => 'text'],
            ['value' => $line['date'] ?? '', 'type' => 'date'],
            ['value' => (float) $line['gross_amount'], 'type' => 'currency'],
            ['value' => (float) $line['dpp'], 'type' => 'currency'],
            ['value' => (float) $line['ppn'], 'type' => 'currency'],
        ], $report['orders']);

        $totals = [
            ['value' => 'TOTAL', 'type' => 'text'],
            ['value' => '', 'type' => 'text'],
            ['value' => (float) $report['gross_amount'], 'type' => 'currency'],
            ['value' => (float) $report['dpp'], 'type' => 'currency'],
            ['value' => (float) $report['ppn'], 'type' => 'currency'],
        ];

        return [
            'sheet' => 'PPN Keluaran',
            'title' => 'LAPORAN PPN KELUARAN',
            'period' => $this->periodLabel($from, $to),
            'meta' => 'PPN inklusif '.$this->percentLabel((float) $report['tax_rate_percent']).' dari total transaksi',
            'columns' => [
                ['header' => 'No. Order', 'width' => 24, 'type' => 'text'],
                ['header' => 'Tanggal', 'width' => 14, 'type' => 'date'],
                ['header' => 'Total', 'width' => 18, 'type' => 'currency'],
                ['header' => 'DPP', 'width' => 18, 'type' => 'currency'],
                ['header' => 'PPN', 'width' => 18, 'type' => 'currency'],
            ],
            'rows' => $rows,
            'totals' => $totals,
            'notes' => ['PPN dihitung inklusif dari total transaksi order yang telah dibayar.'],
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
        return $this->wantsFormat($request, 'csv') || $this->wantsFormat($request, 'xlsx');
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
            ['Pendapatan bersih', (float) $report['revenue_net'], 'currency', true],
            ['HPP (COGS)', (float) $report['cogs'], 'currency', false],
            ['Laba kotor', (float) $report['profit'], 'currency', true],
            ['Biaya operasional', (float) $report['operating_expenses'], 'currency', false],
            ['Laba bersih', (float) $report['net_profit'], 'currency', true],
            ['Margin kotor (%)', (float) $report['profit_margin_percent'], 'percent', false],
            ['Margin bersih (%)', (float) $report['net_profit_margin_percent'], 'percent', false],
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
}
