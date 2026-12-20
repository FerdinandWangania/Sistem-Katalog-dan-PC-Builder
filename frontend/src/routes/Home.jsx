import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Box,
  Check,
  CircuitBoard,
  Cpu,
  Fan,
  Gpu,
  HardDrive,
  Headset,
  MemoryStick,
  Package,
  Plug,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { addToCart } from '../lib/cart.js';
import { get as getData } from '../lib/data.js';
import { categoryLabel, formatIDR, isExternal, promoLink } from '../lib/catalog.js';
import { BrandLogo } from '../components/BrandLogo.jsx';
import { ProductCard } from '../components/ProductCard.jsx';
import { VantaNetBackdrop } from '../components/VantaNetBackdrop.jsx';
import { SearchBar } from '../components/SearchBar.jsx';
import { EmptyState, ErrorState, Skeleton } from '../components/States.jsx';
import { Shell } from '../components/Layout.jsx';
import { ToastProvider, useToast } from '../components/Toast.jsx';
import { DEFAULT_STORE_SETTINGS } from '../lib/settings.js';

const HOME_CATEGORIES = [
  { slug: 'cpu', label: 'Processor', icon: Cpu },
  { slug: 'motherboard', label: 'Motherboard', icon: CircuitBoard },
  { slug: 'gpu', label: 'Graphics Card', icon: Gpu },
  { slug: 'ram', label: 'Memory', icon: MemoryStick },
  { slug: 'ssd', label: 'Storage', icon: HardDrive },
  { slug: 'psu', label: 'Power Supply', icon: Plug },
  { slug: 'case', label: 'Case', icon: Box },
  { slug: 'cooler', label: 'Cooler', icon: Fan },
];

const PRODUCT_TABS = [
  { key: 'unggulan', label: 'Unggulan' },
  { key: 'diskon', label: 'Diskon' },
  { key: 'termurah', label: 'Termurah' },
];

const TAB_QUERY = {
  diskon: { sort: 'discount_desc', per_page: 8 },
  termurah: { sort: 'price_asc', per_page: 8 },
};

const PROMO_INTERVAL_MS = 5000;

function promoNote(promo) {
  return promo.discount_percentage ? `Diskon hingga ${promo.discount_percentage}%` : 'Penawaran terbatas.';
}

