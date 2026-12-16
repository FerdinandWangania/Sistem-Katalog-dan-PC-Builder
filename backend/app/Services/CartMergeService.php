<?php

namespace App\Services;

use App\Models\Cart;
use App\Models\CartItem;

/**
 * Pindahkan isi keranjang guest (session_id) ke keranjang user saat login,
 * register, atau checkout. Item yang sama (produk + source + build) digabung
 * qty-nya; item lain dipindahkan tanpa mengubah id dokumennya sehingga
 * pilihan item di halaman checkout tetap valid.
 */
class CartMergeService
{
    public function merge(string $userId, string $sessionId): void
    {
        $sessionId = trim($sessionId);

        if ($userId === '' || $sessionId === '') {
            return;
        }

        $guestCart = Cart::where('session_id', $sessionId)->first();

        if (! $guestCart) {
            return;
        }

        $userCart = Cart::firstOrCreate(['user_id' => $userId], ['total_price' => 0]);

        if ((string) $guestCart->_id === (string) $userCart->_id) {
            return;
        }

        $guestItems = CartItem::where('cart_id', $guestCart->_id)->get();

        foreach ($guestItems as $item) {
            $existing = CartItem::where('cart_id', $userCart->_id)
                ->where('product_id', $item->product_id)
                ->where('source_type', $item->source_type)
                ->where('build_id', $item->build_id)
                ->first();

            if ($existing && $item->source_type === 'catalog') {
                $existing->qty += $item->qty;
                $existing->save();
                $item->delete();
            } else {
                $item->cart_id = $userCart->_id;
                $item->save();
            }
        }

        $userCart->recalculateTotal();
        $guestCart->delete();
    }
}
