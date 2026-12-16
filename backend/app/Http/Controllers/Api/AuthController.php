<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\ResetPasswordMail;
use App\Mail\VerifyEmailMail;
use App\Models\User;
use App\Rules\IndonesianPhoneNumber;
use App\Rules\StrongPassword;
use App\Services\CartMergeService;
use App\Services\JwtService;
use Google\Client;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Mail\Mailable;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

/**
 * AuthController — register / login / logout / profil (token Bearer JWT).
 */
class AuthController extends Controller
{
    private const OTP_TTL_MINUTES = 10;

    private const OTP_MAX_ATTEMPTS = 5;

    private const OTP_RESEND_COOLDOWN_SECONDS = 60;

    public function __construct(
        private readonly JwtService $jwtService,
        private readonly CartMergeService $cartMerge,
    ) {}

    /**
     * Daftar akun customer baru.
     * POST /api/register  Body: { name, email, username?, password, phone? }
     */
    public function register(Request $request): JsonResponse
    {
        $request->merge(['username' => $this->normalizeUsername($request->input('username'))]);

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255',
            'username' => ['nullable', 'string', 'min:3', 'max:30', 'regex:/^[a-z0-9._]+$/', 'unique:mongodb.users,username'],
            'password' => ['required', 'string', new StrongPassword],
            'phone' => ['nullable', 'string', new IndonesianPhoneNumber],
            'session_id' => 'nullable|string|max:100',
        ]);

        if (User::where('email', $validated['email'])->exists()) {
            return response()->json([
                'status' => 'error',
                'message' => 'Email sudah terdaftar',
            ], 422);
        }

        $attributes = [
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'phone' => $validated['phone'] ?? null,
            'role' => 'customer',
            'password_set' => true,
            'must_change_password' => false,
        ];

        // Jangan tulis key username saat kosong: partial unique index hanya
        // mengindeks nilai string, dan dokumen tanpa field tidak ikut diindeks.
        if (filled($validated['username'] ?? null)) {
            $attributes['username'] = $validated['username'];
        }

        $user = User::create($attributes);

        // Pindahkan keranjang guest agar item pilihan tidak hilang setelah daftar.
        $this->cartMerge->merge((string) $user->_id, (string) ($validated['session_id'] ?? ''));

        $emailSent = $this->sendOtp($user);
        $plainToken = $this->issueToken($user);

        return response()->json([
            'status' => 'success',
            'message' => $emailSent
                ? 'Registrasi berhasil. Cek email untuk kode verifikasi.'
                : 'Registrasi berhasil, tetapi email verifikasi gagal dikirim. Gunakan kirim ulang kode di halaman verifikasi.',
            'data' => [
                'user' => $user->fresh(),
                'token' => $plainToken,
                'email_sent' => $emailSent,
            ],
        ], 201);
    }

    /**
     * Login customer / admin dengan email atau username.
     * POST /api/login  Body: { identifier?, email?, password }
     */
    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'identifier' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255', 'required_without:identifier'],
            'password' => ['required', 'string'],
            'session_id' => ['nullable', 'string', 'max:100'],
        ]);

        $identifier = trim((string) ($validated['identifier'] ?? $validated['email'] ?? ''));
        $field = str_contains($identifier, '@') ? 'email' : 'username';
        $lookup = $field === 'username' ? strtolower($identifier) : $identifier;

        $user = User::where($field, $lookup)->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Email/username atau password salah',
            ], 401);
        }

        // Keranjang guest ikut pindah ke akun saat login.
        $this->cartMerge->merge((string) $user->_id, (string) ($validated['session_id'] ?? ''));

        return response()->json([
            'status' => 'success',
            'message' => 'Login berhasil',
            'data' => [
                'user' => $user->fresh(),
                'token' => $this->issueToken($user),
            ],
        ]);
    }

    /**
     * Login admin terpisah.
     * POST /api/admin/login  Body: { email, password }
     */
    public function adminLogin(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $validated['email'])->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Email atau password salah',
            ], 401);
        }

        if (! in_array($user->role, ['admin', 'superadmin', 'keuangan'], true)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Akun ini bukan admin, superadmin, atau keuangan',
            ], 403);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Login admin berhasil',
            'data' => [
                'user' => $user->fresh(),
                'token' => $this->issueToken($user),
            ],
        ]);
    }

    /**
     * Login / daftar via Google (ID token dari Google Identity Services).
     * POST /api/login/google  Body: { id_token }
     */
    public function loginWithGoogle(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id_token' => 'required|string',
            'session_id' => 'nullable|string|max:100',
        ]);

        $clientId = config('services.google.client_id');
        if (! $clientId) {
            return response()->json([
                'status' => 'error',
                'message' => 'GOOGLE_CLIENT_ID belum dikonfigurasi di server',
            ], 500);
        }

        try {
            $client = new Client(['client_id' => $clientId]);
            $payload = $client->verifyIdToken($validated['id_token']);
        } catch (\Exception $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Token Google tidak valid',
            ], 401);
        }

        if (! $payload || empty($payload['email']) || ($payload['email_verified'] ?? false) !== true) {
            return response()->json([
                'status' => 'error',
                'message' => 'Token Google tidak valid atau email belum diverifikasi Google',
            ], 401);
        }

        $user = User::where('google_id', $payload['sub'])->first()
            ?? User::where('email', $payload['email'])->first();

        if ($user) {
            $user->update([
                'google_id' => $payload['sub'],
                'avatar' => $payload['picture'] ?? $user->avatar,
                'email_verified_at' => $user->email_verified_at ?? now(),
                'password_set' => $user->password_set ?? true,
            ]);
        } else {
            $user = User::create([
                'name' => $payload['name'] ?? $payload['email'],
                'email' => $payload['email'],
                'password' => Hash::make(Str::random(40)),
                'role' => 'customer',
                'password_set' => false,
                'must_change_password' => false,
                'google_id' => $payload['sub'],
                'avatar' => $payload['picture'] ?? null,
                'email_verified_at' => now(),
            ]);
        }

        $this->cartMerge->merge((string) $user->_id, (string) ($validated['session_id'] ?? ''));

        return response()->json([
            'status' => 'success',
            'message' => 'Login Google berhasil',
            'data' => [
                'user' => $user->fresh(),
                'token' => $this->issueToken($user),
            ],
        ]);
    }

    /**
     * Logout — cabut token aktif.
     * POST /api/logout (auth)
     */
    public function logout(Request $request): JsonResponse
    {
        $request->user()->update([
            'token_expires_at' => null,
        ]);
        $request->user()->unset('api_token');

        return response()->json([
            'status' => 'success',
            'message' => 'Logout berhasil',
        ]);
    }

    /**
     * Profil user dari token aktif.
     * GET /api/me (auth)
     */
    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => $request->user(),
        ]);
    }

    /**
     * Ubah profil pembeli/admin.
     * PATCH /api/me (auth)
     */
    public function updateProfile(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'phone' => ['sometimes', 'nullable', 'string', new IndonesianPhoneNumber],
            'avatar' => ['sometimes', 'nullable', 'string', 'max:2048'],
        ]);

        $user = $request->user();
        $user->fill($validated);
        $user->save();

        return response()->json([
            'status' => 'success',
            'message' => 'Profil berhasil diperbarui',
            'data' => $user->fresh(),
        ]);
    }

    /**
     * Ganti / buat password.
     * PUT /api/me/password (auth)
     */
    public function changePassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'old_password' => ['nullable', 'string'],
            'password' => ['required', 'string', new StrongPassword],
        ]);

        $user = $request->user();

        if (($user->password_set ?? true) && ! Hash::check((string) ($validated['old_password'] ?? ''), $user->password)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Password lama salah',
                'errors' => ['old_password' => ['Password lama salah']],
            ], 422);
        }

        $user->update([
            'password' => Hash::make($validated['password']),
            'password_set' => true,
            'must_change_password' => false,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Password berhasil diperbarui',
            'data' => $user->fresh(),
        ]);
    }

    /**
     * Kirim email; gagal SMTP tidak menggagalkan request, tapi dilaporkan ke pemanggil.
     */
    private function sendMail(string $to, Mailable $mail): bool
    {
        try {
            Mail::to($to)->send($mail);

            return true;
        } catch (\Exception $e) {
            Log::error('Kirim email gagal ke '.$to.': '.$e->getMessage());

            return false;
        }
    }

    /**
     * Terbitkan JWT baru (rotate: token lama otomatis hangus).
     */
    private function issueToken(User $user): string
    {
        $issued = $this->jwtService->issue($user);
        $user->update([
            'api_token' => hash('sha256', $issued['token']),
            'token_expires_at' => now()->setTimestamp($issued['claims']['exp']),
        ]);

        return $issued['token'];
    }

    /**
     * Minta token reset password.
     * POST /api/forgot-password  Body: { email }
     * Selalu 200 agar tidak bocor daftar email terdaftar.
     */
    public function forgotPassword(Request $request): JsonResponse
    {
        $validated = $request->validate(['email' => 'required|email']);

        $user = User::where('email', $validated['email'])->first();

        if ($user) {
            $plain = Str::random(40);
            $user->update([
                'reset_token' => hash('sha256', $plain),
                'reset_expires_at' => now()->addHour(),
            ]);
            $this->sendMail($user->email, new ResetPasswordMail($plain, $user->name, $user->email));
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Jika email terdaftar, tautan reset telah dikirim',
        ]);
    }

    /**
     * Reset password pakai token.
     * POST /api/reset-password  Body: { email, token, password }
     */
    public function resetPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => 'required|email',
            'token' => 'required|string',
            'password' => ['required', 'string', new StrongPassword],
        ]);

        $user = User::where('email', $validated['email'])->first();

        if (! $user || ! $user->reset_token
            || ! hash_equals($user->reset_token, hash('sha256', $validated['token']))
            || ! $user->reset_expires_at || $user->reset_expires_at->isPast()) {
            return response()->json([
                'status' => 'error',
                'message' => 'Token reset tidak valid atau kedaluwarsa',
            ], 422);
        }

        $user->update([
            'password' => Hash::make($validated['password']),
            'password_set' => true,
            'must_change_password' => false,
            'reset_token' => null,
            'reset_expires_at' => null,
            'token_expires_at' => null,
        ]);
        // Jangan tulis api_token: null — sparse unique index tetap mengindeks
        // null sehingga akun kedua yang logout/reset kena E11000.
        $user->unset('api_token');

        return response()->json([
            'status' => 'success',
            'message' => 'Password berhasil direset, silakan login ulang',
        ]);
    }

    /**
     * Verifikasi email pakai OTP 6 digit (atau token lama).
     * POST /api/verify-email  Body: { email, otp? | token? }
     */
    public function verifyEmail(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'otp' => ['nullable', 'string', 'size:6', 'required_without:token'],
            'token' => ['nullable', 'string', 'required_without:otp'],
        ]);

        $user = User::where('email', $validated['email'])->first();

        if (! $user) {
            return response()->json([
                'status' => 'error',
                'message' => 'Kode verifikasi tidak valid',
            ], 422);
        }

        if (! empty($validated['otp'])) {
            return $this->verifyOtp($user, $validated['otp']);
        }

        if (! $user->verify_token
            || ! hash_equals($user->verify_token, hash('sha256', $validated['token']))) {
            return response()->json([
                'status' => 'error',
                'message' => 'Token verifikasi tidak valid',
            ], 422);
        }

        $user->update([
            'email_verified_at' => now(),
            'verify_token' => null,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Email berhasil diverifikasi',
        ]);
    }

    /**
     * Kirim ulang OTP verifikasi (wajib login).
     * POST /api/resend-verification (auth)
     */
    public function resendVerification(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->email_verified_at) {
            return response()->json([
                'status' => 'success',
                'message' => 'Email sudah terverifikasi',
            ]);
        }

        if ($user->otp_last_sent_at) {
            $elapsed = (int) $user->otp_last_sent_at->diffInSeconds(now());
            $retryAfter = self::OTP_RESEND_COOLDOWN_SECONDS - $elapsed;

            if ($retryAfter > 0) {
                return response()->json([
                    'status' => 'error',
                    'message' => "Tunggu {$retryAfter} detik sebelum mengirim ulang kode.",
                    'retry_after' => $retryAfter,
                ], 429);
            }
        }

        $emailSent = $this->sendOtp($user);

        return response()->json([
            'status' => 'success',
            'message' => $emailSent
                ? 'Kode verifikasi dikirim ulang'
                : 'Kode verifikasi baru dibuat, tetapi email gagal dikirim. Coba kirim ulang kode.',
            'data' => [
                'email_sent' => $emailSent,
            ],
        ]);
    }

    /**
     * Buat OTP baru, simpan hash, lalu kirim email.
     * Mengembalikan true bila email berhasil dikirim.
     */
    private function sendOtp(User $user): bool
    {
        $otp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        $user->update([
            'otp_hash' => Hash::make($otp),
            'otp_expires_at' => now()->addMinutes(self::OTP_TTL_MINUTES),
            'otp_attempts' => 0,
            'otp_last_sent_at' => now(),
            'verify_token' => null,
        ]);

        $sent = $this->sendMail($user->email, new VerifyEmailMail($otp, $user->name));

        // Kirim gagal bukan alasan menahan user 60 detik: kosongkan cooldown
        // supaya tombol kirim ulang langsung bisa dipakai.
        if (! $sent) {
            $user->update(['otp_last_sent_at' => null]);
        }

        return $sent;
    }

    private function verifyOtp(User $user, string $otp): JsonResponse
    {
        if ($user->otp_attempts >= self::OTP_MAX_ATTEMPTS) {
            return response()->json([
                'status' => 'error',
                'message' => 'Terlalu banyak percobaan. Kirim ulang kode verifikasi.',
                'retry_after' => self::OTP_RESEND_COOLDOWN_SECONDS,
            ], 429);
        }

        if (! $user->otp_hash || ! $user->otp_expires_at || $user->otp_expires_at->isPast()) {
            return response()->json([
                'status' => 'error',
                'message' => 'Kode verifikasi tidak valid atau sudah kedaluwarsa',
            ], 422);
        }

        if (! Hash::check($otp, $user->otp_hash)) {
            $attempts = (int) $user->otp_attempts + 1;
            $user->update(['otp_attempts' => $attempts]);

            if ($attempts >= self::OTP_MAX_ATTEMPTS) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Terlalu banyak percobaan. Kirim ulang kode verifikasi.',
                    'retry_after' => self::OTP_RESEND_COOLDOWN_SECONDS,
                ], 429);
            }

            return response()->json([
                'status' => 'error',
                'message' => 'Kode verifikasi salah. Sisa percobaan: '.(self::OTP_MAX_ATTEMPTS - $attempts).'.',
                'errors' => ['otp' => ['Kode verifikasi salah']],
            ], 422);
        }

        $user->update([
            'email_verified_at' => now(),
            'otp_hash' => null,
            'otp_expires_at' => null,
            'otp_attempts' => 0,
            'verify_token' => null,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Email berhasil diverifikasi',
        ]);
    }

    private function normalizeUsername(mixed $username): ?string
    {
        if (! is_string($username) || trim($username) === '') {
            return null;
        }

        return strtolower(trim($username));
    }
}
