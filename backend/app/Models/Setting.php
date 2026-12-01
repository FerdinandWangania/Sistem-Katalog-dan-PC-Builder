<?php

namespace App\Models;

use MongoDB\Laravel\Eloquent\Model;

/**
 * Pengaturan aplikasi berbentuk dokumen key-value (PRD §12).
 *
 * @property string $_id
 * @property string $key
 * @property array<string, mixed> $value
 */
class Setting extends Model
{
    protected $connection = 'mongodb';

    protected $collection = 'settings';

    protected $fillable = [
        'key',
        'value',
    ];

    protected $casts = [
        'value' => 'array',
    ];
}
