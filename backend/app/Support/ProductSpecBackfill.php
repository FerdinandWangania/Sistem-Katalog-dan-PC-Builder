<?php

namespace App\Support;

use App\Models\Product;

/**
 * Backfill spec wajib BE-54 untuk produk lama yang belum lengkap.
 *
 * Hanya mengisi field yang kosong dan hanya untuk produk yang teridentifikasi
 * lewat barcode (atau nama untuk item tanpa barcode). Nilai yang sudah ada
 * tidak pernah ditimpa.
 */
class ProductSpecBackfill
{
    /**
     * Sama dengan ProductController::REQUIRED_SPECS.
     *
     * @var array<string, list<string>>
     */
    public const REQUIRED = [
        'cpu' => ['socket', 'tdp'],
        'motherboard' => ['socket', 'form_factor', 'chipset'],
        'ram' => ['type'],
        'gpu' => ['tdp'],
        'case' => ['form_factor'],
        'psu' => ['wattage_w'],
    ];

    /**
     * Nilai hasil review manual per barcode (barcode di-uppercase).
     *
     * - Motherboard: semua varian M = Micro-ATX; CH510M-K = chipset H510;
     *   A620AM-H2 = chipset A620.
     * - Case: HAVN HS420 & Lancool 215 mendukung ATX; rak server 4U+ dan
     *   aksesoris LCD dari sheet casing memakai ATX agar tidak memblokir
     *   validasi (form factor hanya dipakai untuk kompatibilitas casing).
     * - GPU support bracket bukan GPU; TDP 0 W agar netral di RULE-03.
     * - PSU Voltron 250 = 250 W.
     *
     * @var array<string, array<string, int|string>>
     */
    private const BY_BARCODE = [
        'H81M-T M.2 V20' => ['form_factor' => 'Micro-ATX'],
        'DA-H110D4-GM2' => ['form_factor' => 'Micro-ATX'],
        'DA-H81-BM2' => ['form_factor' => 'Micro-ATX'],
        'GA-H110M-S2PH' => ['form_factor' => 'Micro-ATX'],
        'GA-H110M-M.2' => ['form_factor' => 'Micro-ATX'],
        'H81M-H M.2' => ['form_factor' => 'Micro-ATX'],
        'B450M STEEL' => ['form_factor' => 'Micro-ATX'],
        'CH510M-K M.2 V21' => ['chipset' => 'H510'],
        'A620AM-H2' => ['chipset' => 'A620'],
        'HVN-CA-HS420-07' => ['form_factor' => 'ATX'],
        'LANCOOL 215W WHITE' => ['form_factor' => 'ATX'],
        'WIR4504S' => ['form_factor' => 'ATX'],
        'WIR4506S' => ['form_factor' => 'ATX'],
        'WIR4508S' => ['form_factor' => 'ATX'],
        'WIR4510S' => ['form_factor' => 'ATX'],
        'WIR4512S' => ['form_factor' => 'ATX'],
        'WR5004S' => ['form_factor' => 'ATX'],
        'WR5006S' => ['form_factor' => 'ATX'],
        'WR5008S' => ['form_factor' => 'ATX'],
        'MCA-U000R-GSBTG-00' => ['tdp' => 0],
        'VOLTRON 250 BRONZE S BLACK' => ['wattage_w' => 250],
    ];

    /**
     * Fallback untuk item tanpa barcode.
     *
     * @var list<array{category: string, contains: list<string>, values: array<string, int|string>}>
     */
    private const BY_NAME = [
        [
            'category' => 'case',
            'contains' => ['9.16 INCH', 'LCD DISPLAY'],
            'values' => ['form_factor' => 'ATX'],
        ],
    ];

    /**
     * Field yang boleh diisi untuk produk ini (hanya yang masih kosong).
     *
     * @param  array<string, mixed>  $specs
     * @return array<string, int|string>
     */
    public static function valuesFor(string $category, array $specs, string $name): array
    {
        $candidates = self::candidates($category, $specs, $name);
        $values = [];

        foreach (self::REQUIRED[$category] ?? [] as $field) {
            if (blank($specs[$field] ?? null) && array_key_exists($field, $candidates)) {
                $values[$field] = $candidates[$field];
            }
        }

        return $values;
    }

    /**
     * Terapkan ke seluruh produk. Mode dry-run tidak menulis apa pun.
     *
     * @return list<array{id: string, category: string, name: string, filled: array<string, int|string>, unresolved: list<string>, applied: bool}>
     */
    public static function apply(bool $dryRun = true): array
    {
        $report = [];

        foreach (self::REQUIRED as $category => $fields) {
            $products = Product::where('category', $category)->get(['_id', 'name', 'specs']);

            foreach ($products as $product) {
                $specs = (array) ($product->specs ?? []);
                $missing = array_values(array_filter(
                    $fields,
                    fn (string $field): bool => blank($specs[$field] ?? null),
                ));

                if ($missing === []) {
                    continue;
                }

                $values = self::valuesFor($category, $specs, (string) $product->name);

                if ($values !== [] && ! $dryRun) {
                    $product->specs = array_merge($specs, $values);
                    $product->save();
                }

                $report[] = [
                    'id' => (string) $product->_id,
                    'category' => $category,
                    'name' => (string) $product->name,
                    'filled' => $values,
                    'unresolved' => array_values(array_diff($missing, array_keys($values))),
                    'applied' => ! $dryRun && $values !== [],
                ];
            }
        }

        return $report;
    }

    /**
     * @param  array<string, mixed>  $specs
     * @return array<string, int|string>
     */
    private static function candidates(string $category, array $specs, string $name): array
    {
        $barcode = strtoupper(trim((string) ($specs['barcode'] ?? '')));

        if ($barcode !== '' && isset(self::BY_BARCODE[$barcode])) {
            return self::BY_BARCODE[$barcode];
        }

        $normalized = PcSpecs::normalize($name);

        if ($normalized === '') {
            return [];
        }

        foreach (self::BY_NAME as $rule) {
            if ($rule['category'] !== $category) {
                continue;
            }

            $hit = collect($rule['contains'])->every(
                fn (string $token): bool => str_contains($normalized, PcSpecs::normalize($token)),
            );

            if ($hit) {
                return $rule['values'];
            }
        }

        return [];
    }
}
