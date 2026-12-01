<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Perbaikan index username (issue #70).
 *
 * Sparse unique index tetap mengindeks dokumen `username: null`, sehingga
 * akun kedua tanpa username gagal E11000. Ganti dengan partial unique index
 * yang hanya mengindeks nilai string; bersihkan null yang sudah terlanjur ada.
 */
return new class extends Migration
{
    protected $connection = 'mongodb';

    public function up(): void
    {
        $collection = DB::connection('mongodb')->getDatabase()->selectCollection('users');

        $this->dropUsernameIndex($collection);

        $collection->updateMany(
            ['username' => null],
            ['$unset' => ['username' => '']],
        );

        $collection->createIndex(
            ['username' => 1],
            [
                'name' => 'username_1',
                'unique' => true,
                'partialFilterExpression' => ['username' => ['$type' => 'string']],
            ],
        );
    }

    public function down(): void
    {
        $collection = DB::connection('mongodb')->getDatabase()->selectCollection('users');

        $this->dropUsernameIndex($collection);

        // Sparse unique hanya boleh punya satu null; bersihkan agar rollback aman.
        $collection->updateMany(
            ['username' => null],
            ['$unset' => ['username' => '']],
        );

        $collection->createIndex(
            ['username' => 1],
            [
                'name' => 'username_1',
                'unique' => true,
                'sparse' => true,
            ],
        );
    }

    private function dropUsernameIndex($collection): void
    {
        foreach ($collection->listIndexes() as $index) {
            if ($index->getName() === 'username_1') {
                $collection->dropIndex('username_1');

                return;
            }
        }
    }
};
