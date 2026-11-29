<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Middleware\TokenAuth;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\PackageItem;
use App\Models\PrebuiltPackage;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use MongoDB\BSON\ObjectId;

class PrebuiltPackageController extends Controller
{
    /**
     * List semua paket PC rakitan preset beserta komponennya.
     * GET /api/packages
     */
    public function index(Request $request): JsonResponse
    {
        $query = PrebuiltPackage::with('items.product');

        // Daftar publik selalu hanya paket aktif. Admin dapat meminta semua
        // lewat ?include_inactive=1; token saja tidak cukup agar halaman toko
        // yang terbuka di sesi admin tetap menampilkan data publik.
        $includeInactive = $request->boolean('include_inactive') && $this->isAdminRequest($request);

        if (! $includeInactive) {
            $query->where('is_active', '!=', false);
        }

        $packages = $query->orderBy('created_at', 'desc')->get();

        return response()->json([
            'status' => 'success',
            'count' => $packages->count(),
            'data' => $packages,
        ]);
    }

    /**
     * Detail paket PC rakitan.
     * GET /api/packages/{id}
     */
    public function show(string $id): JsonResponse
    {
        $package = PrebuiltPackage::with('items.product')->find($id);

        if (! $package) {
            return response()->json([
                'status' => 'error',
                'message' => 'Paket PC tidak ditemukan',
            ], 404);
        }

        return response()->json([
            'status' => 'success',
            'data' => $package,
        ]);
    }

    /**
     * Masukkan seluruh isi paket ke keranjang.
     * POST /api/packages/{id}/add-to-cart
     * Body: { "user_id": "..." } atau { "session_id": "..." }
     */
    public function addToCart(Request $request, string $id): JsonResponse
    {
        $package = PrebuiltPackage::with('items.product')->find($id);

        if (! $package) {
            return response()->json([
                'status' => 'error',
                'message' => 'Paket PC tidak ditemukan',
            ], 404);
        }

        $items = $package->items->filter(fn ($item) => $item->product !== null);

        if ($items->isEmpty()) {
            return response()->json([
                'status' => 'error',
                'message' => 'Paket ini belum memiliki komponen',
            ], 422);
        }

        foreach ($items as $item) {
            $product = $item->product;
            $qty = max(1, (int) $item->qty);

            if ($product->stock < $qty) {
                return response()->json([
                    'status' => 'error',
                    'message' => "Stok {$product->name} tersisa {$product->stock}, diminta {$qty}.",
                ], 422);
            }
        }

        $userId = $request->input('user_id') ?? $request->query('user_id');
        $sessionId = $request->input('session_id') ?? $request->query('session_id') ?? 'guest-demo-session';

        $cart = $userId
            ? Cart::firstOrCreate(['user_id' => $userId], ['total_price' => 0])
            : Cart::firstOrCreate(['session_id' => $sessionId], ['total_price' => 0]);

        $buildId = (string) new ObjectId;
        $total = 0.0;
        $itemCount = 0;
        foreach ($items as $item) {
            $product = $item->product;
            $qty = max(1, (int) $item->qty);
            $subtotal = $product->effective_price * $qty;

            CartItem::create([
                'cart_id' => $cart->_id,
                'product_id' => $product->_id,
                'source_type' => 'package',
                'build_id' => $buildId,
                'qty' => $qty,
                'price_snapshot' => $product->effective_price,
            ]);

            $total += $subtotal;
            $itemCount += $qty;
        }

        $cart->recalculateTotal();

        return response()->json([
            'status' => 'success',
            'message' => "Paket {$package->name} masuk keranjang!",
            'data' => [
                'build_id' => $buildId,
                'cart_id' => $cart->_id,
                'total_build' => $total,
                'items_count' => $itemCount,
            ],
        ], 201);
    }

