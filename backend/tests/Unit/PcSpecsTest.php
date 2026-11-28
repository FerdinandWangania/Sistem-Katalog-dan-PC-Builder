<?php

namespace Tests\Unit;

use App\Support\PcSpecs;
use PHPUnit\Framework\TestCase;

class PcSpecsTest extends TestCase
{
    protected function tearDown(): void
    {
        PcSpecs::clearCache();

        parent::tearDown();
    }

    public function test_data_file_loads_with_version_and_sources(): void
    {
        $data = PcSpecs::data();

        $this->assertSame(1, $data['version']);
        $this->assertNotEmpty($data['gpu']);
        $this->assertNotEmpty($data['cpu']);
        $this->assertNotEmpty($data['case']);

        // Gerbang kualitas: tiap nilai WAJIB mencantumkan sumber (issue #36).
        foreach (['gpu', 'cpu', 'case'] as $section) {
            foreach ($data[$section] as $rule) {
                $label = $rule['match'] ?? implode('+', (array) $rule['all']);

                $this->assertNotEmpty(
                    $rule['sources'] ?? [],
                    "Aturan {$section} [{$label}] tidak mencantumkan sumber.",
                );
            }
        }
    }

    public function test_gpu_tdp_matches_popular_chips(): void
    {
        $this->assertSame(145, PcSpecs::matchRule('gpu', 'VGA ASUS DUAL RTX 5060 8GB OC GDDR7 128BIT 2FAN')['tdp_w']);
        $this->assertSame(180, PcSpecs::matchRule('gpu', 'VGA MSI RTX 5060TI 16GB SHADOW 2X OC PLUS GDDR7')['tdp_w']);
        $this->assertSame(250, PcSpecs::matchRule('gpu', 'VGA MSI RTX 5070 12GB VENTUS 2X OC BLACK GDDR7')['tdp_w']);
        $this->assertSame(300, PcSpecs::matchRule('gpu', 'VGA MSI RTX 5070TI 16GB VENTUS 3X OC GDDR7')['tdp_w']);
        $this->assertSame(360, PcSpecs::matchRule('gpu', 'VGA COLORFUL IGAME RTX 5080 ULTRA OC 16GB-V2-V')['tdp_w']);
        $this->assertSame(575, PcSpecs::matchRule('gpu', 'VGA ASUS ROG ASTRAL RTX 5090 32GB GDDR7 OC EDITION')['tdp_w']);
        $this->assertSame(130, PcSpecs::matchRule('gpu', 'VGA MSI RTX 5050 8GB VENTUS 2X OC 128BIT 2FAN')['tdp_w']);
        $this->assertSame(170, PcSpecs::matchRule('gpu', 'VGA MSI RTX 3060 VENTUS 2X 12GB OC GDDR6 192-BIT')['tdp_w']);
        $this->assertSame(100, PcSpecs::matchRule('gpu', 'VGA ASUS DUAL RX 9050 8GB GDDR6 OC EDITION')['tdp_w']);
        $this->assertSame(140, PcSpecs::matchRule('gpu', 'VGA LEADTEK NVIDIA RTX PRO 4000 NON-SFF BLACKWELL')['tdp_w']);
        $this->assertSame(30, PcSpecs::matchRule('gpu', 'VGA ASUS GT 1030 SL-2G-BRK')['tdp_w']);
        $this->assertSame(75, PcSpecs::matchRule('gpu', 'VGA DIGITAL ALIANCE GTX 1050 4GD5 128BIT')['tdp_w']);
    }

    public function test_gpu_3050_variant_6gb_wins_over_generic_8gb(): void
    {
        // Aturan all[3050,6GB] harus menang atas match RTX3050 generik.
        $this->assertSame(70, PcSpecs::matchRule('gpu', 'VGA MSI RTX 3050 VENTUS 2X XS 6GB OC GDDR6 2FAN')['tdp_w']);
        $this->assertSame(70, PcSpecs::matchRule('gpu', 'VGA GIGABYTE RTX 3050 WINDFORCE OC V2 6GB GDDR6 96BIT 2 FAN')['tdp_w']);
        $this->assertSame(70, PcSpecs::matchRule('gpu', 'VGA ZOTAC GAMING RTX 3050 TWIN EDGE OC 6GB GDDR6 96BIT 2FAN')['tdp_w']);
        $this->assertSame(130, PcSpecs::matchRule('gpu', 'VGA COLORFUL RTX 3050 NB DUO 8G-V2-V GDDR6 128BIT')['tdp_w']);
        $this->assertSame(70, PcSpecs::matchRule('gpu', 'VGA ASUS DUAL RTX 3050 OC EDITION 6GB GDDR6 2 FAN')['tdp_w']);
    }

