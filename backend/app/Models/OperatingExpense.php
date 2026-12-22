<?php

namespace App\Models;

use Illuminate\Support\Carbon;
use MongoDB\Laravel\Eloquent\Model;

/**
 * Biaya operasional toko (beban di luar HPP) untuk laporan laba bersih.
 *
 * @property string $_id
 * @property Carbon $expense_date
 * @property string $category
 * @property string $description
 * @property float $amount
 * @property string|null $created_by
 * @property string|null $created_by_name
 * @property string|null $updated_by
 * @property string|null $updated_by_name
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class OperatingExpense extends Model
{
    /** @var array<string, string> */
    public const CATEGORIES = [
        'sewa' => 'Sewa Tempat',
        'gaji' => 'Gaji & Tunjangan',
        'listrik_internet' => 'Listrik & Internet',
        'iklan' => 'Iklan & Marketing',
        'pengiriman' => 'Pengiriman & Logistik',
        'administrasi' => 'Administrasi & Bank',
        'lainnya' => 'Lainnya',
    ];

    protected $connection = 'mongodb';

    protected $collection = 'operating_expenses';

    protected $fillable = [
        'expense_date',
        'category',
        'description',
        'amount',
        'created_by',
        'created_by_name',
        'updated_by',
        'updated_by_name',
    ];

    protected function casts(): array
    {
        return [
            'expense_date' => 'datetime',
            'amount' => 'float',
        ];
    }
}
