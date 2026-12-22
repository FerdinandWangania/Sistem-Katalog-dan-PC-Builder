import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, ChevronLeft, Tag, TicketPercent } from 'lucide-react';
import { get as getData } from '../lib/data.js';
import { Shell } from '../components/Layout.jsx';
import { EmptyState, ErrorState, Skeleton } from '../components/States.jsx';
import { btnClasses } from '../components/Button.jsx';

function idOf(promo) {
  return promo?.id || promo?._id;
}

function periodOf(promo) {
  if (!promo?.start_date || !promo?.end_date) return 'Selama persediaan';
  const format = (value) => new Date(value).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Makassar' });
  return `${format(promo.start_date)} – ${format(promo.end_date)}`;
}

function PromoCard({ promo }) {
  const brands = promo.brands || [];
  return (
    <article className="group flex flex-col overflow-hidden rounded-[24px] border border-border bg-surface transition-colors hover:border-primary/50">
      <Link to={`/promo/${idOf(promo)}`} className="block no-underline">
        <div className="relative">
          {promo.banner_image ? (
            <img src={promo.banner_image} alt={promo.title} loading="lazy" className="aspect-square w-full bg-subtle object-cover" />
          ) : (
            <div className="flex aspect-square w-full items-end bg-gradient-to-br from-primary-deep to-primary p-4 text-surface">
              <Tag className="size-9 text-surface/80" strokeWidth={1.5} />
            </div>
          )}
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-[0.72rem] font-extrabold text-surface">
            <TicketPercent className="h-3.5 w-3.5" /> s.d. {Number(promo.discount_percentage || 0)}%
          </span>
        </div>
        <div className="px-4 pb-3 pt-3">
          <h3 className="m-0 line-clamp-2 text-[1.02rem] font-extrabold leading-snug text-ink transition-colors group-hover:text-primary">
            {promo.title}
          </h3>
          <p className="m-0 mt-1 flex items-center gap-1 text-[0.76rem] text-muted">
            <CalendarDays className="size-3.5" /> {periodOf(promo)}
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            {brands.slice(0, 3).map((brand) => (
              <span key={brand} className="rounded-full bg-subtle px-2 py-0.5 text-[0.7rem] font-semibold text-secondary">
                {brand}
              </span>
            ))}
            {brands.length > 3 && (
              <span className="rounded-full border border-border px-2 py-0.5 text-[0.7rem] text-muted">+{brands.length - 3}</span>
            )}
            {(promo.product_ids || []).length > 0 && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[0.7rem] font-semibold text-primary">
                {promo.product_ids.length} produk
              </span>
            )}
          </div>
        </div>
      </Link>
      <div className="mt-auto flex justify-end border-t border-border px-4 py-2.5">
        <Link
          to={`/promo/${idOf(promo)}`}
          className="inline-flex min-h-9 items-center gap-1 py-1 text-[0.8rem] font-bold text-primary no-underline hover:underline"
        >
          Lihat produk <ArrowRight className="size-4" />
        </Link>
      </div>
    </article>
  );
}

export default function Promo() {
  const [promos, setPromos] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await getData('/promotions');
        if (alive) setPromos(res.data || []);
      } catch (e) {
        if (alive) {
          setError(e);
          setPromos([]);
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const loading = promos === null && !error;

  return (
    <Shell>
      <div className="mx-auto max-w-[1200px] px-5 py-6 max-md:px-4 max-md:pb-24">
        <div className="mb-4 hidden items-center gap-2 text-[0.82rem] md:flex">
          <Link
            to="/"
            className="inline-flex min-h-9 items-center gap-1 py-1 font-semibold text-secondary no-underline hover:text-ink"
          >
            <ChevronLeft className="size-4" /> Beranda
          </Link>
          <span className="text-muted" aria-hidden="true">
            /
          </span>
          <span className="font-bold text-ink">Promo</span>
        </div>

        <header className="mb-6 border-b border-border pb-4">
          <p className="m-0 text-[0.68rem] font-extrabold uppercase tracking-[0.16em] text-primary">Katalog penawaran</p>
          <h1 className="m-0 mt-2 text-[1.9rem] font-extrabold leading-tight tracking-[-0.02em] text-ink max-md:text-[1.4rem]">
            Promo Spesial
          </h1>
          <p className="m-0 mt-2 max-w-[620px] text-[0.9rem] leading-relaxed text-secondary">
            Penawaran aktif dari BuildWise. Pilih banner untuk melihat produk yang ikut promo.
          </p>
        </header>

        {error ? (
          <ErrorState message={error.message} onRetry={() => window.location.reload()} />
        ) : loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} height="260px" />
            ))}
          </div>
        ) : promos.length === 0 ? (
          <EmptyState title="Belum ada promo aktif">
            <Tag className="mx-auto mb-3 h-9 w-9 text-muted" strokeWidth={1.5} />
            <p className="text-[0.88rem]">Semua promo sedang tidak berjalan. Cek katalog untuk harga normal.</p>
            <div className="mt-2 flex justify-center">
              <Link to="/katalog" className={btnClasses('primary', 'sm')}>
                Lihat Katalog
              </Link>
            </div>
          </EmptyState>
        ) : (
          <>
            <p className="m-0 mb-4 text-[0.8rem] font-semibold text-muted">{promos.length} promo tersedia</p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {promos.map((promo) => (
                <PromoCard key={idOf(promo)} promo={promo} />
              ))}
            </div>
          </>
        )}
      </div>
    </Shell>
  );
}