    public function test_cpu_tdp_matches_popular_models(): void
    {
        $this->assertSame(125, PcSpecs::matchRule('cpu', 'PROC INTEL CORE - i7 14700K BOX Raptor Lake (BX8071514700K)')['tdp_w']);
        $this->assertSame(125, PcSpecs::matchRule('cpu', 'PROCESSOR INTEL CORE i7 14700KF RAPTOR LAKE')['tdp_w']);
        $this->assertSame(65, PcSpecs::matchRule('cpu', 'PROCESSOR INTEL CORE i7 14700F RAPTOR LAKE')['tdp_w']);
        $this->assertSame(65, PcSpecs::matchRule('cpu', 'PROCESSOR INTEL CORE i5 12400 BOX ALDER LAKE')['tdp_w']);
        $this->assertSame(60, PcSpecs::matchRule('cpu', 'PROCESSOR INTEL CORE i3 12100F ALDER LAKE HARUS PASANG VGA')['tdp_w']);
        $this->assertSame(125, PcSpecs::matchRule('cpu', 'PROCESSOR INTEL CORE ULTRA 5 245K ARROW LAKE')['tdp_w']);
        $this->assertSame(65, PcSpecs::matchRule('cpu', 'PROCESSOR INTEL CORE ULTRA 7 265 BOX ARROW LAKE')['tdp_w']);
        $this->assertSame(46, PcSpecs::matchRule('cpu', 'PROCESSOR INTEL DUAL CORE G7400 Alder Lake include Fan')['tdp_w']);
        $this->assertSame(105, PcSpecs::matchRule('cpu', 'PROCESSOR AMD RYZEN 5 5600X3D BOX TANPA FAN')['tdp_w']);
        $this->assertSame(65, PcSpecs::matchRule('cpu', 'PROCESSOR AMD RYZEN 5 5600 BOX INCLUDE FAN HARUS PASANG VGA')['tdp_w']);
        $this->assertSame(120, PcSpecs::matchRule('cpu', 'PROCESSOR AMD RYZEN 7 7800X3D TRAY TANPA FAN')['tdp_w']);
        $this->assertSame(120, PcSpecs::matchRule('cpu', 'PROCESSOR AMD RYZEN 7 9800X3D 8 CORE TRAY TANPA FAN')['tdp_w']);
        $this->assertSame(65, PcSpecs::matchRule('cpu', 'PROCESSOR AMD RYZEN 5 7500X3D TRAY')['tdp_w']);
        $this->assertSame(120, PcSpecs::matchRule('cpu', 'PROCESSOR AMD RYZEN 7 7700X3D BOX TANPA FAN')['tdp_w']);
        $this->assertSame(65, PcSpecs::matchRule('cpu', 'PROCESSOR AMD RYZEN 7 7700 TRAY TANPA FAN')['tdp_w']);
        $this->assertSame(170, PcSpecs::matchRule('cpu', 'PROCESSOR AMD RYZEN 9 9950X BOX TANPA FAN')['tdp_w']);
        $this->assertSame(65, PcSpecs::matchRule('cpu', 'PROCESSOR AMD RYZEN 7 8700G BOX INCLUDE FAN')['tdp_w']);
    }

    public function test_case_max_gpu_matches_verified_models(): void
    {
        $this->assertSame(352, PcSpecs::matchRule('case', 'CASING NZXT H3 Flow Micro-ATX White Include 1fan (CC-H31FW-01)')['max_gpu_mm']);
        $this->assertSame(390, PcSpecs::matchRule('case', 'CASING MSI MAG PANO M100R PZ M-ATX include 4Fan- BLACK')['max_gpu_mm']);
        $this->assertSame(405, PcSpecs::matchRule('case', 'CASING Corsair FRAME 4000D RS ARGB E-ATX WHITE (CC-9011297-WW)')['max_gpu_mm']);
        $this->assertSame(455, PcSpecs::matchRule('case', 'CASING LIAN LI O11 DYNAMIC EVO RGB E-ATX WHITE')['max_gpu_mm']);
    }

    public function test_enrich_fills_missing_but_never_overwrites(): void
    {
        $filled = PcSpecs::enrich('gpu', 'VGA ASUS DUAL RTX 5060 8GB OC GDDR7', []);

        $this->assertSame(145, $filled['tdp']);

        $kept = PcSpecs::enrich('gpu', 'VGA ASUS DUAL RTX 5060 8GB OC GDDR7', ['tdp' => 999]);

        $this->assertSame(999, $kept['tdp'], 'Specs yang sudah ada tidak boleh ditimpa.');

        $caseFilled = PcSpecs::enrich('case', 'CASING NZXT H3 Flow Micro-ATX White', ['form_factor' => 'mATX']);

        $this->assertSame(352, $caseFilled['max_gpu_length']);
        $this->assertSame('mATX', $caseFilled['form_factor']);
    }

    public function test_unknown_models_stay_unknown(): void
    {
        $this->assertNull(PcSpecs::matchRule('gpu', 'Cooler Master ARGB GPU Support Bracket (MCA-U000R-GSBTG-00)'));
        $this->assertNull(PcSpecs::matchRule('case', 'CASING ARMAGGEDDON TRON HOLO-3 MATX White'));

        $untouched = ['socket' => 'AM5'];

        $this->assertSame($untouched, PcSpecs::enrich('cpu', 'PROSESOR MISTERIUS XYZ 9999', $untouched));
    }

    public function test_dataset_coverage_meets_opsi2_threshold(): void
    {
        $path = dirname(PcSpecs::filePath()).DIRECTORY_SEPARATOR.'blessing_products.json';
        $payload = json_decode((string) file_get_contents($path), true);
        $products = $payload['products'] ?? [];

        $miss = ['gpu' => [], 'cpu' => []];

        foreach ($products as $product) {
            $category = strtolower((string) ($product['category'] ?? ''));

            if (! isset($miss[$category])) {
                continue;
            }

            // Abaikan aksesori yang salah kategori (bracket GPU tercatat sebagai gpu).
            if ($category === 'gpu' && str_contains(strtolower($product['name'] ?? ''), 'bracket')) {
                continue;
            }

            if (PcSpecs::matchRule($category, (string) ($product['name'] ?? '')) === null) {
                $miss[$category][] = $product['name'];
            }
        }

        $this->assertSame([], $miss['gpu'], 'Semua GPU dataset harus terpetakan.');
        $this->assertSame([], $miss['cpu'], 'Semua CPU dataset harus terpetakan.');
    }
}
