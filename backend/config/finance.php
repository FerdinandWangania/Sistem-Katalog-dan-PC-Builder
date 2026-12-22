<?php

return [
    /*
    |--------------------------------------------------------------------------
    | PPN
    |--------------------------------------------------------------------------
    | PPN inklusif di harga jual. DPP = total / (1 + ppn_rate/100).
    */
    'ppn_rate' => (float) env('PPN_RATE', 11),

    /*
    |--------------------------------------------------------------------------
    | PPh estimasi
    |--------------------------------------------------------------------------
    | Tarif estimasi PPh atas laba sebelum pajak (0 = belum dihitung).
    */
    'pph_rate' => (float) env('PPH_RATE', 0),

    /*
    |--------------------------------------------------------------------------
    | Estimasi biaya gateway pembayaran (dipakai laporan rekonsiliasi)
    |--------------------------------------------------------------------------
    | Biaya aktual memakai payment.gateway_fee bila tersedia. Jika belum ada,
    | laporan memakai estimasi: biaya tetap VA dan persentase QRIS/kartu kredit.
    */
    'gateway_fee_bank_transfer' => (float) env('GATEWAY_FEE_BANK_TRANSFER', 4_000),
    'gateway_fee_qris_percent' => (float) env('GATEWAY_FEE_QRIS_PERCENT', 0.7),
    'gateway_fee_credit_card_percent' => (float) env('GATEWAY_FEE_CREDIT_CARD_PERCENT', 2.9),
];
