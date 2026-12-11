import { Link } from 'react-router-dom';

export function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="bw-buyer relative flex min-h-screen items-center justify-center overflow-hidden bg-bg px-4 py-10 max-md:py-6">
      <div aria-hidden="true" className="pointer-events-none absolute -right-32 top-0 size-[420px] rounded-full bg-accent/20 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -left-28 bottom-0 size-[360px] rounded-full bg-primary/10 blur-3xl" />

      <div className="relative w-full max-w-[520px]">
        <div className="rounded-[28px] border border-border bg-surface px-8 py-8 shadow-[0_28px_80px_-48px_rgba(23,20,39,0.55)] max-md:px-5 max-md:py-6">
          <div className="mb-7 flex flex-col items-center text-center">
            <Link to="/" className="inline-flex items-center gap-2 no-underline" aria-label="BuildWise — beranda">
              <span className="inline-flex size-11 items-center justify-center rounded-xl bg-ink text-[1.2rem] font-black text-surface">✕</span>
              <span className="text-[1.3rem] font-black tracking-[0.08em] text-ink">BUILDWISE</span>
            </Link>
            <h1 className="m-0 mt-5 text-[1.45rem] font-extrabold leading-tight tracking-[-0.02em] text-ink max-md:text-[1.22rem]">
              {title}
            </h1>
            {subtitle && <p className="m-0 mt-1.5 max-w-[42ch] text-[0.88rem] leading-relaxed text-secondary">{subtitle}</p>}
          </div>

          {children}

          {footer && <div className="mt-6 border-t border-border pt-4 text-center text-[0.82rem] text-secondary">{footer}</div>}
        </div>

        <p className="mt-4 text-center text-[0.76rem] text-muted">
          <Link
            to="/"
            className="inline-flex min-h-10 items-center gap-1 px-2 font-semibold text-secondary no-underline hover:text-ink"
          >
            ← Kembali ke toko
          </Link>
        </p>
      </div>
    </div>
  );
}
