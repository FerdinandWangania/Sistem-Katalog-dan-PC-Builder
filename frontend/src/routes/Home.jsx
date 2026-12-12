import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Check,
  Cpu,
  HardDrive,
  MemoryStick,
  Gpu,
  Package,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { addToCart } from '../lib/cart.js';
import { get as getData } from '../lib/data.js';
import { categoryLabel, formatIDR, isExternal, promoLink } from '../lib/catalog.js';
import { ProductCard } from '../components/ProductCard.jsx';
import { SearchBar } from '../components/SearchBar.jsx';
import { EmptyState, ErrorState, Skeleton } from '../components/States.jsx';
import { Shell } from '../components/Layout.jsx';
import { ToastProvider, useToast } from '../components/Toast.jsx';
import { btnClasses } from '../components/Button.jsx';

const QUICK_CATEGORIES = [
  { slug: 'cpu', label: 'Processor', icon: Cpu },
  { slug: 'motherboard', label: 'Motherboard', icon: Boxes },
  { slug: 'gpu', label: 'Graphics Card', icon: Gpu },
  { slug: 'ram', label: 'Memory', icon: MemoryStick },
  { slug: 'ssd', label: 'Storage', icon: HardDrive },
];

function Hero({ promos, totalLabel = '3.800+' }) {
  const promo = promos?.length ? promos[0] : null;

  if (promo) {
    const href = promoLink(promo);
    const inner = promo.banner_image ? (
      <img src={promo.banner_image} alt={promo.title || 'Promo'} className="block aspect-[3/1] w-full rounded-[28px] object-cover max-md:aspect-[16/10]" />
    ) : (
      <div className="rounded-[28px] bg-gradient-to-br from-primary-deep via-primary to-primary px-8 py-12 text-surface">
        <p className="m-0 text-[0.72rem] font-extrabold uppercase tracking-[0.24em] text-surface">Promo</p>
        <h1 className="mb-2 mt-3 text-[2.4rem] leading-[1.05] tracking-[-0.02em] text-surface">{promo.title || 'Promo Spesial'}</h1>
        <p className="m-0 text-[0.95rem] text-surface">
          {promo.discount_percentage ? `Diskon hingga ${promo.discount_percentage}%` : 'Penawaran terbatas.'}
        </p>
      </div>
    );
    return isExternal(href) ? (
      <a className="block rounded-[28px] no-underline" href={href} target="_blank" rel="noreferrer">
        {inner}
      </a>
    ) : (
      <Link className="block rounded-[28px] no-underline" to={href}>
        {inner}
      </Link>
    );
  }

  return (
    <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-primary-deep via-primary to-primary text-surface max-md:rounded-[22px]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.12]"
        style={{
          backgroundImage:
            'linear-gradient(to right, var(--color-surface) 1px, transparent 1px), linear-gradient(to bottom, var(--color-surface) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
        }}
      />
      <div className="relative grid gap-10 px-10 py-11 md:grid-cols-[1.35fr_0.85fr] md:items-end max-md:gap-7 max-md:px-5 max-md:py-8">
        <div>
          <p className="m-0 inline-flex items-center gap-2 rounded-full border border-white/30 px-3 py-1 text-[0.68rem] font-extrabold uppercase tracking-[0.22em] text-surface">
            <Sparkles className="h-3.5 w-3.5" /> BuildWise PC Builder
          </p>
          <h1 className="mb-3 mt-5 max-w-[15ch] text-[2.8rem] font-extrabold leading-[0.98] tracking-[-0.03em] text-surface max-md:text-[2rem]">
            Rakit PC impianmu, tanpa salah komponen.
          </h1>
          <p className="m-0 max-w-[46ch] text-[0.98rem] leading-relaxed text-surface">
            Katalog hardware lengkap dengan cek kompatibilitas otomatis — dari socket, daya, sampai ukuran casing.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3 max-md:flex-col max-md:items-stretch">
            <Link
              to="/builder"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-surface px-6 py-3 text-[0.82rem] font-bold uppercase tracking-[0.08em] text-primary no-underline transition-colors hover:bg-surface/90"
            >
              Mulai merakit <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/katalog"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-white/30 px-6 py-3 text-[0.82rem] font-bold uppercase tracking-[0.08em] text-surface no-underline transition-colors hover:bg-white/10 max-md:text-center"
            >
              Lihat katalog
            </Link>
          </div>
        </div>
        <ul className="m-0 grid list-none grid-cols-2 gap-x-6 gap-y-4 border-t border-white/20 pt-6 md:border-l md:border-t-0 md:pl-8 md:pt-0 max-md:pt-5">
          {[
            { value: totalLabel, label: 'Komponen siap rakit' },
            { value: '45', label: 'Kategori produk' },
            { value: 'Aktif', label: 'Cek kompatibilitas' },
            { value: '1 hari', label: 'Rakitan selesai' },
          ].map((item) => (
            <li key={item.label}>
              <span className="block text-[1.35rem] font-extrabold leading-none tracking-[-0.02em] text-surface">{item.value}</span>
              <span className="mt-1 block text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-surface">
                {item.label}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function QuickCategories() {
  return (
    <nav aria-label="Kategori populer" className="mt-6">
      <ul className="m-0 grid list-none grid-cols-5 gap-3 p-0 max-md:flex max-md:gap-2 max-md:overflow-x-auto max-md:pb-1">
        {QUICK_CATEGORIES.map(({ slug, label, icon: Icon }) => (
          <li key={slug} className="max-md:shrink-0">
            <Link
              to={`/katalog?category=${slug}`}
              className="flex min-h-[76px] flex-col justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 no-underline transition-colors hover:border-primary max-md:min-w-[8.5rem]"
            >
              <Icon className="h-5 w-5 text-primary" strokeWidth={1.75} />
              <span className="text-[0.8rem] font-bold text-ink">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function packageSpecs(pkg) {
  const items = pkg.items || [];
  const names = new Map(
    items.map((it) => [
      String(it.product?._id || it.product?.id || it.product_id),
      it.product?.name || it.product_id,
    ]),
  );
  const highlights = Array.isArray(pkg.highlights) ? pkg.highlights : [];
  const picked = highlights.map((id) => names.get(String(id))).filter(Boolean);

  return (picked.length > 0 ? picked : items.map((it) => it.product?.name || it.product_id))
    .filter(Boolean)
    .slice(0, 3);
}

// ---------- Mobile-only blocks (reference: mobile-first homepage structure) ----------

const RECENT_KEY = 'bw_recent_search';
const WISH_KEY = 'bw_wishlist';

function loadList(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || '[]');
  } catch {
    return [];
  }
}

function SectionHeading({ children, action }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4 border-b border-border pb-3">
      <h2 className="relative m-0 text-[1.1rem] font-extrabold uppercase leading-none tracking-[0.12em] text-ink after:absolute after:-bottom-[13px] after:left-0 after:h-[3px] after:w-12 after:rounded-sm after:bg-primary max-md:text-[0.95rem]">
        {children}
      </h2>
      {action}
    </div>
  );
}

function MobileFeatured({ products, wishlist, onWish }) {
  if (!products?.length) return null;
  // No own heading: reuses the PRODUK POPULER heading + chips above (one section).
  return (
    <div className="hidden max-md:block">
      <div className="mt-4 grid grid-cols-2 gap-3">
        {products.slice(0, 8).map((p) => {
          const id = p._id || p.id;
          return (
            <ProductCard
              key={id}
              product={p}
              wishlisted={wishlist.includes(id)}
              onWish={onWish}
              minimal
            />
          );
        })}
      </div>
    </div>
  );
}

function HomeInner() {
  const toast = useToast();
  const [promos, setPromos] = useState(null);
  const [products, setProducts] = useState(null);
  const [packages, setPackages] = useState(null);
  const [error, setError] = useState(null);
  const [totalProducts, setTotalProducts] = useState(0);
  const [wishlist, setWishlist] = useState(loadList(WISH_KEY));
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState('');
  const [recent, setRecent] = useState(loadList(RECENT_KEY));
  const submitSearch = (value) => {
    const v = (value ?? searchInput).trim();
    if (!v) return;
    const next = [v, ...recent.filter((r) => r !== v)].slice(0, 5);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // abaikan bila storage tidak tersedia
    }
    navigate(`/katalog?q=${encodeURIComponent(v)}`);
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [promoRes, packRes, prodRes, gpuRes, cpuRes] = await Promise.all([
          getData('/promotions'),
          getData('/packages'),
          getData('/products'),
          getData('/products', { query: { category: 'gpu', per_page: 4, sort: 'price_desc' } }),
          getData('/products', { query: { category: 'cpu', per_page: 4, sort: 'price_desc' } }),
        ]);
        if (!alive) return;
        const base = prodRes.data || [];
        const gpu = gpuRes.data || [];
        const cpu = cpuRes.data || [];
        // Sorotan beranda: campuran CPU + GPU flagship, bukan SKU aksesori teratas.
        const mix = [];
        for (let i = 0; i < 4; i += 1) {
          if (cpu[i]) mix.push(cpu[i]);
          if (gpu[i]) mix.push(gpu[i]);
        }
        setPromos(promoRes.data || []);
        setPackages(packRes.data || []);
        setProducts(mix.length > 0 ? mix.slice(0, 8) : base);
        setTotalProducts(Number(prodRes.meta?.total) || base.length);
      } catch (e) {
        if (alive) setError(e);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const addProduct = async (product) => {
    try {
      await addToCart({ product_id: product._id || product.id, qty: 1, source_type: 'catalog' });
      toast.success(`${product.name} masuk keranjang.`);
    } catch (e) {
      toast.error(e.message || 'Gagal menambah ke keranjang.');
    }
  };

  const toggleWish = (id) => {
    const next = wishlist.includes(id) ? wishlist.filter((w) => w !== id) : [...wishlist, id];
    setWishlist(next);
    try {
      localStorage.setItem(WISH_KEY, JSON.stringify(next));
    } catch {
      // abaikan bila storage tidak tersedia
    }
  };

  const loading = promos === null || products === null || packages === null;
  const popular = (products || []).slice(0, 8);
  const totalLabel = totalProducts
    ? `${(Math.floor(totalProducts / 100) * 100).toLocaleString('id-ID')}+`
    : '3.800+';

  return (
    <div className="mx-auto max-w-[1200px] p-6 max-md:p-4 max-md:pb-24">
      {/* Mobile-first blocks (hidden on desktop) */}
      <div className="mb-5 hidden max-md:block">
        <SearchBar
          value={searchInput}
          onChange={setSearchInput}
          onSubmit={submitSearch}
          onFilterClick={() => navigate('/katalog')}
          recent={recent}
          onRecentSelect={submitSearch}
        />
      </div>
      {error ? (
        <ErrorState message={error.message} onRetry={() => window.location.reload()} />
      ) : loading ? (
        <Skeleton height="320px" />
      ) : (
        <Hero promos={promos} totalLabel={totalLabel} />
      )}

      <QuickCategories />

      <section className="my-12 max-md:my-8">
        <SectionHeading
          action={
            <Link
              to="/paket"
              className="inline-flex items-center gap-1 text-[0.78rem] font-bold uppercase tracking-[0.06em] text-primary no-underline hover:underline max-md:hidden"
            >
              Semua paket <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          Rekomendasi PC Rakitan
        </SectionHeading>
        {packages === null ? (
          <Skeleton height="160px" />
        ) : packages.length === 0 ? (
          <EmptyState title="Belum ada paket rakitan" />
        ) : (
          <div className="grid max-w-[1080px] grid-cols-3 gap-4 max-[900px]:flex max-[900px]:snap-x max-[900px]:gap-3 max-[900px]:overflow-x-auto max-[900px]:overscroll-x-contain max-[900px]:touch-pan-x max-[900px]:pb-2 max-md:-mx-4 max-md:max-w-none max-md:px-4">
            {packages.slice(0, 3).map((pkg) => {
              const img = pkg.image || pkg.items?.[0]?.product?.image;
              const specs = packageSpecs(pkg);
              return (
                <div
                  key={pkg._id || pkg.id}
                  className="flex flex-col overflow-hidden rounded-[20px] border border-border bg-surface transition-colors hover:border-primary max-[900px]:flex-[0_0_16rem] max-[900px]:snap-start"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-subtle">
                    {img ? (
                      <img src={img} alt={pkg.name} loading="lazy" className="h-full w-full object-contain mix-blend-multiply" />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted" aria-hidden="true">
                        <Package className="h-9 w-9" strokeWidth={1.4} />
                        <span className="text-[0.68rem] font-extrabold uppercase tracking-[0.16em]">
                          {pkg.tag ? categoryLabel(pkg.tag) : 'Paket rakitan'}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-2 px-4 pb-4 pt-3">
                    <div className="flex items-center gap-1.5 text-[0.66rem] font-extrabold uppercase tracking-[0.1em] text-primary">
                      <Wrench className="h-3.5 w-3.5" /> Paket rakitan
                    </div>
                    <Link to={`/paket/${pkg._id || pkg.id}`} className="text-[0.98rem] font-bold leading-snug text-ink no-underline hover:text-primary">
                      {pkg.name}
                    </Link>
                    <strong className="text-[1.05rem] font-extrabold tracking-[-0.01em] text-ink">
                      {formatIDR(pkg.total_price)}
                    </strong>
                    <ul className="m-0 mt-1 list-none space-y-1 p-0 text-[0.78rem] text-secondary">
                      {specs.map((s) => (
                        <li key={s} className="flex items-start gap-1.5">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                          <span className="line-clamp-1">{s}</span>
                        </li>
                      ))}
                    </ul>
                    <Link
                      to={`/paket/${pkg._id || pkg.id}`}
                      className="mt-auto inline-flex items-center gap-1 pt-2 text-[0.74rem] font-extrabold uppercase tracking-[0.08em] text-ink no-underline hover:text-primary"
                    >
                      Lihat detail <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="my-12 max-md:my-8">
        <SectionHeading
          action={
            <Link
              to="/katalog"
              className="inline-flex items-center gap-1 text-[0.78rem] font-bold uppercase tracking-[0.06em] text-primary no-underline hover:underline max-md:hidden"
            >
              Lihat semua produk <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          Produk Populer
        </SectionHeading>
        {!loading && !error && (
          <MobileFeatured products={popular} wishlist={wishlist} onWish={toggleWish} />
        )}
        <div className="max-md:hidden">
          {loading ? (
            <Skeleton height="240px" />
          ) : popular.length === 0 ? (
            <EmptyState title="Belum ada produk di kategori ini" />
          ) : (
            <div className="grid grid-cols-4 gap-4 max-[900px]:grid-cols-2 max-md:gap-3">
              {popular.map((p) => (
                <div key={p._id || p.id} className="h-full">
                  <ProductCard product={p} onAdd={addProduct} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="rounded-[24px] border border-border bg-surface px-8 py-7 max-md:px-5 max-md:py-6">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-start gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-subtle text-primary">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h3 className="m-0 text-[0.95rem] font-extrabold text-ink">Belum yakin dengan rakitanmu?</h3>
              <p className="m-0 mt-1 text-[0.85rem] text-secondary">
                Cek kompatibilitas socket, daya, dan ukuran casing sebelum checkout.
              </p>
            </div>
          </div>
          <Link to="/builder" className={btnClasses('secondary', 'sm', 'capitalize')}>
            Buka PC Builder <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
}

export default function Home() {
  return (
    <Shell>
      <ToastProvider>
        <HomeInner />
      </ToastProvider>
    </Shell>
  );
}
