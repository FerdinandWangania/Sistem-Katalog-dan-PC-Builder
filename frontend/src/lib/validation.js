// Aturan validasi yang dipakai bersama frontend (mirror App\Rules di backend).
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

export function passwordChecks(value = '') {
  const text = String(value);
  return {
    length: text.length >= PASSWORD_MIN_LENGTH && text.length <= PASSWORD_MAX_LENGTH,
    lower: /[a-z]/.test(text),
    upper: /[A-Z]/.test(text),
    digit: /[0-9]/.test(text),
    symbol: /[^A-Za-z0-9\s]/.test(text),
  };
}

export function passwordError(value = '') {
  const checks = passwordChecks(value);
  if (!checks.length) return `Password harus ${PASSWORD_MIN_LENGTH}–${PASSWORD_MAX_LENGTH} karakter.`;
  if (!checks.lower) return 'Password harus mengandung huruf kecil.';
  if (!checks.upper) return 'Password harus mengandung huruf besar.';
  if (!checks.digit) return 'Password harus mengandung angka.';
  if (!checks.symbol) return 'Password harus mengandung simbol (mis. !@#$%).';
  return null;
}

function normalizePhone(value) {
  return String(value).replace(/[\s\-().]/g, '');
}

function hasLongSequence(digits) {
  let run = 1;
  let direction = 0;
  for (let index = 1; index < digits.length; index += 1) {
    const diff = Number(digits[index]) - Number(digits[index - 1]);
    if (Math.abs(diff) === 1 && diff === direction) run += 1;
    else if (Math.abs(diff) === 1) {
      direction = diff;
      run = 2;
    } else {
      run = 1;
      direction = 0;
    }
    if (run >= 6) return true;
  }
  return false;
}

export function phoneError(value, { required = false } = {}) {
  const raw = String(value ?? '').trim();
  if (!raw) return required ? 'Nomor HP wajib diisi.' : null;

  const digits = normalizePhone(raw);
  if (!/^(\+62|62|0)8[1-9][0-9]{6,11}$/.test(digits)) {
    return 'Nomor HP tidak valid. Gunakan format 08xxxxxxxxxx atau +62 8xx.';
  }

  const local = digits.replace(/^(\+62|62|0)/, '');
  if (/^(\d)\1+$/.test(local) || /^8(\d)\1+$/.test(local)) {
    return 'Nomor HP tidak boleh berisi digit yang sama semua.';
  }
  if (hasLongSequence(local)) return 'Nomor HP terlihat asal-asalan (terlalu berurutan).';

  return null;
}
