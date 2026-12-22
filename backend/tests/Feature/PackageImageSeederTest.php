<?php

namespace Tests\Feature;

use App\Models\PrebuiltPackage;
use Database\Seeders\PackageImageSeeder;
use Tests\TestCase;

class PackageImageSeederTest extends TestCase
{
    /** @var list<string> */
    private array $packageIds = [];

    protected function tearDown(): void
    {
        PrebuiltPackage::whereIn('_id', $this->packageIds)->delete();

        parent::tearDown();
    }

    public function test_assigns_built_pc_photos_by_name_or_tag_and_is_idempotent(): void
    {
        $gamingStarter = $this->makePackage('Gaming Starter RTX 5060', 'gaming', 'https://placehold.co/lama.png');
        $customGaming = $this->makePackage('Paket Custom Gaming', 'gaming', null);
        $office = $this->makePackage('Office Harian – Hemat & Senyap', 'office', null);

        $this->artisan('db:seed', ['--class' => PackageImageSeeder::class])->assertSuccessful();

        $this->assertSame('/packages/gaming-starter.webp', $gamingStarter->fresh()->image);
        $this->assertSame('/packages/gaming-starter.webp', $customGaming->fresh()->image);
        $this->assertSame('/packages/office-harian.webp', $office->fresh()->image);

        $this->artisan('db:seed', ['--class' => PackageImageSeeder::class])
            ->expectsOutputToContain('0 diperbarui')
            ->assertSuccessful();

        $this->assertSame('/packages/gaming-starter.webp', $gamingStarter->fresh()->image);
        $this->assertSame('/packages/office-harian.webp', $office->fresh()->image);

        $images = [
            'gaming-starter.webp',
            'gaming-beast.webp',
            'workstation-pro.webp',
            'creator-amd.webp',
            'office-harian.webp',
        ];

        foreach ($images as $file) {
            $this->assertFileExists(public_path('packages/'.$file));
            $this->assertFileExists(base_path('../frontend/public/packages/'.$file));
        }
    }

    private function makePackage(string $name, string $tag, ?string $image): PrebuiltPackage
    {
        $package = PrebuiltPackage::create([
            'name' => $name,
            'tag' => $tag,
            'total_price' => 5_000_000,
            'image' => $image,
            'is_active' => true,
        ]);
        $this->packageIds[] = (string) $package->_id;

        return $package;
    }
}
