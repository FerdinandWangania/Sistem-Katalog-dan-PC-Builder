<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Blokir endpoint selain profil/password/logout saat user wajib ganti password.
 */
class EnsurePasswordChanged
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = TokenAuth::userFromHeader($request);

        if (! $user || ! $user->must_change_password) {
            return $next($request);
        }

        if ($this->isAllowed($request)) {
            return $next($request);
        }

        return response()->json([
            'status' => 'error',
            'message' => 'Kamu wajib mengganti password sebelum memakai fitur lain.',
            'must_change_password' => true,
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

        return $request->isMethod('POST') && $request->is('api/logout');
    }
}
