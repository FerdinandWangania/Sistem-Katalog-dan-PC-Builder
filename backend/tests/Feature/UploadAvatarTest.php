<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class UploadAvatarTest extends TestCase
{
    /** @var array<int, string> */
    private array $userIds = [];

    private User $customer;

    private string $customerToken;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');

        $this->customer = User::create([
            'name' => 'Customer Avatar',
            'email' => 'avatar-'.uniqid().'@example.com',
            'password' => Hash::make('Secret123!'),
            'role' => 'customer',
            'password_set' => true,
            'must_change_password' => false,
            'email_verified_at' => now(),
        ]);
        $this->userIds[] = (string) $this->customer->_id;

        $this->customerToken = (string) $this->postJson('/api/login', [
            'email' => $this->customer->email,
            'password' => 'Secret123!',
        ])->json('data.token');
    }

    protected function tearDown(): void
    {
        User::whereIn('_id', $this->userIds)->delete();

        parent::tearDown();
    }

    public function test_avatar_requires_login(): void
    {
        $this->post('/api/uploads/avatar', [
            'file' => UploadedFile::fake()->image('avatar.jpg', 200, 200),
        ])->assertUnauthorized();
    }

    public function test_customer_can_upload_avatar(): void
    {
        $file = UploadedFile::fake()->image('avatar.jpg', 200, 200)->size(400);

        $response = $this->withHeader('Authorization', 'Bearer '.$this->customerToken)
            ->post('/api/uploads/avatar', ['file' => $file])
            ->assertCreated();

        $this->assertStringStartsWith('uploads/', (string) $response->json('data.path'));
        $this->assertStringStartsWith('/storage/uploads/', (string) $response->json('data.url'));
        Storage::disk('public')->assertExists((string) $response->json('data.path'));
    }

    public function test_avatar_rejects_wrong_mime_and_oversize(): void
    {
        $this->withHeader('Authorization', 'Bearer '.$this->customerToken)
            ->post('/api/uploads/avatar', [
                'file' => UploadedFile::fake()->create('avatar.pdf', 100, 'application/pdf'),
            ])->assertStatus(422)->assertJsonValidationErrors('file');

        $this->withHeader('Authorization', 'Bearer '.$this->customerToken)
            ->post('/api/uploads/avatar', [
                'file' => UploadedFile::fake()->image('besar.jpg')->size(3000),
            ])->assertStatus(422)->assertJsonValidationErrors('file');
    }

    public function test_customer_cannot_use_admin_upload_route(): void
    {
        $this->withHeader('Authorization', 'Bearer '.$this->customerToken)
            ->post('/api/uploads', [
                'file' => UploadedFile::fake()->image('produk.jpg', 200, 200),
            ])->assertForbidden();
    }
}
