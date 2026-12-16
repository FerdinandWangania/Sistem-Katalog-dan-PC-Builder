<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;
use MongoDB\Laravel\Schema\Blueprint;

/**
 * Koleksi `settings` untuk Pengaturan Admin (PRD §12).
 * Satu dokumen `key: store` menyimpan override nilai toko.
 */
return new class extends Migration
{
    protected $connection = 'mongodb';

    public function up(): void
    {
        Schema::connection('mongodb')->create('settings', function (Blueprint $collection) {
            $collection->unique('key');
        });
    }

    public function down(): void
    {
        Schema::connection('mongodb')->drop('settings');
    }
};
