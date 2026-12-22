import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, ChevronLeft, Tag, TicketPercent } from 'lucide-react';
import { get as getData } from '../lib/data.js';
import { Shell } from '../components/Layout.jsx';
import { ProductCard } from '../components/ProductCard.jsx';
import { EmptyState, ErrorState, Skeleton } from '../components/States.jsx';
import { btnClasses } from '../components/Button.jsx';

function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'Asia/Makassar' });
}

export default function PromoDetail() {
  const { id } = useParams();
  const [payload, setPayload] = useState(null);
  const [error, setError] = useState(null);
  const [visibleCount, setVisibleCount] = useState(20);

  useEffect(() => {
    setVisibleCount(20);
  }, [id]);

  useEffect(() => {
    let alive = true;
    setPayload(null);
    setError(null);
    (async () => {
      try {
        const res = await getData(`/promotions/${id}/products`);
        if (alive) setPayload(res.data || null);
      } catch (e) {
        if (alive) {
          setError(e);
          setPayload(null);
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  const loading = payload === null && !error;
  const promo = payload?.promotion;
  const products = payload?.products || [];

  // ProductCard membaca discount_price; server sudah menghitung promo_price.
  const cards = useMemo(
    () => products
      .map((product) => ({
        ...product,
        discount_price: Number(product.promo_price ?? product.effective_price ?? product.price),
      }))
      .sort((a, b) => (Number(b.price) - Number(b.discount_price)) - (Number(a.price) - Number(a.discount_price))),
    [products],
  );

  return (
    <Shell>
      <div className="mx-auto max-w-[1200px] px-5 py-6 max-md:px-4 max-md:pb-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/promo"
            className="inline-flex min-h-10 items-center gap-1 rounded-full border border-border bg-surface px-3 py-1 text-[0.82rem] font-bold text-secondary no-underline transition-colors hover:text-ink"
          >
            <ChevronLeft className="size-4" /> Semua Promo
          </Link>
          <nav aria-label="breadcrumb" className="flex flex-wrap items-center gap-2 text-[0.8rem]">
            <Link to="/" className="py-1 text-secondary no-underline hover:text-ink">
              Beranda
            </Link>
            <span className="text-muted" aria-hidden="true">
              /
            </span>
            <Link to="/promo" className="py-1 text-secondary no-underline hover:text-ink">
              Promo
            </Link>
            <span className="text-muted" aria-hidden="true">
              /
            </span>
            <span className="font-bold text-ink">{promo?.title || 'Detail'}</span>
          </nav>
        </div>

        {error ? (
          error?.status === 404 ? (
            <EmptyState title="Promo tidak ditemukan">
              <p className="text-[0.88rem]">Promo ini sudah berakhir, dinonaktifkan, atau tautannya salah.</p>
              <div className="mt-2 flex justify-center gap-2">
                <Link to="/promo" className={btnClasses('primary', 'sm')}>
                  Lihat Promo Lain
                </Link>
                <Link to="/katalog" className={btnClasses('secondary', 'sm')}>
                  Ke Katalog
                </Link>
              </div>
            </EmptyState>
          ) : (
            <ErrorState message={error.message} onRetry={() => window.location.reload()} />
          )
        ) : loading ? (
          <div className="mt-4 flex flex-col gap-4">
            <Skeleton height="260px" />
            <Skeleton height="1.5rem" />
            <div className="grid grid-cols-4 gap-4 max-[900px]:grid-cols-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} height="300px" />
              ))}
            </div>
          </div>
        ) : (
          <>
            <section className="mt-4 overflow-hidden rounded-[28px] border border-border bg-surface">
              <div className="relative mx-auto w-full max-w-[420px]">
                {promo?.banner_image ? (
                  <img
                    src={promo.banner_image}
                    alt={promo.title}
                    className="aspect-square w-full bg-subtle object-cover"
                  />
                ) : (
                  <div className="flex aspect-square w-full items-end bg-gradient-to-br from-primary-deep to-primary p-6 text-surface max-md:p-4">
                    <Tag className="size-10 text-surface/80" strokeWidth={1.5} />
                  </div>
                )}
                <span className="absolute left-4 top-4 inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-[0.78rem] font-extrabold text-surface">
                  <TicketPercent className="h-4 w-4" /> Diskon {Number(promo?.discount_percentage || 0)}%
                </span>
              </div>
              <div className="flex flex-wrap items-start justify-between gap-4 p-6 max-md:p-4">
                <div className="min-w-0">
                  <p className="m-0 text-[0.66rem] font-extrabold uppercase tracking-[0.16em] text-primary">Promo aktif</p>
                  <h1 className="m-0 mt-2 text-[1.6rem] font-extrabold leading-tight tracking-[-0.02em] text-ink max-md:text-[1.25rem]">
                    {promo?.title}
                  </h1>
                  <p className="m-0 mt-2 flex items-center gap-1.5 text-[0.82rem] text-secondary">
                    <CalendarDays className="size-4" /> {formatDate(promo?.start_date)} – {formatDate(promo?.end_date)}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(promo?.brands || []).map((brand) => (
                      <span
                        key={brand}
                        className="rounded-full border border-border bg-subtle px-2.5 py-1 text-[0.74rem] font-semibold text-secondary"
                      >
                        {brand}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl border border-border bg-subtle px-5 py-3 text-center">
                  <p className="m-0 text-[0.68rem] font-bold uppercase tracking-[0.08em] text-muted">Produk promo</p>
                  <p className="m-0 mt-0.5 text-[1.3rem] font-extrabold text-ink">{products.length}</p>
                </div>
              </div>
            </section>

            <section className="mt-8">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3">
                <h2 className="m-0 text-[1.05rem] font-extrabold uppercase tracking-[0.12em] text-ink">Produk Promo</h2>
                <p className="m-0 text-[0.78rem] text-muted">Diurutkan dari potongan harga terbesar.</p>
              </div>

              {cards.length === 0 ? (
                <EmptyState title="Belum ada produk pada promo ini">
                  <p className="text-[0.88rem]">Promo mungkin menargetkan brand yang belum punya produk aktif.</p>
                  <div className="mt-2 flex justify-center">
                    <Link to="/katalog" className={btnClasses('primary', 'sm')}>
                      Lihat Katalog
                    </Link>
                  </div>
                </EmptyState>
              ) : (
                <>
                  <div className="grid grid-cols-4 gap-4 max-[900px]:grid-cols-2 max-md:gap-3">
                    {cards.slice(0, visibleCount).map((product) => (
                      <div key={product.id || product._id} className="h-full">
                        <ProductCard product={product} />
                      </div>
                    ))}
                  </div>
                  {cards.length > visibleCount && (
                    <div className="mt-6 flex flex-col items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setVisibleCount((v) => v + 20)}
                        className="inline-flex min-h-11 items-center rounded-full border border-border bg-surface px-6 text-[0.82rem] font-bold text-ink transition-colors hover:bg-subtle"
                      >
                        Muat lebih banyak
                      </button>
                      <span className="text-[0.75rem] text-muted">
                        Menampilkan {Math.min(visibleCount, cards.length)} dari {cards.length} produk
                      </span>
                    </div>
                  )}
                </>
              )}
            </section>

            <div className="mt-8">
              <Link
                to="/promo"
                className="inline-flex min-h-10 items-center gap-1 py-1 text-[0.82rem] font-semibold text-primary no-underline hover:underline"
              >
                <ArrowLeft className="size-4" /> Kembali ke semua promo
              </Link>
            </div>
          </>
        )}
      </div>
    </Shell>
  );
}
