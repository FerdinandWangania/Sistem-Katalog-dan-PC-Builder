<?php

namespace Tests\Feature;

use App\Support\ProductSpecBackfill;
use Tests\TestCase;

class ProductSpecBackfillTest extends TestCase
{
    public function test_motherboard_form_factors_and_chipsets_are_mapped(): void
    {
        $microAtx = [
            'H81M-T M.2 V20',
            'DA-H110D4-GM2',
            'DA-H81-BM2',
            'GA-H110M-S2PH',
            'GA-H110M-M.2',
            'H81M-H M.2',
            'B450M Steel',
        ];

        foreach ($microAtx as $barcode) {
            $this->assertSame(
                ['form_factor' => 'Micro-ATX'],
                ProductSpecBackfill::valuesFor('motherboard', ['barcode' => $barcode], 'MOTHERBOARD'),
                $barcode,
            );
        }

        $this->assertSame(
            ['chipset' => 'H510'],
            ProductSpecBackfill::valuesFor('motherboard', ['barcode' => 'CH510M-K M.2 V21'], 'MOTHERBOARD COLORFUL CH510M-K'),
        );

        $this->assertSame(
            ['chipset' => 'A620'],
            ProductSpecBackfill::valuesFor('motherboard', ['barcode' => 'A620AM-H2'], 'MOTHERBOARD ASROCK A620AM-H2'),
        );
    }

    public function test_case_form_factors_are_mapped_by_barcode_and_name(): void
    {
        $byBarcode = [
            'HVN-CA-HS420-07',
            'LANCOOL 215W WHITE',
            'WIR4504S',
            'WIR4506S',
            'WIR4508S',
            'WIR4510S',
            'WIR4512S',
            'WR5004S',
            'WR5006S',
            'WR5008S',
        ];

        foreach ($byBarcode as $barcode) {
            $this->assertSame(
                ['form_factor' => 'ATX'],
                ProductSpecBackfill::valuesFor('case', ['barcode' => $barcode], 'CASING'),
                $barcode,
            );
        }

        $this->assertSame(
            ['form_factor' => 'ATX'],
            ProductSpecBackfill::valuesFor(
                'case',
                [],
                'Case Aksesoris JUNGLE LEOPARD 9.16 inch LCD Display BLACK',
            ),
        );
    }

    public function test_gpu_bracket_and_psu_wattage_are_mapped(): void
    {
        $this->assertSame(
            ['tdp' => 0],
            ProductSpecBackfill::valuesFor(
                'gpu',
                ['barcode' => 'MCA-U000R-GSBTG-00'],
                'Cooler Master ARGB GPU Support Bracket',
            ),
        );

        $this->assertSame(
            ['wattage_w' => 250],
            ProductSpecBackfill::valuesFor(
                'psu',
                ['barcode' => 'VOLTRON 250 BRONZE S BLACK'],
                'POWER SUPPLY ARMAGGEDDON VOLTRON 250 BRONZE S 80 PLUS BLACK',
            ),
        );
    }

    public function test_existing_values_are_not_overwritten(): void
    {
        $this->assertSame([], ProductSpecBackfill::valuesFor(
            'motherboard',
            ['barcode' => 'GA-H110M-S2PH', 'form_factor' => 'ATX', 'chipset' => 'H110'],
            'MOTHERBOARD GIGABYTE H110M S2PH',
        ));

        // Field yang sudah benar tidak dikembalikan lagi, walau kandidat punya nilainya.
        $this->assertSame([], ProductSpecBackfill::valuesFor(
            'case',
            ['barcode' => 'WIR4504S', 'form_factor' => 'ATX'],
            'RAK SERVER 4U',
        ));
    }

    public function test_unmapped_products_get_no_candidate(): void
    {
        $this->assertSame([], ProductSpecBackfill::valuesFor(
            'case',
            ['barcode' => 'TIDAK-DIKENAL'],
            'CASING TIDAK DIKENAL',
        ));
    }
}
