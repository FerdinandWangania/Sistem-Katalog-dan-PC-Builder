<?php

namespace App\Support;

/**
 * Enrichment TDP/length dari backend/database/pc_specs.json (opsi 2, issue #36).
 *
 * Aturan pencocokan: nama produk dinormalisasi (huruf besar, hanya A-Z0-9),
 * lalu dicocokkan substring. Bila beberapa aturan cocok, yang terpanjang
 * menang (mis. 14700KF > 14700K > 14700F > 14700; aturan all[3050,6GB] >
 * match RTX3050). Hanya mengisi specs yang kosong — tidak pernah menimpa.
 */
class PcSpecs
{
    /** @var array|null Cache data JSON yang sudah diurutkan. */
    private static ?array $data = null;

    /**
     * Normalisasi untuk pencocokan: "RTX 5060 OC 8GB" -> "RTX5060OC8GB".
     */
    public static function normalize(string $value): string
    {
        return preg_replace('/[^A-Z0-9]+/', '', strtoupper($value)) ?? '';
    }

    /**
     * Lokasi pc_specs.json: pakai database_path() bila aplikasi Laravel aktif,
     * fallback path relatif dari file ini (untuk unit test tanpa bootstrapping).
     */
    public static function filePath(): string
    {
        if (function_exists('app')) {
            try {
                $candidate = app()->databasePath('pc_specs.json');

                if (is_string($candidate) && $candidate !== '') {
                    return $candidate;
                }
            } catch (\Throwable) {
                // Unit test tanpa aplikasi: lanjut ke fallback di bawah.
            }
        }

        return dirname(__DIR__, 2).DIRECTORY_SEPARATOR.'database'.DIRECTORY_SEPARATOR.'pc_specs.json';
    }

    /**
     * @return array{version: int, gpu: array, cpu: array, case: array}
     */
    public static function data(): array
    {
        if (self::$data !== null) {
            return self::$data;
        }

        $path = self::filePath();

        if (! is_file($path)) {
            return self::$data = ['version' => 0, 'gpu' => [], 'cpu' => [], 'case' => []];
        }

        $decoded = json_decode((string) file_get_contents($path), true);

        if (! is_array($decoded)) {
            return self::$data = ['version' => 0, 'gpu' => [], 'cpu' => [], 'case' => []];
        }

        foreach (['gpu', 'cpu', 'case'] as $section) {
            $rules = array_values(array_filter(
                (array) ($decoded[$section] ?? []),
                fn ($rule) => is_array($rule) && (isset($rule['match']) || isset($rule['all'])),
            ));

            // Aturan terpanjang dulu agar varian spesifik menang atas generik.
            usort($rules, fn ($a, $b) => self::ruleWeight($b) <=> self::ruleWeight($a));

            $decoded[$section] = $rules;
        }

        return self::$data = $decoded;
    }

    public static function clearCache(): void
    {
        self::$data = null;
    }

    /**
     * Cari aturan pertama yang cocok untuk kategori + nama produk.
     */
    public static function matchRule(string $category, string $name): ?array
    {
        $section = strtolower(trim($category));

        if (! in_array($section, ['gpu', 'cpu', 'case'], true)) {
            return null;
        }

        $normalized = self::normalize($name);

        if ($normalized === '') {
            return null;
        }

        foreach (self::data()[$section] as $rule) {
            if (isset($rule['all'])) {
                $tokens = array_map(self::normalize(...), (array) $rule['all']);
                $hit = $tokens !== [] && collect($tokens)->every(fn ($t) => $t !== '' && str_contains($normalized, $t));

                if ($hit) {
                    return $rule;
                }

                continue;
            }

            $token = self::normalize((string) $rule['match']);

            if ($token !== '' && str_contains($normalized, $token)) {
                return $rule;
            }
        }

        return null;
    }

    /**
     * Isi specs yang kosong dari pc_specs.json. Selalu kembalikan array.
     *
     * - gpu/cpu: specs.tdp (watt, int) bila kosong.
     * - case: specs.max_gpu_length (mm, int) bila max_gpu_length & max_gpu kosong.
     */
    public static function enrich(string $category, string $name, mixed $specs): array
    {
        $specs = is_array($specs) ? $specs : (array) $specs;
        $rule = self::matchRule($category, $name);

        if ($rule === null) {
            return $specs;
        }

        $section = strtolower(trim($category));

        if (($section === 'gpu' || $section === 'cpu') && isset($rule['tdp_w'])) {
            if (! isset($specs['tdp']) || trim((string) $specs['tdp']) === '') {
                $specs['tdp'] = (int) $rule['tdp_w'];
            }
        }

        if ($section === 'case' && isset($rule['max_gpu_mm'])) {
            $existing = $specs['max_gpu_length'] ?? $specs['max_gpu'] ?? null;

            if ($existing === null || trim((string) $existing) === '') {
                $specs['max_gpu_length'] = (int) $rule['max_gpu_mm'];
            }
        }

        return $specs;
    }

    private static function ruleWeight(array $rule): int
    {
        if (isset($rule['all'])) {
            return array_sum(array_map(
                fn ($token) => strlen(self::normalize((string) $token)),
                (array) $rule['all'],
            ));
        }

        return strlen(self::normalize((string) ($rule['match'] ?? '')));
    }
}
