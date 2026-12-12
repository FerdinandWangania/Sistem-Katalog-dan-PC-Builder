import { btnClasses } from './Button.jsx';

export function EmptyState({ title = 'Belum ada data', description, children }) {
  return (
    <div className="text-center px-4 py-12 text-secondary">
      <h3 className="text-ink">{title}</h3>
      {description && <p className="mx-auto mb-0 mt-2 max-w-[48ch] text-[0.85rem] leading-relaxed">{description}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

export function ErrorState({ message = 'Terjadi kesalahan.', onRetry }) {
  return (
    <div className="text-center px-4 py-12 text-danger">
      <p>{message}</p>
      {onRetry && (
        <button className={btnClasses('secondary', 'sm')} onClick={onRetry}>
          Coba lagi
        </button>
      )}
    </div>
  );
}

export function Skeleton({ width = '100%', height = '1rem', label = 'Memuat konten' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-xl min-h-4 animate-[bw-shimmer_1.2s_infinite] bg-[linear-gradient(90deg,var(--color-subtle)_25%,var(--color-border)_50%,var(--color-subtle)_75%)] bg-size-[200%_100%] motion-reduce:animate-none"
      style={{ width, height }}
    >
      <span className="sr-only">{label}</span>
    </div>
  );
}
