import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, ChevronLeft, Tag } from 'lucide-react';
import { get as getData } from '../lib/data.js';
import { Shell } from '../components/Layout.jsx';
import { EmptyState, ErrorState, Skeleton } from '../components/States.jsx';
import { btnClasses } from '../components/Button.jsx';

function idOf(promo) {
  return promo?.id || promo?._id;
}

function periodOf(promo) {
  if (!promo?.start_date || !promo?.end_date) return 'Selama persediaan';
  const format = (value) => new Date(value).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  return `${format(promo.start_date)} – ${format(promo.end_date)}`;
}

function PromoCard({ promo }) {
  const brands = promo.brands || [];
  return (
    <article className="flex flex-col overflow-hidden rounded-[24px] border border-border bg-surface">
      <Link to={`/promo/${idOf(promo)}`} className="block no-underline">
        <div className="relative">
          {promo.banner_image ? (
            <img src={promo.banner_image} alt={promo.title} className="aspect-[21/9] w-full object-cover" />
          ) : (
            <div className="flex aspect-[21/9] w-full items-center justify-center bg-ink text-surface">
              <Tag className="size-8 opacity-60" />
            </div>
          )}
          <span className="absolute left-3 top-3 rounded-full bg-danger px-2.5 py-1 text-[0.72rem] font-extrabold text-surface">
            s.d. {Number(promo.discount_percentage || 0)}%
          </span>
        </div>
        <div className="px-4 pb-3 pt-3">
          <h3 className="m-0 text-[1.05rem] font-extrabold leading-snug text-ink">{promo.title}</h3>
          <p className="m-0 mt-1 flex items-center gap-1 text-[0.78rem] text-muted">
            <CalendarDays className="size-3.5" /> {periodOf(promo)}
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            {brands.slice(0, 3).map((brand) => (
              <span key={brand} className="rounded-full bg-subtle px-2 py-0.5 text-[0.72rem] font-semibold text-secondary">
                {brand}
              </span>
            ))}
            {brands.length > 3 && (
              <span className="rounded-full border border-border px-2 py-0.5 text-[0.72rem] text-muted">
                +{brands.length - 3}
              </span>
            )}
            {(promo.product_ids || []).length > 0 && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[0.72rem] font-semibold text-primary">
                {promo.product_ids.length} produk
              </span>
            )}
          </div>
        </div>
      </Link>
      <div className="mt-auto flex justify-end border-t border-border px-4 py-2.5">
        <Link to={`/promo/${idOf(promo)}`} className="inline-flex items-center gap-1 text-[0.82rem] font-bold text-primary no-underline">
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
      <div className="mx-auto max-w-[1200px] px-5 py-6 max-md:px-4">
        <div className="mb-4 hidden items-center gap-2 text-[0.82rem] md:flex">
          <Link to="/" className="inline-flex items-center gap-1 font-semibold text-secondary no-underline">
            <ChevronLeft className="size-4" /> Beranda
          </Link>
          <span className="text-muted">/</span>
          <span className="font-bold text-ink">Promo</span>
        </div>

        <header className="mb-5">
          <h1 className="m-0 text-[1.7rem] font-extrabold text-ink max-md:text-[1.3rem]">Promo Spesial</h1>
          <p className="m-0 mt-1 text-[0.88rem] text-secondary">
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
            <p className="text-[0.88rem]">Semua promo sedang tidak berjalan. Cek katalog untuk harga normal.</p>
            <div className="mt-2 flex justify-center">
              <Link to="/katalog" className={btnClasses('primary', 'sm')}>Lihat Katalog</Link>
            </div>
          </EmptyState>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {promos.map((promo) => <PromoCard key={idOf(promo)} promo={promo} />)}
          </div>
        )}
      </div>
    </Shell>
  );
}
