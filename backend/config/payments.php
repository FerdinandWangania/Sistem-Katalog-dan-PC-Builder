<?php

return [
    /*
    | Sinkronisasi status langsung ke Core API Midtrans. Jaring pengaman saat
    | webhook belum bisa menjangkau server; bisa dimatikan setelah webhook stabil.
    */
    'status_sync_enabled' => (bool) env('PAYMENT_STATUS_SYNC_ENABLED', true),
];
