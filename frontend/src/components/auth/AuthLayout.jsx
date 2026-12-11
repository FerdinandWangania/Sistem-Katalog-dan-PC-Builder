import { Link } from 'react-router-dom';

export function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="bw-buyer flex min-h-screen items-center justify-center bg-bg px-4 py-10 max-md:py-6">
      <div className="w-full max-w-[540px]">
        <div className="rounded-[28px] border border-border bg-surface px-8 py-8 shadow-[0_24px_70px_-50px_rgba(23,20,39,0.55)] max-md:px-5 max-md:py-6">
          <div className="mb-6 flex flex-col items-center text-center">
            <Link to="/" className="inline-flex items-center gap-2 no-underline">
              <span className="inline-flex size-11 items-center justify-center rounded-xl bg-ink text-[1.2rem] font-black text-surface">✕</span>
              <span className="text-[1.35rem] font-black tracking-[0.08em] text-ink">BUILDWISE</span>
            </Link>
            <h1 className="text-[1.45rem] font-extrabold text-ink max-md:text-[1.22rem]" style={{ margin: '16px 0 0' }}>{title}</h1>
            {subtitle && <p className="text-[0.92rem] text-secondary" style={{ margin: '4px 0 0' }}>{subtitle}</p>}
          </div>

          {children}

          {footer && <div className="mt-6 text-center text-[0.82rem] text-secondary">{footer}</div>}
        </div>

        <p className="mt-4 text-center text-[0.76rem] text-muted">
          <Link to="/" className="font-semibold text-secondary no-underline">← Kembali ke toko</Link>
        </p>
      </div>
    </div>
  );
}