    /**
     * Buat paket baru (admin).
     * POST /api/packages  Body: { name, tag?, product_ids[] }
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'tag' => 'nullable|string|max:50',
            'image' => ['sometimes', 'nullable', 'string', 'max:2048'],
            'is_active' => ['sometimes', 'boolean'],
            'highlights' => ['sometimes', 'array', 'max:3'],
            'highlights.*' => ['string'],
            'quantities' => ['sometimes', 'array'],
            'quantities.*' => ['integer', 'min:1'],
            'product_ids' => 'required|array|min:1',
            'product_ids.*' => 'required|string',
        ]);

        $products = $this->resolveProducts($validated['product_ids']);
        if ($products === null) {
            return response()->json([
                'status' => 'error',
                'message' => 'Salah satu product_id tidak ditemukan',
            ], 422);
        }

        $package = PrebuiltPackage::create([
            'name' => $validated['name'],
            'tag' => $validated['tag'] ?? null,
            'image' => $validated['image'] ?? null,
            'is_active' => $validated['is_active'] ?? true,
            'highlights' => array_slice(array_values($validated['highlights'] ?? []), 0, 3),
            'total_price' => $this->packageTotal($products, $validated['quantities'] ?? []),
        ]);

        foreach ($products as $product) {
            PackageItem::create([
                'package_id' => $package->_id,
                'product_id' => $product->_id,
                'qty' => $this->quantityFor($validated['quantities'] ?? [], (string) $product->_id),
            ]);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Paket berhasil dibuat',
            'data' => $package->load('items.product'),
        ], 201);
    }

    /**
     * Ubah paket (admin).
     * PUT /api/packages/{id}  Body: { name?, tag?, product_ids[]? }
     */
    public function update(Request $request, string $id): JsonResponse
    {
        $package = PrebuiltPackage::find($id);
        if (! $package) {
            return response()->json(['status' => 'error', 'message' => 'Paket PC tidak ditemukan'], 404);
        }

        $validated = $request->validate([
            'name' => 'sometimes|string|max:255',
            'tag' => 'nullable|string|max:50',
            'image' => ['sometimes', 'nullable', 'string', 'max:2048'],
            'is_active' => ['sometimes', 'boolean'],
            'highlights' => ['sometimes', 'array', 'max:3'],
            'highlights.*' => ['string'],
            'quantities' => ['sometimes', 'array'],
            'quantities.*' => ['integer', 'min:1'],
            'product_ids' => 'sometimes|array|min:1',
            'product_ids.*' => 'required|string',
        ]);

        if (array_key_exists('name', $validated)) {
            $package->name = $validated['name'];
        }
        if (array_key_exists('tag', $validated)) {
            $package->tag = $validated['tag'];
        }
        if (array_key_exists('image', $validated)) {
            $package->image = $validated['image'];
        }
        if (array_key_exists('is_active', $validated)) {
            $package->is_active = (bool) $validated['is_active'];
        }
        if (array_key_exists('highlights', $validated)) {
            $package->highlights = array_slice(array_values($validated['highlights']), 0, 3);
        }
        if (array_key_exists('product_ids', $validated)) {
            $products = $this->resolveProducts($validated['product_ids']);
            if ($products === null) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Salah satu product_id tidak ditemukan',
                ], 422);
            }
            PackageItem::where('package_id', $package->_id)->delete();
            foreach ($products as $product) {
                PackageItem::create([
                    'package_id' => $package->_id,
                    'product_id' => $product->_id,
                    'qty' => $this->quantityFor($validated['quantities'] ?? [], (string) $product->_id),
                ]);
            }
            $package->total_price = $this->packageTotal($products, $validated['quantities'] ?? []);
        }
        $package->save();

        return response()->json([
            'status' => 'success',
            'message' => 'Paket berhasil diperbarui',
            'data' => $package->load('items.product'),
        ]);
    }

    /**
     * Hapus paket (admin).
     * DELETE /api/packages/{id}
     */
    public function destroy(string $id): JsonResponse
    {
        $package = PrebuiltPackage::find($id);
        if (! $package) {
            return response()->json(['status' => 'error', 'message' => 'Paket PC tidak ditemukan'], 404);
        }

        PackageItem::where('package_id', $package->_id)->delete();
        $package->delete();

        return response()->json(['status' => 'success', 'message' => 'Paket berhasil dihapus']);
    }

    private function quantityFor(array $quantities, string $productId): int
    {
        return max(1, (int) ($quantities[$productId] ?? 1));
    }

    /**
     * @param  Collection<int, Product>  $products
     */
    private function packageTotal($products, array $quantities): float
    {
        return (float) $products->sum(
            fn (Product $product): float => $product->effective_price * $this->quantityFor($quantities, (string) $product->_id),
        );
    }

    private function isAdminRequest(Request $request): bool
    {
        $user = TokenAuth::userFromHeader($request);

        return $user !== null && in_array($user->role, ['admin', 'superadmin', 'keuangan'], true);
    }

    /**
     * @return Collection|null
     */
    private function resolveProducts(array $ids)
    {
        $products = collect();
        foreach (array_unique($ids) as $pid) {
            $product = Product::find($pid);
            if (! $product) {
                return null;
            }
            $products->push($product);
        }

        return $products;
    }
}
