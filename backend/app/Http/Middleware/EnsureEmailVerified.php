<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Blokir fitur selain verifikasi/profil dasar selama email belum diverifikasi.
 */
class EnsureEmailVerified
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = TokenAuth::userFromHeader($request);

        if (! $user || $user->email_verified_at) {
            return $next($request);
        }

        if ($this->isAllowed($request)) {
            return $next($request);
        }

        return response()->json([
            'status' => 'error',
            'message' => 'Verifikasi email dulu sebelum memakai fitur ini.',
            'email_verified' => false,
        ], 403);
    }

    private function isAllowed(Request $request): bool
    {
        if ($request->isMethod('GET') && $request->is('api/me')) {
            return true;
        }

        if ($request->isMethod('PUT') && $request->is('api/me/password')) {
            return true;
        }

        if (! $request->isMethod('POST')) {
            return false;
        }

        return $request->is('api/logout')
            || $request->is('api/resend-verification')
            || $request->is('api/verify-email');
    }
}
