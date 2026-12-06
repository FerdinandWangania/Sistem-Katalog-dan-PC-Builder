<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Kebijakan password: 8–72 karakter, wajib huruf kecil, huruf besar, dan angka.
 */
class StrongPassword implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value)) {
            $fail('Password tidak valid.');

            return;
        }

        if (mb_strlen($value) < 8 || mb_strlen($value) > 72) {
            $fail('Password harus 8–72 karakter.');

            return;
        }

        if (! preg_match('/[a-z]/', $value)) {
            $fail('Password harus mengandung huruf kecil.');

            return;
        }

        if (! preg_match('/[A-Z]/', $value)) {
            $fail('Password harus mengandung huruf besar.');

            return;
        }

        if (! preg_match('/[0-9]/', $value)) {
            $fail('Password harus mengandung angka.');

            return;
        }

        if (! preg_match('/[^A-Za-z0-9\s]/', $value)) {
            $fail('Password harus mengandung simbol (mis. !@#$%).');
        }
    }
}
