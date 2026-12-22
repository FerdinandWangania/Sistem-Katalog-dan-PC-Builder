<?php

namespace App\Support;

use Illuminate\Support\Carbon;

/**
 * Template seragam untuk semua ekspor laporan keuangan (XLSX & CSV).
 *
 * Struktur laporan:
 * 1. Kop: nama toko, alamat/kontak, judul laporan, periode, info cetak, sumber data.
 * 2. Tabel: header gelap, kolom bertipe (teks, rupiah, persen, tanggal), baris total.
 * 3. Catatan laporan.
 * 4. Blok tanda tangan pembuat laporan ("Dibuat oleh") dan footer dokumen.
 */
final class ReportTemplate
{
    /** @var array<int, string> */
    private const MONTHS_ID = [
        1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr', 5 => 'Mei', 6 => 'Jun',
        7 => 'Jul', 8 => 'Agu', 9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des',
    ];

    /**
     * @param  array<string, mixed>  $store
     * @param  array{name: string, role: string}  $actor
     * @param  array{
     *     sheet: string,
     *     title: string,
     *     period: string,
     *     meta: string,
     *     columns: list<array{header: string, width?: int|float, type?: string}>,
     *     rows: list<list<mixed>>,
     *     totals?: list<mixed>|null,
     *     notes?: list<string>
     * }  $report
     */
    public static function xlsx(array $store, array $actor, array $report): string
    {
        $storeName = self::storeName($store);

        return XlsxWriter::buildReport([
            'sheet' => $report['sheet'],
            'logo_path' => public_path('images/buildwise-logo.png'),
            'store_name' => $storeName,
            'store_contact' => self::contactLine($store),
            'title' => $report['title'],
            'period' => $report['period'],
            'printed_by' => $actor['name'],
            'printed_at' => self::printedAt(),
            'meta' => $report['meta'],
            'columns' => $report['columns'],
            'rows' => $report['rows'],
            'totals' => $report['totals'] ?? null,
            'notes' => $report['notes'] ?? [],
            'signature' => [
                'label' => 'Dibuat oleh,',
                'name' => $actor['name'],
                'role' => $actor['role'] !== $actor['name'] ? $actor['role'] : '',
            ],
            'footer' => 'Dokumen ini dihasilkan otomatis oleh '.$storeName.'.',
        ]);
    }

    /**
     * @param  array<string, mixed>  $store
     * @param  array{name: string, role: string}  $actor
     * @param  array<string, mixed>  $report
     */
    public static function pdf(array $store, array $actor, array $report): string
    {
        $storeName = self::storeName($store);

        return PdfWriter::buildReport([
            'sheet' => $report['sheet'],
            'logo_path' => public_path('images/buildwise-logo.png'),
            'store_name' => $storeName,
            'store_contact' => self::contactLine($store),
            'title' => $report['title'],
            'period' => $report['period'],
            'printed_by' => $actor['name'],
            'printed_at' => self::printedAt(),
            'meta' => $report['meta'],
            'columns' => $report['columns'],
            'rows' => $report['rows'],
            'totals' => $report['totals'] ?? null,
            'notes' => $report['notes'] ?? [],
            'signature' => [
                'label' => 'Dibuat oleh,',
                'name' => $actor['name'],
                'role' => $actor['role'] !== $actor['name'] ? $actor['role'] : '',
            ],
            'footer' => 'Dokumen ini dihasilkan otomatis oleh '.$storeName.'.',
        ]);
    }

    /**
     * @param  array<string, mixed>  $store
     * @param  array{name: string, role: string}  $actor
     * @param  array<string, mixed>  $report
     */
    public static function csv(array $store, array $actor, array $report): string
    {
        $storeName = self::storeName($store);
        $lines = [[$storeName]];
        $contact = self::contactLine($store);
        $meta = trim((string) ($report['meta'] ?? ''));

        if ($contact !== '') {
            $lines[] = [$contact];
        }

        $lines[] = [(string) $report['title']];
        $lines[] = ['Periode '.$report['period']];
        $lines[] = ['Dicetak oleh: '.$actor['name'].' · '.self::printedAt()];

        if ($meta !== '') {
            $lines[] = [$meta];
        }

        $lines[] = [];
        $lines[] = array_map(
            static fn (array $column): string => (string) $column['header'],
            $report['columns'],
        );

        foreach ($report['rows'] as $row) {
            $lines[] = array_map(self::plainValue(...), $row);
        }

        if (($report['totals'] ?? null) !== null) {
            $lines[] = array_map(self::plainValue(...), $report['totals']);
        }

        $notes = array_values(array_filter(
            (array) ($report['notes'] ?? []),
            static fn (mixed $note): bool => is_string($note) && $note !== '',
        ));

        if ($notes !== []) {
            $lines[] = [];

            foreach ($notes as $note) {
                $lines[] = [$note];
            }
        }

        $lines[] = [];
        $lines[] = ['Dibuat oleh,'];
        $lines[] = [];
        $lines[] = [$actor['name']];
        $role = $actor['role'] !== $actor['name'] ? $actor['role'] : '';

        if ($role !== '') {
            $lines[] = [$role];
        }

        $lines[] = [];
        $lines[] = ['Dokumen ini dihasilkan otomatis oleh '.$storeName.'.'];

        $handle = fopen('php://temp', 'r+');

        if ($handle === false) {
            return '';
        }

        fwrite($handle, "\xEF\xBB\xBF");

        foreach ($lines as $line) {
            if ($line === []) {
                fwrite($handle, "\n");

                continue;
            }

            fputcsv($handle, array_map(self::csvCell(...), $line), ',', '"', '');
        }

        rewind($handle);
        $contents = stream_get_contents($handle);
        fclose($handle);

        return $contents === false ? '' : $contents;
    }

    private static function plainValue(mixed $cell): mixed
    {
        if (is_array($cell) && array_key_exists('value', $cell)) {
            return $cell['value'];
        }

        return $cell;
    }

    private static function csvCell(mixed $value): mixed
    {
        if (! is_string($value)) {
            return $value;
        }

        return preg_match('/^\s*[=+\-@\t\r]/', $value) === 1 ? "'".$value : $value;
    }

    /**
     * @param  array<string, mixed>  $store
     */
    private static function storeName(array $store): string
    {
        $name = trim((string) ($store['store_name'] ?? ''));

        return $name !== '' ? $name : 'BuildWise PC Store';
    }

    /**
     * @param  array<string, mixed>  $store
     */
    private static function contactLine(array $store): string
    {
        $parts = array_filter([
            trim((string) ($store['store_address'] ?? '')),
            trim((string) ($store['store_phone'] ?? '')),
            trim((string) ($store['store_email'] ?? '')),
        ], static fn (string $value): bool => $value !== '');

        return implode(' · ', $parts);
    }

    private static function printedAt(): string
    {
        $now = Carbon::now()->timezone('Asia/Makassar');

        return $now->day.' '.self::MONTHS_ID[$now->month].' '.$now->year.' '.$now->format('H:i').' WITA';
    }
}
