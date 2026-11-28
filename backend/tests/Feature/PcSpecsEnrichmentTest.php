<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Support\PcSpecs;
use Tests\TestCase;

/**
 * Opsi 2 (issue #36): rakitan contoh AM5 + LGA1700 dengan nilai enrichment
 * harus lolos RULE-03/06 tanpa ignore_psu_warning.
 */
class PcSpecsEnrichmentTest extends TestCase
{
    /** @var array<int, string> */
    private array $productIds = [];

    protected function tearDown(): void
    {
        Product::whereIn('_id', $this->productIds)->delete();

        parent::tearDown();
    }

    public function test_enriched_names_resolve_real_dataset_tdp(): void
    {
        $cpuSpecs = PcSpecs::enrich('cpu', 'PROCESSOR INTEL CORE i5 12400 BOX ALDER LAKE', ['socket' => 'LGA1700']);
        $gpuSpecs = PcSpecs::enrich('gpu', 'VGA ASUS DUAL RTX 5060 8GB OC GDDR7 128BIT 2FAN', []);
        $caseSpecs = PcSpecs::enrich('case', 'CASING NZXT H3 Flow Micro-ATX White Include 1fan (CC-H31FW-01)', ['form_factor' => 'mATX']);

        $this->assertSame(65, $cpuSpecs['tdp']);
        $this->assertSame('LGA1700', $cpuSpecs['socket']);
        $this->assertSame(145, $gpuSpecs['tdp']);
        $this->assertSame(352, $caseSpecs['max_gpu_length']);
    }

    public function test_am5_example_build_passes_without_bypass(): void
    {
        // Ryzen 5 5600 (65W) + RTX 5060 (145W): total 65+145+15+10+60=295W,
        // rekomendasi 354W -> PSU 550W cukup.
        $response = $this->postJson('/api/builder/validate', $this->buildPayload(
            cpuSpecs: ['socket' => 'AM5', 'tdp' => 65],
            gpuSpecs: ['tdp' => 145, 'length' => 236],
            caseSpecs: ['form_factor' => 'ATX', 'max_gpu_length' => 352],
            psuWatt: 550,
        ));

        $response->assertOk()
            ->assertJsonPath('data.is_compatible', true)
            ->assertJsonPath('data.power_analysis.unknown_tdp', [])
            ->assertJsonPath('data.power_analysis.cpu_tdp_watt', 65)
            ->assertJsonPath('data.power_analysis.gpu_tdp_watt', 145);
    }

    public function test_lga1700_example_build_passes_without_bypass(): void
    {
        // i5-12400 (65W) + RTX 3050 8GB (130W): total 65+130+15+10+60=280W,
        // rekomendasi 336W -> PSU 550W cukup.
        $response = $this->postJson('/api/builder/validate', $this->buildPayload(
            cpuSpecs: ['socket' => 'LGA1700', 'tdp' => 65],
            gpuSpecs: ['tdp' => 130, 'length' => 200],
            caseSpecs: ['form_factor' => 'ATX', 'max_gpu_length' => 352],
            psuWatt: 550,
        ));

        $response->assertOk()
            ->assertJsonPath('data.is_compatible', true)
            ->assertJsonPath('data.power_analysis.unknown_tdp', []);
    }

    public function test_unknown_tdp_still_blocks_without_bypass(): void
    {
        $response = $this->postJson('/api/builder/validate', $this->buildPayload(
            cpuSpecs: ['socket' => 'AM5'],
            gpuSpecs: ['length' => 200],
            caseSpecs: ['form_factor' => 'ATX'],
            psuWatt: 550,
        ));

        $response->assertOk()
            ->assertJsonPath('data.is_compatible', false)
            ->assertJsonPath('data.power_analysis.unknown_tdp', ['cpu', 'gpu']);
    }

    /**
     * @param  array<string, mixed>  $cpuSpecs
     * @param  array<string, mixed>  $gpuSpecs
     * @param  array<string, mixed>  $caseSpecs
     */
    private function buildPayload(array $cpuSpecs, array $gpuSpecs, array $caseSpecs, int $psuWatt): array
    {
        $cpu = $this->makeProduct('CPU', $cpuSpecs);
        $mobo = $this->makeProduct('Motherboard', [
            'socket' => $cpuSpecs['socket'] ?? 'AM5',
            'form_factor' => 'ATX',
            'memory_type' => 'DDR5',
        ]);
        $ram = $this->makeProduct('RAM', ['type' => 'DDR5']);
        $ssd = $this->makeProduct('SSD', ['capacity' => '1TB']);
        $gpu = $this->makeProduct('GPU', $gpuSpecs);
        $case = $this->makeProduct('Case', $caseSpecs);
        $psu = $this->makeProduct('PSU', ['wattage_w' => $psuWatt]);

        return [
            'cpu_id' => (string) $cpu->_id,
            'motherboard_id' => (string) $mobo->_id,
            'ram_id' => (string) $ram->_id,
            'storage_id' => (string) $ssd->_id,
            'gpu_id' => (string) $gpu->_id,
            'case_id' => (string) $case->_id,
            'psu_id' => (string) $psu->_id,
        ];
    }

    /**
     * @param  array<string, mixed>  $specs
     */
    private function makeProduct(string $category, array $specs): Product
    {
        $product = Product::create([
            'category' => $category,
            'brand' => 'Test',
            'name' => 'Test '.$category.' '.uniqid(),
            'price' => 1_000_000,
            'discount_price' => 0,
            'stock' => 10,
            'specs' => $specs,
        ]);

        $this->productIds[] = (string) $product->_id;

        return $product;
    }
}
