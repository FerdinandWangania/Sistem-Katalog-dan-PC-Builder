<?php

namespace App\Console\Commands;

use App\Support\ProductSpecBackfill;
use Illuminate\Console\Command;

class BackfillProductSpecs extends Command
{
    protected $signature = 'products:backfill-specs {--apply : Simpan nilai ke database}';

    protected $description = 'Lengkapi spec wajib BE-54 pada produk lama yang masih kosong.';

    public function handle(): int
    {
        $dryRun = ! $this->option('apply');
        $report = ProductSpecBackfill::apply($dryRun);

        if ($report === []) {
            $this->info('Tidak ada produk dengan spec wajib yang kosong.');

            return self::SUCCESS;
        }

        $this->table(
            ['Kategori', 'Produk', 'Diisi', 'Belum teratasi'],
            array_map(fn (array $row): array => [
                $row['category'],
                $row['name'],
                $row['filled'] === [] ? '-' : json_encode($row['filled'], JSON_UNESCAPED_UNICODE),
                $row['unresolved'] === [] ? '-' : implode(', ', $row['unresolved']),
            ], $report),
        );

        $resolved = count(array_filter($report, fn (array $row): bool => $row['filled'] !== []));
        $unresolved = count(array_filter($report, fn (array $row): bool => $row['unresolved'] !== []));

        if ($dryRun) {
            $this->warn("Dry-run: {$resolved} produk akan diperbarui. Jalankan dengan --apply untuk menyimpan.");
        } else {
            $this->info("{$resolved} produk diperbarui.");
        }

        if ($unresolved > 0) {
            $this->warn("{$unresolved} produk masih punya spec wajib yang belum bisa diisi otomatis.");
        }

        return self::SUCCESS;
    }
}
