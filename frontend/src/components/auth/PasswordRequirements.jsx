import { Check, Circle } from 'lucide-react';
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
    <ul className="m-0 grid list-none grid-cols-2 gap-x-3 gap-y-1 p-0 text-[0.74rem]" aria-label="Syarat password">
      {ITEMS.map((item) => {
        const ok = checks[item.key];
        return (
          <li key={item.key} className={`flex items-center gap-1.5 ${ok ? 'font-semibold text-success' : 'text-secondary'}`}>
            {ok ? <Check className="size-3.5 shrink-0" /> : <Circle className="size-2.5 shrink-0 text-border" strokeWidth={2.5} />}
            <span>{item.label}</span>
          </li>
        );
      })}
    </ul>
  );
}
