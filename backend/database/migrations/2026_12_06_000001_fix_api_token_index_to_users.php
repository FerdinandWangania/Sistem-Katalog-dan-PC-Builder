<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Perbaikan index api_token.
 *
 * Sparse unique index tetap mengindeks dokumen `api_token: null`, sehingga
 * logout/reset password akun kedua gagal E11000 saat menulis null. Ganti dengan
 * partial unique index yang hanya mengindeks nilai string; bersihkan null yang
 * sudah terlanjur ada.
 */
return new class extends Migration
{
    protected $connection = 'mongodb';

    public function up(): void
    {
        $collection = DB::connection('mongodb')->getDatabase()->selectCollection('users');

        $this->dropApiTokenIndex($collection);

        $collection->updateMany(
            ['api_token' => null],
            ['$unset' => ['api_token' => '']],
        );

        $collection->createIndex(
            ['api_token' => 1],
            [
                'name' => 'api_token_1',
                'unique' => true,
                'partialFilterExpression' => ['api_token' => ['$type' => 'string']],
            ],
        );
    }

    public function down(): void
    {
        $collection = DB::connection('mongodb')->getDatabase()->selectCollection('users');

        $this->dropApiTokenIndex($collection);

        $collection->updateMany(
            ['api_token' => null],
            ['$unset' => ['api_token' => '']],
        );

        $collection->createIndex(
            ['api_token' => 1],
            [
                'name' => 'api_token_1',
                'unique' => true,
                'sparse' => true,
            ],
        );
    }

    private function dropApiTokenIndex($collection): void
    {
        foreach ($collection->listIndexes() as $index) {
            if ($index->getName() === 'api_token_1') {
                $collection->dropIndex('api_token_1');

                return;
            }
        }
    }
};
