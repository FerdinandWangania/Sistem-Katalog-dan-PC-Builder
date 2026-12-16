import { useId } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Input } from './ui/input';
import { Button } from './ui/button';

// Reusable pill search bar (dipakai di katalog & home).
// Controlled: parent memegang `value`. Enter / tombol X / ikon filter
// diteruskan ke parent lewat callback.
export function SearchBar({
  value = '',
  onChange,
  onSubmit,
  onFilterClick,
  filterClassName = '',
  recent = [],
  onRecentSelect,
  placeholder = 'produk, merek, atau kategori…',
  label = 'Cari produk',
  size = 'md',
  className = '',
}) {
  const id = useId();
  const pad = size === 'sm' ? 'px-3' : 'px-4';
  const icon = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';
  return (
    <>
    <div className={`flex min-h-11 items-center gap-1.5 bg-surface border border-border rounded-full ${pad} text-muted transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary ${className}`}>
      <label htmlFor={id} className="flex min-h-11 min-w-0 flex-1 cursor-text items-center gap-2">
        <Search className={`${icon} shrink-0`} aria-hidden="true" />
        <span className="shrink-0 text-[0.78rem] font-bold text-secondary">Cari</span>
        <Input
          id={id}
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onSubmit?.(value);
          }}
          placeholder={placeholder}
          aria-label={label}
          className="h-11 min-w-0 flex-1 border-0 bg-transparent px-0 py-0 text-[0.9rem] text-ink shadow-none placeholder:text-placeholder focus-visible:ring-0 md:text-[0.9rem]"
        />
      </label>
      {value && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Bersihkan pencarian"
          onClick={() => {
            onChange?.('');
            onSubmit?.('');
          }}
          className="size-11 shrink-0 text-muted"
        >
          <X className="w-4 h-4" />
        </Button>
      )}
      {onFilterClick && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Filter"
          onClick={onFilterClick}
          className={`size-11 shrink-0 text-muted ${filterClassName}`}
        >
          <SlidersHorizontal className={icon} />
        </Button>
      )}
    </div>
      {recent.length > 0 && (
        <div className="flex gap-[0.4rem] flex-wrap mt-[0.6rem]">
          {recent.map((r) => (
            <Button
              key={r}
              type="button"
              variant="secondary"
              size="sm"
              pill
              onClick={() => onRecentSelect?.(r)}
              className="text-secondary"
            >
              {r}
            </Button>
          ))}
        </div>
      )}
    </>
  );
}
