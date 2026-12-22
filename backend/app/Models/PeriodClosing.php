<?php

namespace App\Models;

use Illuminate\Support\Carbon;
use MongoDB\Laravel\Eloquent\Model;

/**
 * Periode akuntansi yang sudah ditutup (tutup buku bulanan).
 * Menyimpan snapshot ringkasan laporan saat periode dikunci.
 *
 * @property string $_id
 * @property string $period -- format YYYY-MM
 * @property Carbon $period_start
 * @property Carbon $period_end
 * @property array<string, float|int> $summary
 * @property string|null $notes
 * @property string|null $closed_by
 * @property string|null $closed_by_name
 * @property Carbon $closed_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class PeriodClosing extends Model
{
    protected $connection = 'mongodb';

    protected $collection = 'period_closings';

    protected $fillable = [
        'period',
        'period_start',
        'period_end',
        'summary',
        'notes',
        'closed_by',
        'closed_by_name',
        'closed_at',
    ];

    protected function casts(): array
    {
        return [
            'period_start' => 'datetime',
            'period_end' => 'datetime',
            'summary' => 'array',
            'closed_at' => 'datetime',
        ];
    }
}
