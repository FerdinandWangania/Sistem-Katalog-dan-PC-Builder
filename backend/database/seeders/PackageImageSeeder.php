<?php

namespace Database\Seeders;

use App\Models\PrebuiltPackage;
use Illuminate\Database\Seeder;

/**
 * Memasang foto PC rakitan pada paket prebuilt.
 *
 * Idempotent: hanya memperbarui kolom `image`; paket yang fotonya sudah sama
 * tidak disentuh dan koleksi tidak di-truncate. Aset WebP 16:9 ada di
 * frontend/public/packages dan backend/public/packages. Sumber foto: produk
 * casing PC di katalog (SKU 30591, 20471, 27680, 24083, 17381) dengan latar putih.
 */
class PackageImageSeeder extends Seeder
{
    /**
     * Pemetaan nama paket ke file foto (em dash dinormalisasi saat pencocokan).
     *
     * @var array<string, string>
     */
    private const NAME_IMAGES = [
        'Gaming Starter RTX 5060' => '/packages/gaming-starter.webp',
        'Gaming Beast — Intel Platform' => '/packages/gaming-beast.webp',
        'Workstation Pro RTX 5070' => '/packages/workstation-pro.webp',
        'Content Creator — AMD Platform' => '/packages/creator-amd.webp',
        'Office Harian — Hemat & Senyap' => '/packages/office-harian.webp',
    ];

    /**
     * Cadangan berdasarkan tag untuk paket dengan nama lain.
     *
     * @var array<string, string>
     */
    private const TAG_IMAGES = [
        'gaming' => '/packages/gaming-starter.webp',
        'workstation' => '/packages/workstation-pro.webp',
        'office' => '/packages/office-harian.webp',
    ];

    public function run(): void
    {
        $updated = 0;
        $unchanged = 0;
        $unmatched = 0;

        foreach (PrebuiltPackage::all() as $package) {
            $image = $this->imageFor($package);

            if ($image === null) {
                $unmatched++;

                continue;
            }

            if ($package->image === $image) {
                $unchanged++;

                continue;
            }

            $package->image = $image;
            $package->save();
            $updated++;
        }

        if ($this->command) {
            $this->command->info("Foto paket rakitan: {$updated} diperbarui, {$unchanged} sudah sesuai, {$unmatched} tanpa pemetaan.");
        }
    }

    private function imageFor(PrebuiltPackage $package): ?string
    {
        $name = $this->normalize((string) $package->name);

        foreach (self::NAME_IMAGES as $knownName => $image) {
            if ($name === $this->normalize($knownName)) {
                return $image;
            }
        }

        return self::TAG_IMAGES[(string) $package->tag] ?? null;
    }

    private function normalize(string $value): string
    {
        return mb_strtolower(trim(str_replace(['—', '–'], '-', $value)));
    }
}
