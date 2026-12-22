<?php

namespace App\Services;

use App\Models\PeriodClosing;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

/**
 * Tutup buku bulanan: mengunci periode dan menyimpan snapshot laporan.
 */
class PeriodClosingService
{
    public function __construct(
        private readonly FinanceService $finance,
        private readonly FinanceAuditService $audit,
    ) {}

    public function findForDate(Carbon $date): ?PeriodClosing
    {
        return PeriodClosing::where('period', $date->format('Y-m'))->first();
    }

    public function isClosed(Carbon $date): bool
    {
        return $this->findForDate($date) !== null;
    }

    /**
     * Tolak perubahan data yang bertanggal pada periode sudah ditutup.
     */
    public function assertOpen(Carbon $date, string $field = 'date'): void
    {
        $closing = $this->findForDate($date);

        if ($closing) {
            throw ValidationException::withMessages([
                $field => ["Periode {$closing->period} sudah ditutup. Buka kembali periode di Keuangan > Audit & Tutup Buku untuk mengubah data."],
            ]);
        }
    }

    public function close(string $period, ?User $user = null, ?string $notes = null): PeriodClosing
    {
        $start = $this->parsePeriod($period);

        if ($start->copy()->startOfMonth()->gt(now()->startOfMonth())) {
            throw ValidationException::withMessages([
                'period' => ['Periode belum berjalan dan belum bisa ditutup.'],
            ]);
        }

        if (PeriodClosing::where('period', $period)->exists()) {
            throw ValidationException::withMessages([
                'period' => ["Periode {$period} sudah ditutup."],
            ]);
        }

        $end = $start->copy()->endOfMonth()->endOfDay();
        $profitLoss = $this->finance->profitLoss($start, $end);
        $tax = $this->finance->tax($start, $end);
        $cashFlow = $this->finance->cashFlow($start, $end);

        $summary = [
            'orders_count' => (int) $profitLoss['orders_count'],
            'revenue_net' => (float) $profitLoss['revenue_net_after_refunds'],
            'cogs' => (float) $profitLoss['cogs_after_refunds'],
            'profit' => (float) $profitLoss['profit'],
            'operating_expenses' => (float) $profitLoss['operating_expenses'],
            'net_profit' => (float) $profitLoss['net_profit'],
            'income_tax' => (float) $profitLoss['income_tax'],
            'net_profit_after_tax' => (float) $profitLoss['net_profit_after_tax'],
            'tax_payable' => (float) $tax['tax_payable'],
            'net_cash_flow' => (float) $cashFlow['net_cash_flow'],
        ];

        $closing = PeriodClosing::create([
            'period' => $period,
            'period_start' => $start,
            'period_end' => $end,
            'summary' => $summary,
            'notes' => $notes !== null && trim($notes) !== '' ? trim($notes) : null,
            'closed_by' => $user ? (string) $user->_id : null,
            'closed_by_name' => $user?->name,
            'closed_at' => now(),
        ]);

        $this->audit->log(
            'closing.created',
            "Tutup buku periode {$period}",
            $user,
            'period_closing',
            (string) $closing->_id,
            (float) $summary['net_profit_after_tax'],
            null,
            $summary,
        );

        return $closing;
    }

    public function reopen(PeriodClosing $closing, ?User $user = null): void
    {
        $snapshot = $closing->summary;
        $closingId = (string) $closing->_id;
        $period = $closing->period;
        $closing->delete();

        $this->audit->log(
            'closing.reopened',
            "Buka kembali periode {$period}",
            $user,
            'period_closing',
            $closingId,
            null,
            $snapshot,
            null,
        );
    }

    private function parsePeriod(string $period): Carbon
    {
        if (preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $period) !== 1) {
            throw ValidationException::withMessages([
                'period' => ['Format periode harus YYYY-MM, contoh 2026-12.'],
            ]);
        }

        return Carbon::createFromFormat('Y-m-d', $period.'-01')->startOfDay();
    }
}
