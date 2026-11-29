import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Boxes, ChevronLeft, Package, Sparkles } from 'lucide-react';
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
    <article className="flex flex-col rounded-3xl border border-border bg-surface p-4">
      {pkg.image && (
        <img
          src={pkg.image}
          alt=""
          className="mb-3 aspect-[16/9] w-full rounded-2xl border border-border object-cover"
          loading="lazy"
        />
      )}
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="m-0 text-[0.72rem] font-bold tracking-[0.06em] text-muted">PAKET RAKITAN</p>
          <h2 className="m-0 mt-1 line-clamp-2 text-[1.05rem] font-extrabold text-ink">{pkg.name}</h2>
        </div>
        {pkg.tag && <Badge variant="secondary">{TAG_LABEL[pkg.tag] || pkg.tag}</Badge>}
      </div>

      <p className="m-0 text-[0.8rem] text-secondary">
        {packageComponentCount(pkg)} komponen · stok {stock > 0 ? stock : 'habis'}
      </p>

      {preview.length > 0 && (
        <ul className="mt-2 grid list-none gap-1 p-0 text-[0.8rem] text-secondary">
          {preview.map((name, index) => (
            <li key={`${name}-${index}`} className="truncate">• {name}</li>
          ))}
          {remaining > 0 && (
            <li className="text-muted">+{remaining} komponen lain</li>
          )}
        </ul>
      )}

      <div className="mt-auto pt-4">
        <p className="m-0 text-[1.05rem] font-extrabold text-ink">{formatIDR(pkg.total_price)}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Link to={`/paket/${pkg._id || pkg.id}`} className={btnClasses('primary', 'sm')}>
            <Package className="w-4 h-4" /> Lihat Detail
          </Link>
          <Link
            to={`/builder?package=${pkg._id || pkg.id}`}
            className={btnClasses('secondary', 'sm')}
            aria-disabled={stock === 0}
          >
            <Sparkles className="w-4 h-4" /> Muat ke Builder
          </Link>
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
      <div className="mx-auto max-w-[1180px] px-5 py-6 max-md:px-4">
        <div className="mb-3 flex items-center gap-2 text-[0.82rem]">
          <Link to="/" className="inline-flex items-center gap-1 font-semibold text-secondary no-underline">
            <ChevronLeft className="h-4 w-4" /> Beranda
          </Link>
          <span className="text-muted">/</span>
          <span className="font-bold text-ink">Paket Rakitan</span>
        </div>

        <section className="rounded-3xl border border-border bg-surface px-6 py-5 max-md:px-4">
          <h1 className="m-0 flex items-center gap-2 text-[1.3rem] font-extrabold text-ink">
            <Boxes className="h-5 w-5 text-primary" /> Paket Rakitan Siap Pakai
          </h1>
          <p className="m-0 mt-1 text-[0.88rem] text-secondary">
            Rakitan yang sudah dicek kompatibilitasnya. Muat ke Builder untuk menyesuaikan, atau langsung masukkan ke keranjang.
          </p>
        </section>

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
                <div className="mt-2"><Skeleton width="35%" height="1rem" /></div>
                <div className="mt-4"><Skeleton height="4rem" /></div>
                <div className="mt-4"><Skeleton width="10rem" height="2.25rem" /></div>
              </div>
            ))}
          </div>
        )}

        {!error && packages !== null && count === 0 && (
          <div className="mt-4 rounded-3xl border border-border bg-surface">
            <EmptyState title="Belum ada paket rakitan">
              <p className="mx-auto mt-1 max-w-[460px] text-[0.85rem]">
                Paket akan muncul di sini setelah admin membuatnya. Sementara itu, rakit sendiri di Builder.
              </p>
              <Link to="/builder" className={btnClasses('primary')}>Buka PC Builder</Link>
            </EmptyState>
          </div>
        )}

        {!error && count > 0 && (
          <>
            <p className="mb-3 mt-4 text-[0.8rem] text-secondary">{count} paket tersedia</p>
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
