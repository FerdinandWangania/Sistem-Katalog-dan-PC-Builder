<?php

return [
    /*
    | Simulasi POST /payments/{order}/pay. Tetap aktif sebagai fallback demo;
    | matikan lewat PAYMENT_SIMULATION_ENABLED=false saat gateway dipakai penuh.
    */
    'simulation_enabled' => (bool) env('PAYMENT_SIMULATION_ENABLED', true),
];
