import { useRef, useState } from 'react';
import { Loader2, Trash2, UploadCloud } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { uploadProductImage } from '@/lib/admin.js';

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];

export function ImageDropzone({
  value = [],
  onChange,
  max = 4,
  maxSizeMb = 5,
  disabled = false,
  onUnauthorized,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const openPicker = () => {
    if (!disabled && !busy) inputRef.current?.click();
  };

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    setError(null);

    if (value.length + files.length > max) {
      setError(`Maksimal ${max} foto. Sekarang ${value.length}, kamu memilih ${files.length}.`);
      return;
    }

    const wrongType = files.find((file) => !ACCEPTED.includes(file.type));
    if (wrongType) {
      setError(`${wrongType.name}: format harus JPG, PNG, atau WEBP.`);
      return;
    }

    const tooLarge = files.find((file) => file.size > maxSizeMb * 1024 * 1024);
    if (tooLarge) {
      setError(`${tooLarge.name}: ukuran maksimal ${maxSizeMb} MB.`);
      return;
    }

    setBusy(true);
    try {
      const urls = [];
      for (const file of files) {
        urls.push(await uploadProductImage(file));
      }
      onChange([...value, ...urls].slice(0, max));
    } catch (err) {
      if (err.status === 401) {
        setError('Sesi admin kedaluwarsa. Silakan login ulang.');
        onUnauthorized?.();
      } else {
        setError(err.message || 'Gagal mengunggah foto.');
      }
    } finally {
      setBusy(false);
    }
  };

  const removeAt = (index) => {
    onChange(value.filter((_, i) => i !== index));
  };

  return (
    <div className="grid gap-2">
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label="Unggah foto produk"
        aria-disabled={disabled || busy}
        onClick={openPicker}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openPicker();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled && !busy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!disabled && !busy) handleFiles(event.dataTransfer.files);
        }}
        className={[
          'flex min-h-[140px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed px-4 py-6 text-center transition',
          dragging
            ? 'border-primary bg-primary/5'
            : 'border-border bg-subtle/60 hover:border-primary/60 hover:bg-subtle',
          disabled || busy ? 'pointer-events-none opacity-60' : '',
        ].join(' ')}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          hidden
          disabled={disabled || busy}
          onChange={(event) => {
            handleFiles(event.target.files);
            event.target.value = '';
          }}
        />

        {busy ? (
          <Loader2 className="size-6 animate-spin text-primary" />
        ) : (
          <UploadCloud className="size-6 text-secondary" />
        )}

        <p className="m-0 text-[0.88rem] font-bold text-ink">
          {busy ? 'Mengunggah foto…' : dragging ? 'Lepaskan foto di sini' : 'Tarik foto ke sini'}
        </p>
        <p className="m-0 text-[0.78rem] text-secondary">
          atau klik untuk memilih · JPG/PNG/WEBP · maks {maxSizeMb} MB · {value.length}/{max} foto
        </p>
      </div>

      {error && <p className="m-0 text-[0.78rem] font-semibold text-danger">{error}</p>}

      {value.length > 0 && (
        <div className="grid grid-cols-4 gap-2 max-sm:grid-cols-2">
          {value.map((src, index) => (
            <div
              key={`${src}-${index}`}
              className="group relative overflow-hidden rounded-xl border border-border bg-surface"
            >
              <img
                src={src}
                alt={`Foto produk ${index + 1}`}
                className="aspect-square w-full object-cover"
                loading="lazy"
              />
              {index === 0 && (
                <Badge variant="secondary" className="absolute start-1.5 top-1.5">
                  Utama
                </Badge>
              )}
              <button
                type="button"
                onClick={() => removeAt(index)}
                className="absolute end-1.5 top-1.5 inline-flex size-7 items-center justify-center rounded-full bg-surface/90 text-danger shadow-sm transition hover:bg-surface"
                aria-label={`Hapus foto ${index + 1}`}
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
