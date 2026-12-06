<?php

return [
    /*
    | Simulasi POST /payments/{order}/pay. Tetap aktif sebagai fallback demo;
    | matikan lewat PAYMENT_SIMULATION_ENABLED=false saat gateway dipakai penuh.
    */
    'simulation_enabled' => (bool) env('PAYMENT_SIMULATION_ENABLED', true),

    /*
    | Sinkronisasi status langsung ke Core API Midtrans. Jaring pengaman saat
    | webhook belum bisa menjangkau server; bisa dimatikan setelah webhook stabil.
    */
    'status_sync_enabled' => (bool) env('PAYMENT_STATUS_SYNC_ENABLED', true),
];
