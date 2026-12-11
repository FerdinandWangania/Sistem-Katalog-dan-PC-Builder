import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Boxes, Check, ChevronLeft, Package, Sparkles } from 'lucide-react';
import { Shell } from '../components/Layout.jsx';
import { EmptyState, ErrorState, Skeleton } from '../components/States.jsx';
import { btnClasses } from '../components/Button.jsx';
import { Badge } from '@/components/ui/badge';
import { formatIDR } from '../lib/catalog.js';
import { listPackages, packageComponentCount, packageStock, TAG_LABEL } from '../lib/packages.js';

function PackageCard({ pkg }) {
  const stock = packageStock(pkg);
  const components = pkg.items || [];
  const namesById = new Map(
    components.map((item) => [
      String(item.product?._id || item.product?.id || item.product_id),
      item.product?.name,
    ]),
  );
  const highlightIds = Array.isArray(pkg.highlights) ? pkg.highlights : [];
  const highlighted = highlightIds.map((id) => namesById.get(String(id))).filter(Boolean);
  const preview = (highlighted.length > 0 ? highlighted : components.map((item) => item.product?.name))
    .filter(Boolean)
    .slice(0, 3);
  const remaining = Math.max(components.length - preview.length, 0);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[24px] border border-border bg-surface transition-colors hover:border-primary/50">
      <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-border bg-subtle">
        {pkg.image ? (
          <img
            src={pkg.image}
            alt={pkg.name}
            className="h-full w-full object-contain p-3 mix-blend-multiply"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted" aria-hidden="true">
            <Package className="h-10 w-10" strokeWidth={1.4} />
            <span className="text-[0.66rem] font-extrabold uppercase tracking-[0.16em]">Paket rakitan</span>
          </div>
        )}
        {pkg.tag && (
          <span className="absolute left-3 top-3">
            <Badge variant="secondary">{TAG_LABEL[pkg.tag] || pkg.tag}</Badge>
          </span>
        )}
        <span
          className={`absolute right-3 top-3 rounded-full border px-2.5 py-0.5 text-[0.68rem] font-extrabold ${
            stock > 0 ? 'border-success/30 bg-success-bg text-success-ink' : 'border-danger/30 bg-danger/10 text-danger'
          }`}
        >
          {stock > 0 ? `Stok ${stock}` : 'Stok habis'}
        </span>
      </div>

      <div className="flex flex-1 flex-col px-4 pb-4 pt-3">
        <p className="m-0 text-[0.66rem] font-extrabold uppercase tracking-[0.12em] text-primary">Paket rakitan</p>
        <h2 className="m-0 mt-1 line-clamp-2 text-[1.05rem] font-extrabold leading-snug text-ink">{pkg.name}</h2>

        <p className="m-0 mt-1 text-[0.78rem] text-muted">{packageComponentCount(pkg)} komponen · siap rakit</p>

        {preview.length > 0 && (
          <ul className="m-0 mt-2 grid list-none gap-1 p-0 text-[0.78rem] text-secondary">
            {preview.map((name, index) => (
              <li key={`${name}-${index}`} className="flex items-start gap-1.5">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                <span className="line-clamp-1">{name}</span>
              </li>
            ))}
            {remaining > 0 && <li className="pl-5 text-muted">+{remaining} komponen lain</li>}
          </ul>
        )}

        <div className="mt-auto border-t border-border pt-3">
          <p className="m-0 text-[1.15rem] font-extrabold tracking-[-0.01em] text-ink">{formatIDR(pkg.total_price)}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Link to={`/paket/${pkg._id || pkg.id}`} className={btnClasses('primary', 'sm', 'flex-1 justify-center')}>
              <Package className="w-4 h-4" /> Detail
            </Link>
            <Link
              to={`/builder?package=${pkg._id || pkg.id}`}
              className={btnClasses('secondary', 'sm', 'flex-1 justify-center')}
              aria-disabled={stock === 0}
            >
              <Sparkles className="w-4 h-4" /> Builder
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

export default function Paket() {
  const [packages, setPackages] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    listPackages()
      .then((res) => {
        if (alive) setPackages(res.data || []);
      })
      .catch((err) => {
        if (alive) {
          setError(err);
          setPackages([]);
        }
      });
    return () => {
      alive = false;
    };
  }, []);

  const count = useMemo(() => packages?.length ?? 0, [packages]);

  return (
    <Shell>
      <div className="mx-auto max-w-[1180px] px-5 py-6 max-md:px-4 max-md:pb-24">
        <div className="mb-4 flex items-center gap-2 text-[0.82rem]">
          <Link
            to="/"
            className="inline-flex min-h-9 items-center gap-1 py-1 font-semibold text-secondary no-underline hover:text-ink"
          >
            <ChevronLeft className="h-4 w-4" /> Beranda
          </Link>
          <span className="text-muted" aria-hidden="true">
            /
          </span>
          <span className="font-bold text-ink">Paket Rakitan</span>
        </div>

        <header className="mb-6 border-b border-border pb-4">
          <p className="m-0 inline-flex items-center gap-1.5 text-[0.68rem] font-extrabold uppercase tracking-[0.16em] text-primary">
            <Boxes className="h-4 w-4" /> Siap pakai
          </p>
          <h1 className="m-0 mt-2 text-[1.9rem] font-extrabold leading-tight tracking-[-0.02em] text-ink max-md:text-[1.4rem]">
            Paket Rakitan Siap Pakai
          </h1>
          <p className="m-0 mt-2 max-w-[640px] text-[0.9rem] leading-relaxed text-secondary">
            Rakitan yang sudah dicek kompatibilitasnya. Muat ke Builder untuk menyesuaikan, atau langsung masukkan ke keranjang.
          </p>
        </header>

        {error && (
          <div className="mt-4">
            <ErrorState message={error.message || 'Gagal memuat paket.'} onRetry={() => window.location.reload()} />
          </div>
        )}

        {!error && packages === null && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="rounded-3xl border border-border bg-surface p-4">
                <Skeleton width="70%" height="1.25rem" />
                <div className="mt-2">
                  <Skeleton width="35%" height="1rem" />
                </div>
                <div className="mt-4">
                  <Skeleton height="4rem" />
                </div>
                <div className="mt-4">
                  <Skeleton width="10rem" height="2.25rem" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!error && packages !== null && count === 0 && (
          <div className="mt-4 rounded-3xl border border-border bg-surface">
            <EmptyState title="Belum ada paket rakitan">
              <Package className="mx-auto mb-3 h-9 w-9 text-muted" strokeWidth={1.5} />
              <p className="mx-auto mt-1 max-w-[460px] text-[0.85rem]">
                Paket akan muncul di sini setelah admin membuatnya. Sementara itu, rakit sendiri di Builder.
              </p>
              <Link to="/builder" className={btnClasses('primary')}>
                Buka PC Builder
              </Link>
            </EmptyState>
          </div>
        )}

        {!error && count > 0 && (
          <>
            <p className="m-0 mb-4 mt-4 text-[0.8rem] font-semibold text-muted">{count} paket tersedia</p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {packages.map((pkg) => (
                <PackageCard key={pkg._id || pkg.id} pkg={pkg} />
              ))}
            </div>
          </>
        )}
      </div>
    </Shell>
  );
}
