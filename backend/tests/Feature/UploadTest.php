<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class UploadTest extends TestCase
{
    private User $admin;

    private string $adminToken;

    /** @var list<string> */
    private array $userIds = [];

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');

        $this->admin = User::create([
            'name' => 'Admin Upload',
            'email' => 'admin-upload-'.uniqid().'@example.com',
            'password' => Hash::make('Secret123!'),
            'role' => 'admin',
            'email_verified_at' => now(),
        ]);

        $this->userIds[] = (string) $this->admin->_id;

        $this->adminToken = $this->postJson('/api/login', [
            'email' => $this->admin->email,
            'password' => 'Secret123!',
        ])->json('data.token');
    }

    protected function tearDown(): void
    {
        User::whereIn('_id', $this->userIds)->delete();

        parent::tearDown();
    }

    public function test_upload_requires_admin_token(): void
    {
        $this->postJson('/api/uploads', [])->assertStatus(401);
    }

    public function test_upload_rejects_non_image_file(): void
    {
        $file = UploadedFile::fake()->create('dokumen.pdf', 100, 'application/pdf');

        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->post('/api/uploads', ['file' => $file])
            ->assertStatus(422)
            ->assertJsonPath('errors.file.0', 'Format harus JPG, PNG, atau WEBP.');
    }

    public function test_upload_rejects_file_over_five_megabytes(): void
    {
        $file = UploadedFile::fake()->image('besar.jpg')->size(6000);

        $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->post('/api/uploads', ['file' => $file])
            ->assertStatus(422)
            ->assertJsonPath('errors.file.0', 'Ukuran file maksimal 5 MB.');
    }

    public function test_upload_stores_image_and_returns_public_url(): void
    {
        $file = UploadedFile::fake()->image('produk.jpg', 800, 600)->size(400);

        $response = $this->withHeader('Authorization', 'Bearer '.$this->adminToken)
            ->post('/api/uploads', ['file' => $file])
            ->assertStatus(201);

        $path = $response->json('data.path');
        $url = $response->json('data.url');

        $this->assertStringStartsWith('uploads/', $path);
        $this->assertStringStartsWith('/storage/uploads/', $url);
        Storage::disk('public')->assertExists($path);
    }
}
