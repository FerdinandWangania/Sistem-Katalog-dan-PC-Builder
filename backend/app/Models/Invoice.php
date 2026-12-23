<?php

namespace App\Models;

use Carbon\Carbon;
use MongoDB\Laravel\Eloquent\Model;

/**
 * Invoice — bukti pembayaran resmi untuk pesanan yang sudah lunas.
 *
 * Satu pesanan maksimal satu invoice. File PDF disimpan di disk lokal
 * (storage/app/private/invoices) dan dikirim ke email pembeli secara otomatis
 * saat pembayaran terkonfirmasi (lihat PaymentController@applyStatus).
 *
 * @property string $_id
 * @property string $order_id -- ref. orders._id
 * @property string $order_number -- denormalisasi untuk tampilan
 * @property string $invoice_number -- e.g. "INV-YYYYMMDD-XXXX" (unik)
 * @property string|null $user_id -- ref. users._id
 * @property string|null $user_email -- email penerima invoice
 * @property string|null $user_name -- nama pembeli
 * @property float $amount -- total bayar
 * @property string|null $pdf_path -- path relatif di disk lokal
 * @property Carbon|null $sent_at -- kapan email berhasil dikirim
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class Invoice extends Model
{
    protected $connection = 'mongodb';

    protected $collection = 'invoices';

    protected $fillable = [
        'order_id',
        'order_number',
        'invoice_number',
        'user_id',
        'user_email',
        'user_name',
        'amount',
        'pdf_path',
        'sent_at',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'float',
            'sent_at' => 'datetime',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    public function order()
    {
        return $this->belongsTo(Order::class, 'order_id');
    }
}
