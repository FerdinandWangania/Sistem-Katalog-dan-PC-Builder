import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Package, ShoppingCart, Sparkles } from 'lucide-react';
import { Shell } from '../components/Layout.jsx';
import { EmptyState, ErrorState, Skeleton } from '../components/States.jsx';
import { btnClasses } from '../components/Button.jsx';
import { Badge } from '@/components/ui/badge';
import { CategoryArt } from '../components/ProductCard.jsx';
import { categoryLabel, effectivePrice, formatIDR } from '../lib/catalog.js';
import { addPackageToCart, getPackage, packageComponentCount, packageStock, TAG_LABEL } from '../lib/packages.js';

const MAIN_SLOTS = ['cpu', 'motherboard', 'ram', 'ssd', 'gpu', 'case', 'psu'];

export default function PaketDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [pkg, setPkg] = useState(null);
  const [error, setError] = useState(null);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState(null);

  useEffect(() => {
    let alive = true;
    setPkg(null);
    setError(null);

    getPackage(id)
      .then((res) => {
        if (alive) setPkg(res.data);
      })
      .catch((err) => {
        if (alive) setError(err);
      });

    return () => {
      alive = false;
    };
  }, [id]);

  const components = useMemo(() => pkg?.items || [], [pkg]);
  const stock = useMemo(() => (pkg ? packageStock(pkg) : 0), [pkg]);
  const missingMain = useMemo(() => {
    if (!pkg) return [];
    const present = new Set(components.map((item) => item.product?.category));
    return MAIN_SLOTS.filter((slot) => !present.has(slot));
  }, [pkg, components]);

  const addToCart = async () => {
    if (adding || stock === 0) return;
    setAdding(true);
    setAddError(null);
    try {
      await addPackageToCart(id);
      navigate('/keranjang');
    } catch (err) {
      setAddError(err.message || 'Gagal menambahkan paket ke keranjang.');
    } finally {
      setAdding(false);
    }
  };

  if (error) {
    const notFound = error.status === 404;
    return (
      <Shell>
        <div className="mx-auto max-w-[900px] px-5 py-10 max-md:px-4">
          {notFound ? (
            <EmptyState title="Paket tidak ditemukan">
              <p className="mt-1 text-[0.88rem]">Paket ini mungkin sudah dihapus admin.</p>
              <Link to="/paket" className={btnClasses('primary')}>
                Lihat Paket Lain
              </Link>
            </EmptyState>
          ) : (
            <ErrorState message={error.message || 'Gagal memuat paket.'} onRetry={() => window.location.reload()} />
          )}
        </div>
      </Shell>
    );
  }

  if (!pkg) {
    return (
      <Shell>
        <div className="mx-auto max-w-[1100px] px-5 py-6 max-md:px-4">
          <div className="rounded-3xl border border-border bg-surface p-6">
            <Skeleton width="45%" height="1.6rem" />
            <div className="mt-3">
              <Skeleton width="25%" height="1rem" />
            </div>
            <div className="mt-6 grid gap-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} height="2.6rem" />
              ))}
            </div>
          </div>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="mx-auto max-w-[1180px] px-5 py-6 max-md:px-4 max-md:pb-24">
        <div className="mb-4 flex flex-wrap items-center gap-2 text-[0.8rem]">
          <Link
            to="/"
            className="inline-flex min-h-9 items-center gap-1 py-1 font-semibold text-secondary no-underline hover:text-ink"
          >
            <ChevronLeft className="h-4 w-4" /> Beranda
          </Link>
          <span className="text-muted" aria-hidden="true">
            /
          </span>
          <Link to="/paket" className="inline-flex min-h-9 items-center py-1 font-semibold text-secondary no-underline hover:text-ink">
            Paket Rakitan
          </Link>
          <span className="text-muted" aria-hidden="true">
            /
          </span>
          <span className="truncate font-bold text-ink">{pkg.name}</span>
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-[1fr_340px]">
          <div className="grid gap-5">
            <section className="overflow-hidden rounded-[28px] border border-border bg-surface">
              <div className="relative aspect-[21/9] max-h-[280px] w-full overflow-hidden bg-subtle max-md:aspect-[16/9]">
                {pkg.image ? (
                  <img src={pkg.image} alt={pkg.name} className="h-full w-full object-contain p-4 mix-blend-multiply" />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted" aria-hidden="true">
                    <Package className="h-12 w-12" strokeWidth={1.3} />
                    <span className="text-[0.68rem] font-extrabold uppercase tracking-[0.18em]">Paket rakitan</span>
                  </div>
                )}
                {pkg.tag && (
                  <span className="absolute left-4 top-4">
                    <Badge variant="secondary">{TAG_LABEL[pkg.tag] || pkg.tag}</Badge>
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-start justify-between gap-3 px-6 py-5 max-md:px-4">
                <div className="min-w-0">
                  <p className="m-0 text-[0.66rem] font-extrabold uppercase tracking-[0.16em] text-primary">Paket rakitan</p>
                  <h1 className="m-0 mt-2 text-[1.55rem] font-extrabold leading-tight tracking-[-0.02em] text-ink max-md:text-[1.25rem]">
                    {pkg.name}
                  </h1>
                  <p className="m-0 mt-2 text-[0.85rem] text-secondary">
                    {packageComponentCount(pkg)} komponen ·{' '}
                    <span className={stock > 0 ? 'font-bold text-success' : 'font-bold text-danger'}>
                      {stock > 0 ? `stok ${stock}` : 'stok habis'}
                    </span>
                  </p>
                </div>
              </div>
            </section>

            <section className="overflow-hidden rounded-[28px] border border-border bg-surface">
              <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-4">
                <h2 className="m-0 flex items-center gap-2 text-[0.85rem] font-extrabold uppercase tracking-[0.1em] text-secondary">
                  <Package className="h-4 w-4 text-primary" /> Isi Paket
                </h2>
                <span className="rounded-full bg-subtle px-3 py-1 text-[0.74rem] font-bold text-secondary">
                  {components.length} item
                </span>
              </div>

              <ul className="m-0 grid list-none divide-y divide-border p-0">
                {components.map((item) => {
                  const product = item.product;
                  if (!product) return null;
                  const productId = product._id || product.id;
                  const qty = Math.max(1, Number(item.qty) || 1);
                  const unit = effectivePrice(product);

                  return (
                    <li
                      key={item._id || `${productId}-${item.product_id}`}
                      className="grid gap-3 px-5 py-3 sm:grid-cols-[36px_minmax(0,1fr)_auto] sm:items-center max-md:px-4"
                    >
                      <span className="hidden size-9 overflow-hidden rounded-lg sm:block">
                        <CategoryArt category={product.category} compact />
                      </span>
                      <div className="min-w-0">
                        <span className="block text-[0.66rem] font-extrabold uppercase tracking-[0.08em] text-primary">
                          {categoryLabel(product.category)}
                        </span>
                        <Link
                          to={`/produk/${productId}`}
                          state={{ from: `/paket/${id}` }}
                          className="line-clamp-2 py-0.5 font-semibold text-ink no-underline hover:text-primary sm:line-clamp-1"
                          title={product.name}
                        >
                          {product.name}
                        </Link>
                        <span className="text-[0.78rem] text-muted">{product.brand}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                        <Badge variant={Number(product.stock) < 5 ? 'destructive' : 'secondary'} className="tabular-nums">
                          stok {product.stock ?? 0}
                        </Badge>
                        <strong className="whitespace-nowrap tabular-nums text-[0.88rem] text-ink">{formatIDR(unit * qty)}</strong>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>

          <aside className="rounded-[28px] border border-border bg-surface p-5 lg:sticky lg:top-[76px]">
            <p className="m-0 text-[0.68rem] font-bold uppercase tracking-[0.1em] text-muted">Total paket</p>
            <p className="m-0 mt-1 text-[1.65rem] font-extrabold leading-tight tracking-[-0.02em] text-ink">
              {formatIDR(pkg.total_price)}
            </p>

            <p className="m-0 mt-2 text-[0.78rem] text-secondary">Stok paket mengikuti komponen dengan stok terkecil.</p>

            {missingMain.length > 0 && (
              <p className="mt-3 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-[0.78rem] font-semibold text-warning">
                Slot belum lengkap: {missingMain.map(categoryLabel).join(', ')}
              </p>
            )}

            {addError && (
              <p className="mt-3 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-[0.8rem] font-semibold text-danger">
                {addError}
              </p>
            )}

            <div className="mt-4 grid gap-2">
              <button
                className={btnClasses('primary', null, 'justify-center gap-2')}
                onClick={addToCart}
                disabled={adding || stock === 0}
              >
                <ShoppingCart className="h-4 w-4" />
                {adding ? 'Menambahkan…' : stock === 0 ? 'Stok Habis' : 'Masukkan ke Keranjang'}
              </button>

              <button
                className={btnClasses('secondary', null, 'justify-center gap-2')}
                onClick={() => navigate(`/builder?package=${pkg._id || pkg.id}`)}
                disabled={stock === 0}
              >
                <Sparkles className="h-4 w-4" /> Muat ke Builder
              </button>

              <Link
                to="/paket"
                className="mt-1 inline-flex min-h-9 items-center justify-center py-1 text-center text-[0.8rem] font-semibold text-secondary no-underline hover:text-ink"
              >
                Lihat paket lain
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </Shell>
  );
}
