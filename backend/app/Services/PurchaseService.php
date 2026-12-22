<?php

namespace App\Services;

use App\Models\Product;
use App\Models\Purchase;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use InvalidArgumentException;
use Throwable;

/**
 * Pencatatan pembelian: menambah stok produk dan memperbarui HPP dengan
 * rata-rata bergerak (moving average) dari harga beli aktual.
 */
class PurchaseService
{
    /**
     * @param  Collection<string, Product>  $products  dikunci dengan string product id
     * @param  list<array{product_id: string, qty: int|string, unit_cost: float|int|string}>  $items
     */
    public function record(
        string $supplier,
        ?string $invoiceNumber,
        Carbon $purchaseDate,
        array $items,
        Collection $products,
        ?string $notes = null,
        ?User $user = null,
        float $taxRate = 0.0,
        bool $taxIncluded = false,
    ): Purchase {
        $lines = [];
        $totalAmount = 0.0;
        $totalQty = 0;
        $applied = [];
        $purchase = null;

        try {
            foreach ($items as $item) {
                $productId = (string) $item['product_id'];
                /** @var Product|null $product */
                $product = $products->get($productId);

                if (! $product) {
                    throw new InvalidArgumentException("Produk tidak ditemukan: {$productId}");
                }

                $qty = (int) $item['qty'];
                $unitCost = round((float) $item['unit_cost'], 2);
                $stockBefore = (int) ($product->stock ?? 0);
                $hppBefore = $product->hpp !== null ? (float) $product->hpp : null;
                $newStock = $stockBefore + $qty;
                $oldValue = $stockBefore > 0 ? $stockBefore * ($hppBefore ?? $unitCost) : 0.0;
                $newHpp = round(($oldValue + ($qty * $unitCost)) / $newStock, 2);
                $subtotal = round($qty * $unitCost, 2);

                $product->stock = $newStock;
                $product->hpp = $newHpp;
                $product->save();
                $applied[] = ['product' => $product, 'stock' => $stockBefore, 'hpp' => $hppBefore];

                $lines[] = [
                    'product_id' => (string) $product->_id,
                    'sku' => $product->sku,
                    'name' => $product->name,
                    'qty' => $qty,
                    'unit_cost' => $unitCost,
                    'subtotal' => $subtotal,
                    'stock_before' => $stockBefore,
                    'stock_after' => $newStock,
                    'hpp_before' => $hppBefore,
                    'hpp_after' => $newHpp,
                ];

                $totalAmount += $subtotal;
                $totalQty += $qty;
            }

            $totalAmount = round($totalAmount, 2);
            $taxRate = max(0.0, round($taxRate, 2));
            $dppAmount = $totalAmount;
            $taxAmount = 0.0;

            if ($taxRate > 0) {
                if ($taxIncluded) {
                    $taxAmount = round($totalAmount * $taxRate / (100 + $taxRate), 2);
                    $dppAmount = round($totalAmount - $taxAmount, 2);
                } else {
                    $taxAmount = round($totalAmount * $taxRate / 100, 2);
                }
            }

            $grandTotal = $taxIncluded ? $totalAmount : round($totalAmount + $taxAmount, 2);

            $purchase = Purchase::create([
                'purchase_date' => $purchaseDate,
                'supplier' => $supplier,
                'invoice_number' => $invoiceNumber,
                'notes' => $notes,
                'items' => $lines,
                'total_amount' => $totalAmount,
                'total_qty' => $totalQty,
                'tax_rate' => $taxRate,
                'tax_included' => $taxIncluded,
                'tax_amount' => $taxAmount,
                'dpp_amount' => $dppAmount,
                'grand_total' => $grandTotal,
                'created_by' => $user ? (string) $user->_id : null,
                'created_by_name' => $user?->name,
            ]);
        } catch (Throwable $exception) {
            foreach (array_reverse($applied) as $row) {
                /** @var Product $product */
                $product = $row['product'];
                $product->stock = $row['stock'];
                $product->hpp = $row['hpp'];
                $product->save();
            }

            if ($purchase !== null) {
                $purchase->delete();
            }

            throw $exception;
        }

        return $purchase;
    }
}
