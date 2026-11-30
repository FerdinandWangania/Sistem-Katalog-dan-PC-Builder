<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

/**
 * Upload gambar produk/banner (admin) dan avatar (semua user login).
 * File disimpan dengan nama acak di disk public.
 */
class UploadController extends Controller
{
    /**
     * Unggah gambar produk/banner (admin/superadmin).
     * POST /api/uploads  multipart: file
     */
    public function store(Request $request): JsonResponse
    {
        return $this->upload($request, 5120, '5 MB');
    }

    /**
     * Unggah foto profil (semua user login).
     * POST /api/uploads/avatar  multipart: file
     */
    public function avatar(Request $request): JsonResponse
    {
        return $this->upload($request, 2048, '2 MB');
    }

    private function upload(Request $request, int $maxKilobytes, string $maxLabel): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:'.$maxKilobytes],
        ], [
            'file.required' => 'File wajib dipilih.',
            'file.mimes' => 'Format harus JPG, PNG, atau WEBP.',
            'file.max' => 'Ukuran file maksimal '.$maxLabel.'.',
        ]);

        $path = $request->file('file')->store('uploads', 'public');

        return response()->json([
            'status' => 'success',
            'message' => 'File berhasil diunggah',
            'data' => [
                'url' => Storage::disk('public')->url($path),
                'path' => $path,
            ],
        ], 201);
    }
}
