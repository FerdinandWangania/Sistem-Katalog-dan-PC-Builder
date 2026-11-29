import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Package, ShoppingCart, Sparkles } from 'lucide-react';
import { Shell } from '../components/Layout.jsx';
import { EmptyState, ErrorState, Skeleton } from '../components/States.jsx';
import { btnClasses } from '../components/Button.jsx';
import { Badge } from '@/components/ui/badge';
import { formatIDR } from '../lib/catalog.js';
import { addPackageToCart, getPackage, packageComponentCount, packageStock, TAG_LABEL } from '../lib/packages.js';

const CATEGORY_LABEL = {
  cpu: 'CPU',
  motherboard: 'Motherboard',
  ram: 'RAM',
  ssd: 'SSD',
  gpu: 'GPU',
  case: 'Case',
  psu: 'PSU',
  harddisk: 'Harddisk',
  case_fan: 'Case Fan',
  thermal_paste: 'Thermal Paste',
  operating_system: 'Sistem Operasi',
  sound_card: 'Sound Card',
  network_card: 'Network Card',
  capture_card: 'Capture Card',
  mouse: 'Mouse',
  mousepad: 'Mousepad',
  keyboard: 'Keyboard',
  monitor: 'Monitor',
};

const MAIN_SLOTS = ['cpu', 'motherboard', 'ram', 'ssd', 'gpu', 'case', 'psu'];

function categoryLabel(slug) {
  return CATEGORY_LABEL[slug] || String(slug || '').replace(/_/g, ' ');
}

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
              <Link to="/paket" className={btnClasses('primary')}>Lihat Paket Lain</Link>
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
            <div className="mt-3"><Skeleton width="25%" height="1rem" /></div>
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
      <div className="mx-auto max-w-[1180px] px-5 py-6 max-md:px-4">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-[0.82rem]">
          <Link to="/" className="inline-flex items-center gap-1 font-semibold text-secondary no-underline">
            <ChevronLeft className="h-4 w-4" /> Beranda
          </Link>
          <span className="text-muted">/</span>
          <Link to="/paket" className="font-semibold text-secondary no-underline">Paket Rakitan</Link>
          <ChevronRight className="h-3.5 w-3.5 text-muted" />
          <span className="font-bold text-ink">{pkg.name}</span>
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-[1fr_340px]">
          <div className="grid gap-4">
            <section className="rounded-3xl border border-border bg-surface px-6 py-5 max-md:px-4">
              {pkg.image && (
                <img
                  src={pkg.image}
                  alt=""
                  className="mb-4 max-h-[320px] w-full rounded-2xl border border-border object-cover"
                />
              )}
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="m-0 text-[0.72rem] font-bold tracking-[0.06em] text-muted">PAKET RAKITAN</p>
                  <h1 className="m-0 mt-1 text-[1.45rem] font-extrabold text-ink max-md:text-[1.2rem]">{pkg.name}</h1>
                  <p className="m-0 mt-1 text-[0.85rem] text-secondary">
                    {packageComponentCount(pkg)} komponen · stok {stock > 0 ? stock : 'habis'}
                  </p>
                </div>
                {pkg.tag && <Badge variant="secondary">{TAG_LABEL[pkg.tag] || pkg.tag}</Badge>}
              </div>
            </section>

            <section className="overflow-hidden rounded-3xl border border-border bg-surface">
              <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
                <h2 className="m-0 flex items-center gap-2 text-[1rem] font-extrabold text-ink">
                  <Package className="h-4 w-4 text-primary" /> Isi Paket
                </h2>
                <span className="text-[0.78rem] text-secondary">{components.length} item</span>
              </div>

              <ul className="m-0 grid list-none divide-y divide-border p-0">
                {components.map((item) => {
                  const product = item.product;
                  if (!product) return null;
                  const productId = product._id || product.id;

                  return (
                    <li key={item._id || `${productId}-${item.product_id}`} className="grid gap-2 px-4 py-3 sm:grid-cols-[140px_1fr_auto] sm:items-center">
                      <span className="text-[0.72rem] font-bold tracking-[0.04em] text-muted uppercase">
                        {categoryLabel(product.category)}
                      </span>

                      <div className="min-w-0">
                        <Link to={`/produk/${productId}`} className="block truncate font-semibold text-ink no-underline hover:text-primary" title={product.name}>
                          {product.name}
                        </Link>
                        <span className="text-[0.78rem] text-secondary">{product.brand}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                        <Badge variant={Number(product.stock) < 5 ? 'destructive' : 'secondary'} className="tabular-nums">
                          stok {product.stock ?? 0}
                        </Badge>
                        <span className="text-[0.78rem] text-secondary tabular-nums">
                          {Math.max(1, Number(item.qty) || 1)} × {formatIDR(product.discount_price > 0 ? product.discount_price : product.price)}
                        </span>
                        <strong className="whitespace-nowrap text-[0.88rem] tabular-nums">
                          {formatIDR((product.discount_price > 0 ? product.discount_price : product.price) * Math.max(1, Number(item.qty) || 1))}
                        </strong>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>

          <aside className="rounded-3xl border border-border bg-surface p-5 lg:sticky lg:top-4">
            <p className="m-0 text-[0.78rem] text-secondary">Total Paket</p>
            <p className="m-0 mt-1 text-[1.5rem] font-extrabold text-ink">{formatIDR(pkg.total_price)}</p>

            <p className="m-0 mt-1 text-[0.8rem] text-secondary">
              Stok paket mengikuti komponen dengan stok terkecil.
            </p>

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
                className={btnClasses('cta', null, 'justify-center')}
                onClick={addToCart}
                disabled={adding || stock === 0}
              >
                <ShoppingCart className="h-4 w-4" />
                {adding ? 'Menambahkan…' : stock === 0 ? 'Stok Habis' : 'Masukkan ke Keranjang'}
              </button>

              <button
                className={btnClasses('secondary', null, 'justify-center')}
                onClick={() => navigate(`/builder?package=${pkg._id || pkg.id}`)}
                disabled={stock === 0}
              >
                <Sparkles className="h-4 w-4" /> Muat ke Builder
              </button>

              <Link to="/paket" className="mt-1 text-center text-[0.8rem] font-semibold text-secondary no-underline">
                Lihat paket lain
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </Shell>
  );
}
