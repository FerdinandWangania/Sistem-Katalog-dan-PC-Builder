<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Nomor HP Indonesia: 08xx / 628xx / +628xx, wajar (bukan digit sama semua
 * atau deret panjang seperti 08123456789).
 */
class IndonesianPhoneNumber implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if ($value === null || $value === '') {
            return;
        }

        if (! is_string($value)) {
            $fail('Nomor HP tidak valid.');

            return;
        }

        $digits = (string) preg_replace('/[\s\-().]/', '', trim($value));

        if (! preg_match('/^(?:\+62|62|0)8[1-9][0-9]{6,11}$/', $digits)) {
            $fail('Nomor HP tidak valid. Gunakan format 08xxxxxxxxxx atau +62 8xx.');

            return;
        }

        $local = (string) preg_replace('/^(?:\+62|62|0)/', '', $digits);

        if (preg_match('/^(\d)\1+$/', $local) || preg_match('/^8(\d)\1+$/', $local)) {
            $fail('Nomor HP tidak boleh berisi digit yang sama semua.');

            return;
        }

        if ($this->hasLongSequence($local)) {
            $fail('Nomor HP terlihat asal-asalan (terlalu berurutan).');
        }
    }

    private function hasLongSequence(string $digits): bool
    {
        $run = 1;
        $direction = 0;

        for ($i = 1, $length = strlen($digits); $i < $length; $i++) {
            $diff = (int) $digits[$i] - (int) $digits[$i - 1];

            if ($diff === $direction && abs($diff) === 1) {
                $run++;
            } elseif (abs($diff) === 1) {
                $direction = $diff;
                $run = 2;
            } else {
                $run = 1;
                $direction = 0;
            }

            if ($run >= 6) {
                return true;
            }
        }

        return false;
    }
}
