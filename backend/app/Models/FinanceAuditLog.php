<?php

namespace App\Models;

use Illuminate\Support\Carbon;
use MongoDB\Laravel\Eloquent\Model;

/**
 * Jejak audit transaksi keuangan (biaya, pembelian, order, pengaturan, tutup buku).
 *
 * @property string $_id
 * @property string $action
 * @property string|null $entity_type
 * @property string|null $entity_id
 * @property string $description
 * @property float|null $amount
 * @property array<string, mixed>|null $before
 * @property array<string, mixed>|null $after
 * @property string|null $user_id
 * @property string|null $user_name
 * @property string|null $user_role
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class FinanceAuditLog extends Model
{
    protected $connection = 'mongodb';

    protected $collection = 'finance_audit_logs';

    protected $fillable = [
        'action',
        'entity_type',
        'entity_id',
        'description',
        'amount',
        'before',
        'after',
        'user_id',
        'user_name',
        'user_role',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'float',
            'before' => 'array',
            'after' => 'array',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }
}
