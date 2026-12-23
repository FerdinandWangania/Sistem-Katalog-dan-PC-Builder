<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;
use MongoDB\Laravel\Schema\Blueprint;

/**
 * Koleksi `invoices` untuk bukti pembayaran PDF.
 */
return new class extends Migration
{
    protected $connection = 'mongodb';

    public function up(): void
    {
        Schema::connection('mongodb')->create('invoices', function (Blueprint $collection) {
            $collection->unique('invoice_number');
            $collection->unique('order_id');
            $collection->index('user_id');
            $collection->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::connection('mongodb')->dropIfExists('invoices');
    }
};
