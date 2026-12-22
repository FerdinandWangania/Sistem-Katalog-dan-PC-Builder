<?php

namespace App\Providers;

use App\Mail\Transport\GmailApiTransport;
use App\Services\PromotionService;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->singleton(PromotionService::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Mail::extend('gmail_api', function (array $config): GmailApiTransport {
            return new GmailApiTransport(
                clientId: (string) ($config['client_id'] ?? ''),
                clientSecret: (string) ($config['client_secret'] ?? ''),
                refreshToken: (string) ($config['refresh_token'] ?? ''),
            );
        });
    }
}
