<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PhoneValidationTest extends TestCase
{
    /** @var array<int, string> */
    private array $userIds = [];

    protected function tearDown(): void
    {
        User::whereIn('_id', $this->userIds)->delete();

        parent::tearDown();
    }

    public function test_register_rejects_obviously_invalid_phone(): void
    {
        foreach (['1234', '08111111111', '08123456789', 'abcdefghij'] as $phone) {
            $this->postJson('/api/register', [
                'name' => 'Uji Telepon',
                'email' => 'phone-'.uniqid().'@example.com',
                'password' => 'Secret123!',
                'phone' => $phone,
            ])->assertStatus(422)->assertJsonValidationErrors('phone');
        }
    }

    public function test_register_accepts_realistic_phone(): void
    {
        foreach (['081377889900', '+62 813-7788-9900', '6281377889900'] as $index => $phone) {
            $email = 'phone-ok-'.$index.'-'.uniqid().'@example.com';

            $this->postJson('/api/register', [
                'name' => 'Uji Telepon Ok',
                'email' => $email,
                'password' => 'Secret123!',
                'phone' => $phone,
            ])->assertCreated();

            $this->userIds[] = (string) User::where('email', $email)->first()->_id;
        }
    }

    public function test_update_profile_rejects_invalid_phone(): void
    {
        $user = User::create([
            'name' => 'Uji Telepon Profil',
            'email' => 'phone-profile-'.uniqid().'@example.com',
            'password' => Hash::make('Secret123!'),
            'role' => 'customer',
            'password_set' => true,
            'must_change_password' => false,
            'email_verified_at' => now(),
        ]);
        $this->userIds[] = (string) $user->_id;

        $token = (string) $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'Secret123!',
        ])->json('data.token');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->patchJson('/api/me', ['phone' => '08123456789'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('phone');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->patchJson('/api/me', ['phone' => '081377889900'])
            ->assertOk()
            ->assertJsonPath('data.phone', '081377889900');
    }
}