function PromoCarousel({ promos }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event) => setReducedMotion(event.matches);
    media.addEventListener?.('change', onChange);
    return () => media.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    if (index >= promos.length) setIndex(0);
  }, [index, promos.length]);

  useEffect(() => {
    if (reducedMotion || paused || promos.length < 2) return undefined;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % promos.length);
    }, PROMO_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [paused, promos.length, reducedMotion]);

  const activeIndex = Math.min(index, promos.length - 1);

  return (
    <div
      className="relative aspect-square w-full overflow-hidden bg-ink"
      role="region"
      aria-roledescription="carousel"
      aria-label="Promo aktif"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
      }}
    >
      <div className="grid h-full">
        {promos.map((promo, position) => {
          const active = position === activeIndex;
          const href = promoLink(promo);
          const external = isExternal(href);
          const slideClass = `col-start-1 row-start-1 block h-full w-full overflow-hidden rounded-[22px] no-underline transition-[opacity,transform] duration-500 ease-out focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary motion-reduce:transition-none ${
            active ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-1 opacity-0'
          }`;
          const inner = promo.banner_image ? (
            <img src={promo.banner_image} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full w-full flex-col gap-2 bg-surface p-5 text-left md:p-6">
              <span className="text-[0.66rem] font-extrabold uppercase tracking-[0.08em] text-secondary">Promo minggu ini</span>
              <span className="text-[1.02rem] font-extrabold leading-tight tracking-[-0.01em] text-ink md:text-[1.12rem]">
                {promo.title || 'Promo spesial'}
              </span>
              <span className="text-[0.82rem] leading-relaxed text-secondary">{promoNote(promo)}</span>
              <span className="mt-auto inline-flex items-center gap-1 pt-2 text-[0.74rem] font-extrabold uppercase tracking-[0.04em] text-ink underline decoration-primary/30 underline-offset-4">
                Lihat promo
              </span>
            </span>
          );
          const label = `Lihat promo: ${promo.title || 'Promo spesial'}`;
          const key = `${promo._id || promo.id || 'promo'}-${position}`;

          return external ? (
            <a
              key={key}
              href={href}
              target="_blank"
              rel="noreferrer"
              className={slideClass}
              aria-label={label}
              aria-hidden={!active}
              tabIndex={active ? undefined : -1}
            >
              {inner}
            </a>
          ) : (
            <Link
              key={key}
              to={href}
              className={slideClass}
              aria-label={label}
              aria-hidden={!active}
              tabIndex={active ? undefined : -1}
            >
              {inner}
            </Link>
          );
        })}
      </div>
      {promos.length > 1 && (
        <div className="absolute bottom-1.5 right-1.5 flex items-center rounded-full bg-ink/50 backdrop-blur-sm">
          {promos.map((promo, position) => {
            const active = position === activeIndex;
            return (
              <button
                key={`${promo._id || promo.id || 'promo'}-dot-${position}`}
                type="button"
                aria-label={`Tampilkan promo ${position + 1}: ${promo.title || 'Promo'}`}
                aria-current={active ? 'true' : undefined}
                onClick={() => setIndex(position)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span
                  aria-hidden="true"
                  className={`block h-1.5 rounded-full transition-all duration-300 motion-reduce:transition-none ${
                    active ? 'w-5 bg-primary' : 'w-1.5 bg-surface/70 hover:bg-surface'
                  }`}
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PromoCard({ promos }) {
  return (
    <div className="group overflow-hidden rounded-[22px] border border-border bg-ink transition-colors hover:border-primary focus-within:border-primary">
      <PromoCarousel promos={promos} />
    </div>
  );
}

function SideCard({ kicker, title, note, to, linkLabel, external = false, chips = [] }) {
  const className =
    'group flex h-full flex-col gap-2 rounded-[22px] border border-border bg-surface p-5 no-underline transition-colors hover:border-primary md:p-6';
  const inner = (
    <>
      <span className="text-[0.66rem] font-extrabold uppercase tracking-[0.08em] text-secondary">{kicker}</span>
      <span className="text-[1.02rem] font-extrabold leading-tight tracking-[-0.01em] text-ink md:text-[1.12rem]">{title}</span>
      <span className="text-[0.82rem] leading-relaxed text-secondary">{note}</span>
      {chips.length > 0 && (
        <span className="flex flex-wrap gap-1.5 pt-1">
          {chips.map((chip) => (
            <span key={chip} className="rounded-full bg-subtle px-2.5 py-1 text-[0.68rem] font-semibold text-secondary">
              {chip}
            </span>
          ))}
        </span>
      )}
      <span className="mt-auto inline-flex items-center gap-1 pt-2 text-[0.74rem] font-extrabold uppercase tracking-[0.04em] text-ink underline decoration-primary/30 underline-offset-4 transition-colors group-hover:text-primary group-hover:decoration-primary">
        {linkLabel}
      </span>
    </>
  );

  if (external) {
    return (
      <a href={to} target="_blank" rel="noreferrer" className={className}>
        {inner}
      </a>
    );
  }

  return (
    <Link to={to} className={className}>
      {inner}
    </Link>
  );
}

function Hero({ promos = [], totalLabel, totalCategories }) {
  const activePromos = promos.filter(Boolean);

  return (
    <section className="grid gap-4 md:grid-cols-[1.5fr_1fr]">
      <div className="relative overflow-hidden rounded-[28px] bg-ink text-surface ring-1 ring-inset ring-white/10 max-md:rounded-[22px]">
        <VantaNetBackdrop />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_100%_at_82%_8%,var(--color-primary),transparent_65%)] opacity-25" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink/80 via-ink/25 to-transparent max-md:from-ink/90 max-md:via-ink/45" />
        <div className="relative px-8 py-9 max-md:px-5 max-md:py-7 md:px-10 md:py-10">
          <BrandLogo variant="full" alt="BuildWise" className="mb-5 h-8 w-auto max-md:h-7" />
          <h1 className="m-0 mb-3 max-w-[16ch] text-[2.45rem] font-extrabold leading-[1.0] tracking-[-0.03em] text-surface max-md:text-[1.95rem]">
            Rakit PC impianmu, tanpa salah komponen.
          </h1>
          <p className="m-0 max-w-[46ch] text-[0.95rem] leading-relaxed text-surface">
            Katalog hardware lengkap dengan cek kompatibilitas otomatis, dari socket, daya, sampai ukuran casing.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3 max-md:flex-col max-md:items-stretch">
            <Link
              to="/builder"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-surface px-6 py-3 text-[0.8rem] font-bold uppercase tracking-[0.04em] text-primary no-underline transition-colors hover:bg-surface/90"
            >
              Mulai merakit
            </Link>
            <Link
              to="/katalog"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/30 px-6 py-3 text-[0.8rem] font-bold uppercase tracking-[0.04em] text-surface no-underline transition-colors hover:bg-white/10 max-md:text-center"
            >
              Lihat katalog
            </Link>
          </div>
          <ul className="m-0 mt-7 hidden list-none grid-cols-2 gap-x-6 gap-y-4 border-t border-white/20 p-0 pt-5 sm:grid sm:grid-cols-3">
            {[
              { value: totalLabel, label: 'Komponen siap rakit' },
              { value: String(totalCategories), label: 'Kategori produk' },
              { value: 'Aktif', label: 'Cek kompatibilitas' },
            ].map((item) => (
              <li key={item.label}>
                <span className="block text-[1.2rem] font-extrabold leading-none tracking-[-0.02em] text-surface">{item.value}</span>
                <span className="mt-1 block text-[0.66rem] font-semibold uppercase tracking-[0.06em] text-surface">
                  {item.label}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="hidden gap-4 md:flex md:flex-col">
        {activePromos.length > 0 ? (
          <PromoCard promos={activePromos} />
        ) : (
          <>
            <SideCard
              kicker="Paket rakitan"
              title="Rakitan siap pakai"
              note="Pilih sesuai kebutuhan dan budget, tanpa perlu rakit sendiri."
              to="/paket"
              linkLabel="Lihat paket"
              chips={['Gaming', 'Workstation', 'Office']}
            />
            <div className="flex-1">
              <SideCard
                kicker="PC Builder"
                title="Bingung pilih komponen?"
                note="Cek socket, daya, dan ukuran casing otomatis sebelum checkout."
                to="/builder"
                linkLabel="Buka PC Builder"
                chips={['Socket', 'Daya', 'Casing']}
              />
            </div>
          </>
        )}
      </div>

      {activePromos.length > 0 && (
        <div className="md:hidden">
          <PromoCard promos={activePromos} />
        </div>
      )}
    </section>
  );
}

function QuickCategories() {
  return (
    <nav aria-label="Kategori populer">
      <ul className="m-0 grid list-none grid-cols-4 gap-2 p-0 lg:grid-cols-8">
        {HOME_CATEGORIES.map(({ slug, label, icon: Icon }) => (
          <li key={slug}>
            <Link
              to={`/katalog?category=${slug}`}
              className="group flex min-h-[84px] flex-col justify-between gap-3 rounded-2xl border border-border bg-surface px-3 py-3 no-underline transition-colors hover:border-primary"
            >
              <Icon className="h-5 w-5 text-secondary transition-colors group-hover:text-primary" strokeWidth={1.75} />
              <span className="text-[0.75rem] font-bold leading-tight text-ink max-md:text-[0.72rem]">{label}</span>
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
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-3 gap-y-4 border-b border-border pb-3 max-md:gap-y-5">
      <h2 className="relative m-0 text-[1.1rem] font-extrabold uppercase leading-none tracking-[0.04em] text-ink after:absolute after:-bottom-[13px] after:left-0 after:h-[3px] after:w-12 after:rounded-sm after:bg-primary max-md:text-[0.95rem]">
        {children}
      </h2>
      {action}
    </div>
  );
}

function MobileFeatured({ products, wishlist, onWish }) {
  if (!products?.length) return null;
  // No own heading: reuses the produk pilihan heading + tabs above (one section).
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
  const [totalCategories, setTotalCategories] = useState(0);
  const [wishlist, setWishlist] = useState(loadList(WISH_KEY));
  const [productTab, setProductTab] = useState('unggulan');
  const [tabCache, setTabCache] = useState({});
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
        const [promoRes, packRes, prodRes, catRes, gpuRes, cpuRes] = await Promise.all([
          getData('/promotions'),
          getData('/packages'),
          getData('/products'),
          getData('/categories'),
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
        setTotalCategories((catRes.data || []).length);
      } catch (e) {
        if (alive) setError(e);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (productTab === 'unggulan' || tabCache[productTab] !== undefined) return undefined;
    let alive = true;
    getData('/products', { query: TAB_QUERY[productTab] })
      .then((res) => {
        if (!alive) return;
        setTabCache((prev) => ({ ...prev, [productTab]: res.data || [] }));
      })
      .catch(() => {
        if (!alive) return;
        setTabCache((prev) => ({ ...prev, [productTab]: [] }));
        toast.error('Gagal memuat produk pilihan.');
      });
    return () => {
      alive = false;
    };
  }, [productTab, tabCache, toast]);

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
  const displayProducts = productTab === 'unggulan' ? popular : tabCache[productTab] || [];
  const productsLoading = loading || (productTab !== 'unggulan' && tabCache[productTab] === undefined);
  const totalLabel = totalProducts
    ? `${(Math.floor(totalProducts / 100) * 100).toLocaleString('id-ID')}+`
    : '3.800+';
  const activePromos = promos || [];
  const trustItems = [
    { icon: Cpu, label: 'Cek kompatibilitas', note: 'Socket, daya, casing', to: '/builder' },
    { icon: Package, label: 'Paket rakitan', note: 'Siap pilih dan beli', to: '/paket' },
    { icon: ShieldCheck, label: 'Katalog lengkap', note: `${totalLabel} komponen`, to: '/katalog' },
    { icon: Headset, label: 'Bantuan', note: DEFAULT_STORE_SETTINGS.store_email, href: `mailto:${DEFAULT_STORE_SETTINGS.store_email}` },
  ];

  return (
    <>
      <div className="mx-auto max-w-[1200px] p-6 max-md:p-4 max-md:pb-24">
        {/* Search di bawah navbar untuk mobile dan tablet. */}
        <div className="mb-5 lg:hidden">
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
          <Skeleton height="320px" label="Memuat beranda" />
        ) : (
          <Hero promos={activePromos} totalLabel={totalLabel} totalCategories={totalCategories} />
        )}

        <div className="mt-6">
          <div className="mb-3 hidden lg:block">
            <SearchBar
              value={searchInput}
              onChange={setSearchInput}
              onSubmit={submitSearch}
              placeholder="komponen, merek, atau kategori…"
              className="w-full"
              recent={[]}
            />
          </div>
          <QuickCategories />
        </div>

        <section className="my-12 max-md:my-8">
          <SectionHeading
            action={
              <Link
                to="/paket"
                className="inline-flex min-h-11 items-center gap-1 text-[0.78rem] font-bold uppercase tracking-[0.03em] text-ink no-underline hover:text-primary hover:underline max-md:hidden"
              >
                Semua paket
              </Link>
            }
          >
            Rekomendasi PC Rakitan
          </SectionHeading>
          {packages === null ? (
            <Skeleton height="160px" label="Memuat paket rakitan" />
          ) : packages.length === 0 ? (
            <EmptyState
              title="Belum ada paket rakitan"
              description="Paket sedang disiapkan. Sementara itu, pilih komponen satu per satu di katalog."
            >
              <Link to="/katalog" className="inline-flex min-h-11 items-center font-bold text-ink underline decoration-primary/40 underline-offset-4 hover:text-primary">
                Lihat katalog
              </Link>
            </EmptyState>
          ) : (
            <div className="grid max-w-[1080px] grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
              {packages.slice(0, 3).map((pkg) => {
                const img = pkg.image || pkg.items?.[0]?.product?.image;
                const specs = packageSpecs(pkg);
                return (
                  <div
                    key={pkg._id || pkg.id}
                    className="flex flex-col overflow-hidden rounded-[20px] border border-border bg-surface transition-colors hover:border-primary"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-subtle">
                      {img ? (
                        <img src={img} alt={pkg.name} loading="lazy" className="h-full w-full object-contain mix-blend-multiply" />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted" aria-hidden="true">
                          <Package className="h-8 w-8 max-md:h-6 max-md:w-6" strokeWidth={1.4} />
                          <span className="text-[0.64rem] font-extrabold uppercase tracking-[0.08em] max-md:text-[0.56rem]">
                            {pkg.tag ? categoryLabel(pkg.tag) : 'Paket rakitan'}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col gap-2 px-3 pb-3 pt-2.5 md:px-4 md:pb-4 md:pt-3">
                      <div className="flex items-center gap-1.5 text-[0.62rem] font-extrabold uppercase tracking-[0.05em] text-secondary md:text-[0.66rem]">
                        <Wrench className="h-3.5 w-3.5" /> Paket rakitan
                      </div>
                      <Link
                        to={`/paket/${pkg._id || pkg.id}`}
                        className="line-clamp-2 min-h-11 py-2 text-[0.86rem] font-bold leading-snug text-ink no-underline hover:text-primary md:text-[0.98rem]"
                      >
                        {pkg.name}
                      </Link>
                      <strong className="text-[0.95rem] font-extrabold tracking-[-0.01em] text-ink md:text-[1.05rem]">
                        {formatIDR(pkg.total_price)}
                      </strong>
                      <ul className="m-0 mt-1 hidden list-none space-y-1 p-0 text-[0.78rem] text-secondary md:block">
                        {specs.map((s) => (
                          <li key={s} className="flex items-start gap-1.5">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                            <span className="line-clamp-1">{s}</span>
                          </li>
                        ))}
                      </ul>
                      <Link
                        to={`/paket/${pkg._id || pkg.id}`}
                        className="mt-auto hidden min-h-11 items-center gap-1 pt-2 text-[0.74rem] font-extrabold uppercase tracking-[0.04em] text-ink no-underline hover:text-primary md:inline-flex"
                      >
                        Lihat detail
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section
          aria-label="Layanan BuildWise"
          className="rounded-[24px] border border-border bg-surface px-4 py-4 md:px-6 md:py-5"
        >
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-0 md:divide-x md:divide-border">
            {trustItems.map(({ icon: Icon, label, note, to, href }) => {
              const className =
                'group flex min-h-11 items-start gap-2.5 rounded-2xl bg-subtle p-3 no-underline transition-colors hover:bg-border/40 md:rounded-none md:bg-transparent md:px-4 md:py-1 md:first:pl-0 md:last:pr-0';
              const content = (
                <>
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-ink transition-colors group-hover:text-primary">
                    <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[0.84rem] font-extrabold leading-tight text-ink">{label}</span>
                    <span className="mt-0.5 block line-clamp-2 text-[0.72rem] leading-snug text-secondary">{note}</span>
                  </span>
                </>
              );
              return to ? (
                <Link key={label} to={to} className={className}>
                  {content}
                </Link>
              ) : (
                <a key={label} href={href} className={className}>
                  {content}
                </a>
              );
            })}
          </div>
        </section>

        <section className="my-12 max-md:my-8">
          <SectionHeading
            action={
              <div className="flex gap-1.5 overflow-x-auto pb-0.5 max-md:mt-1.5" role="group" aria-label="Pilih produk unggulan">
                {PRODUCT_TABS.map((tab) => {
                  const active = productTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setProductTab(tab.key)}
                      aria-pressed={active}
                      className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-3 text-[0.7rem] font-extrabold uppercase tracking-[0.03em] transition-colors ${
                        active
                          ? 'border-ink bg-ink text-surface'
                          : 'border-border bg-surface text-secondary hover:border-primary hover:text-ink'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            }
          >
            Komponen pilihan
          </SectionHeading>
          <p className="m-0 mb-5 mt-1 max-w-[62ch] text-[0.82rem] leading-relaxed text-secondary">
            Pilih komponen, lalu cek socket, daya, dan ukuran casing di PC Builder sebelum checkout.
          </p>
          {productsLoading ? (
            <Skeleton height="240px" label="Memuat komponen pilihan" />
          ) : displayProducts.length === 0 ? (
            <EmptyState
              title="Belum ada produk pada pilihan ini"
              description="Coba tab Unggulan, atau lihat semua komponen di katalog."
            >
              <Link to="/katalog" className="inline-flex min-h-11 items-center font-bold text-ink underline decoration-primary/40 underline-offset-4 hover:text-primary">
                Lihat semua komponen
              </Link>
            </EmptyState>
          ) : (
            <>
              <MobileFeatured products={displayProducts} wishlist={wishlist} onWish={toggleWish} />
              <div className="max-md:hidden">
                <div className="grid grid-cols-4 gap-4 max-[900px]:grid-cols-2">
                  {displayProducts.map((p) => (
                    <div key={p._id || p.id} className="h-full">
                      <ProductCard product={p} onAdd={addProduct} />
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </>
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
