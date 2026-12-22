<?php

namespace Tests\Feature;

use App\Models\Promotion;
use Database\Seeders\PromoBannerSeeder;
use Tests\TestCase;

class PromoBannerSeederTest extends TestCase
{
    /** @var list<string> */
    private array $promotionIds = [];

    protected function tearDown(): void
    {
        Promotion::whereIn('_id', $this->promotionIds)->delete();

        parent::tearDown();
    }

    public function test_assigns_banner_by_promotion_title_and_is_idempotent(): void
    {
        $asus = $this->makePromotion('Promo Harbolnas ASUS', 'https://placehold.co/lama.png');
        $samsung = $this->makePromotion('Flash Sale Samsung SSD', '/banners/lama.svg');
        $other = $this->makePromotion('Promo Lain Yang Tidak Didaftarkan', '/banners/lain.svg');

        $this->artisan('db:seed', ['--class' => PromoBannerSeeder::class])->assertSuccessful();
        $this->artisan('db:seed', ['--class' => PromoBannerSeeder::class])->assertSuccessful();

        $this->assertSame('/banners/promo-harbolnas-asus.svg', $asus->fresh()->banner_image);
        $this->assertSame('/banners/promo-flash-sale-samsung-ssd.svg', $samsung->fresh()->banner_image);
        $this->assertSame('/banners/lain.svg', $other->fresh()->banner_image);

        foreach (PromoBannerSeeder::BANNERS as $banner) {
            $this->assertFileExists(public_path(ltrim($banner, '/')));
        }
    }

    private function makePromotion(string $title, string $banner): Promotion
    {
        $promotion = Promotion::create([
            'title' => $title,
            'banner_image' => $banner,
            'click_target_type' => 'brand',
            'click_target_value' => 'ASUS',
            'brands' => ['ASUS'],
            'product_ids' => [],
            'excluded_product_ids' => [],
            'override_manual_discount' => true,
            'discount_percentage' => 10.0,
            'start_date' => now()->subDay(),
            'end_date' => now()->addDay(),
            'is_active' => true,
        ]);

        $this->promotionIds[] = (string) $promotion->_id;

        return $promotion;
    }
}
