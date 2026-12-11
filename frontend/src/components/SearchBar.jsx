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
  placeholder = 'Cari produk, merek, atau kategori…',
  label = 'Cari produk',
  size = 'md',
  className = '',
}) {
  const pad = size === 'sm' ? 'px-3 py-0.5' : 'px-4 py-2';
  const icon = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';
  return (
    <>
    <div className={`flex items-center gap-2 bg-surface border border-border rounded-full ${pad} text-muted ${className}`}>
      <Search className={`${icon} shrink-0`} aria-hidden="true" />
      <Input
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onSubmit?.(value);
        }}
        placeholder={placeholder}
        aria-label={label}
        className="h-auto flex-1 border-0 bg-transparent px-0 py-0 text-[0.9rem] text-ink shadow-none placeholder:text-placeholder focus-visible:ring-0 md:text-[0.9rem]"
      />
      {value && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Bersihkan pencarian"
          onClick={() => {
            onChange?.('');
            onSubmit?.('');
          }}
          className="size-10 shrink-0 text-muted"
        >
          <X className="w-4 h-4" />
        </Button>
      )}
      {onFilterClick && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Filter"
          onClick={onFilterClick}
          className={`size-10 shrink-0 text-muted ${filterClassName}`}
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
