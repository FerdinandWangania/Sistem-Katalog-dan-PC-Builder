import { Check, X } from 'lucide-react';
import { passwordChecks } from '@/lib/validation.js';

const ITEMS = [
  { key: 'length', label: 'Minimal 8 karakter' },
  { key: 'upper', label: 'Huruf besar (A–Z)' },
  { key: 'lower', label: 'Huruf kecil (a–z)' },
  { key: 'digit', label: 'Angka (0–9)' },
  { key: 'symbol', label: 'Simbol (!@#$%)' },
];

export function PasswordRequirements({ value }) {
  const checks = passwordChecks(value);

  return (
    <ul className="m-0 grid list-none grid-cols-2 gap-1 p-0 text-[0.72rem]">
      {ITEMS.map((item) => {
        const ok = checks[item.key];
        return (
          <li key={item.key} className={`flex items-center gap-1 ${ok ? 'text-success' : 'text-muted'}`}>
            {ok ? <Check className="size-3" /> : <X className="size-3" />}
            {item.label}
          </li>
        );
      })}
    </ul>
  );
}
