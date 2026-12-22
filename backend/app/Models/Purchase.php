<?php

namespace App\Models;

use Illuminate\Support\Carbon;
use MongoDB\Laravel\Eloquent\Model;

/**
 * Pembelian stok dari supplier beserta rincian harga beli per produk.
 * Dipakai untuk menghitung HPP aktual (rata-rata bergerak) dan menambah stok.
 *
 * @property string $_id
 * @property Carbon $purchase_date
 * @property string $supplier
 * @property string|null $invoice_number
 * @property string|null $notes
 * @property list<array<string, mixed>> $items
 * @property float $total_amount
 * @property int $total_qty
 * @property string|null $created_by
 * @property string|null $created_by_name
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class Purchase extends Model
{
    protected $connection = 'mongodb';

    protected $collection = 'purchases';

    protected $fillable = [
        'purchase_date',
        'supplier',
        'invoice_number',
        'notes',
        'items',
        'total_amount',
        'total_qty',
        'created_by',
        'created_by_name',
    ];

    protected function casts(): array
    {
        return [
            'purchase_date' => 'datetime',
            'items' => 'array',
            'total_amount' => 'float',
            'total_qty' => 'integer',
        ];
    }
}
