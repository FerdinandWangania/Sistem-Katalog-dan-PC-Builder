<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

/**
 * Upload gambar produk (bakal dipakai banner/avatar juga).
 * POST /api/uploads  multipart: file
 */
class UploadController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ], [
            'file.required' => 'File wajib dipilih.',
            'file.mimes' => 'Format harus JPG, PNG, atau WEBP.',
            'file.max' => 'Ukuran file maksimal 5 MB.',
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
