import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  Check,
  CircuitBoard,
  CreditCard,
  Cpu,
  Fan,
  Gpu,
  HardDrive,
  Headset,
  MemoryStick,
  Package,
  Plug,
  ShieldCheck,
  Sparkles,
  Truck,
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

const HOME_CATEGORIES = [
  { slug: 'cpu', label: 'Processor', navLabel: 'CPU', icon: Cpu },
  { slug: 'motherboard', label: 'Motherboard', navLabel: 'Motherboard', icon: CircuitBoard },
  { slug: 'gpu', label: 'Graphics Card', navLabel: 'GPU', icon: Gpu },
  { slug: 'ram', label: 'Memory', navLabel: 'RAM', icon: MemoryStick },
  { slug: 'ssd', label: 'Storage', navLabel: 'SSD', icon: HardDrive },
  { slug: 'psu', label: 'Power Supply', navLabel: 'PSU', icon: Plug },
  { slug: 'case', label: 'Case', navLabel: 'Case', icon: Box },
  { slug: 'cooler', label: 'Cooler', navLabel: 'Cooler', icon: Fan },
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

const TRUST_ITEMS = [
  { icon: ShieldCheck, label: 'Garansi resmi' },
  { icon: Truck, label: 'Kirim aman' },
  { icon: CreditCard, label: 'Bayar fleksibel' },
  { icon: Headset, label: 'CS rakitan' },
];

function SideCard({ kicker, title, note, to, linkLabel, external = false, chips = [] }) {
  const className =
    'group flex h-full flex-col gap-2 rounded-[22px] border border-border bg-surface p-5 no-underline transition-colors hover:border-primary md:p-6';
  const inner = (
    <>
      <span className="text-[0.66rem] font-extrabold uppercase tracking-[0.16em] text-primary">{kicker}</span>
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
      <span className="mt-auto inline-flex items-center gap-1 pt-2 text-[0.74rem] font-extrabold uppercase tracking-[0.06em] text-primary">
        {linkLabel} <ArrowRight className="h-3.5 w-3.5" />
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

function Hero({ promo, totalLabel }) {
  const promoHref = promo ? promoLink(promo) : null;

  return (
    <section className="grid gap-4 md:grid-cols-[1.5fr_1fr]">
      <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-primary-deep via-primary to-primary text-surface max-md:rounded-[22px]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage:
              'linear-gradient(to right, var(--color-surface) 1px, transparent 1px), linear-gradient(to bottom, var(--color-surface) 1px, transparent 1px)',
            backgroundSize: '56px 56px',
          }}
        />
        <div className="relative px-8 py-9 max-md:px-5 max-md:py-7 md:px-10 md:py-10">
          <p className="m-0 inline-flex items-center gap-2 rounded-full border border-white/30 px-3 py-1 text-[0.66rem] font-extrabold uppercase tracking-[0.22em] text-surface">
            <Sparkles className="h-3.5 w-3.5" /> BuildWise PC Builder
          </p>
          <h1 className="mb-3 mt-5 max-w-[16ch] text-[2.45rem] font-extrabold leading-[1.0] tracking-[-0.03em] text-surface max-md:text-[1.95rem]">
            Rakit PC impianmu, tanpa salah komponen.
          </h1>
          <p className="m-0 max-w-[46ch] text-[0.95rem] leading-relaxed text-surface">
            Katalog hardware lengkap dengan cek kompatibilitas otomatis — dari socket, daya, sampai ukuran casing.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3 max-md:flex-col max-md:items-stretch">
            <Link
              to="/builder"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-surface px-6 py-3 text-[0.8rem] font-bold uppercase tracking-[0.08em] text-primary no-underline transition-colors hover:bg-surface/90"
            >
              Mulai merakit <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/katalog"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-white/30 px-6 py-3 text-[0.8rem] font-bold uppercase tracking-[0.08em] text-surface no-underline transition-colors hover:bg-white/10 max-md:text-center"
            >
              Lihat katalog
            </Link>
          </div>
          <ul className="m-0 mt-7 hidden list-none grid-cols-2 gap-x-6 gap-y-4 border-t border-white/20 p-0 pt-5 sm:grid xl:grid-cols-4">
            {[
              { value: totalLabel, label: 'Komponen siap rakit' },
              { value: '45', label: 'Kategori produk' },
              { value: 'Aktif', label: 'Cek kompatibilitas' },
              { value: '1 hari', label: 'Rakitan selesai' },
            ].map((item) => (
              <li key={item.label}>
                <span className="block text-[1.2rem] font-extrabold leading-none tracking-[-0.02em] text-surface">{item.value}</span>
                <span className="mt-1 block text-[0.66rem] font-semibold uppercase tracking-[0.1em] text-surface">
                  {item.label}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="hidden gap-4 md:grid md:grid-rows-2">
        {promo ? (
          <SideCard
            kicker="Promo minggu ini"
            title={promo.title || 'Promo spesial'}
            note={promo.discount_percentage ? `Diskon hingga ${promo.discount_percentage}%` : 'Penawaran terbatas.'}
            to={promoHref}
            external={isExternal(promoHref)}
            linkLabel="Lihat promo"
          />
        ) : (
          <SideCard
            kicker="Paket rakitan"
            title="Rakitan siap pakai"
            note="Pilih sesuai kebutuhan dan budget, tanpa perlu rakit sendiri."
            to="/paket"
            linkLabel="Lihat paket"
            chips={['Gaming', 'Workstation', 'Office']}
          />
        )}
        <SideCard
          kicker="PC Builder"
          title="Bingung pilih komponen?"
          note="Cek socket, daya, dan ukuran casing otomatis sebelum checkout."
          to="/builder"
          linkLabel="Buka PC Builder"
          chips={['Socket', 'Daya', 'Casing']}
        />
      </div>

      {promo && (
        <div className="md:hidden">
          <SideCard
            kicker="Promo minggu ini"
            title={promo.title || 'Promo spesial'}
            note={promo.discount_percentage ? `Diskon hingga ${promo.discount_percentage}%` : 'Penawaran terbatas.'}
            to={promoHref}
            external={isExternal(promoHref)}
            linkLabel="Lihat promo"
          />
        </div>
      )}
    </section>
  );
}

function QuickCategories() {
  return (
    <nav aria-label="Kategori populer" className="mt-6">
      <ul className="m-0 grid list-none grid-cols-4 gap-2 p-0 lg:grid-cols-8">
        {HOME_CATEGORIES.map(({ slug, label, icon: Icon }) => (
          <li key={slug}>
            <Link
              to={`/katalog?category=${slug}`}
              className="flex min-h-[84px] flex-col justify-between gap-3 rounded-2xl border border-border bg-surface px-3 py-3 no-underline transition-colors hover:border-primary"
            >
              <Icon className="h-5 w-5 text-primary" strokeWidth={1.75} />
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
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3">
      <h2 className="relative m-0 text-[1.1rem] font-extrabold uppercase leading-none tracking-[0.12em] text-ink after:absolute after:-bottom-[13px] after:left-0 after:h-[3px] after:w-12 after:rounded-sm after:bg-primary max-md:text-[0.95rem]">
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
  const promo = promos?.length ? promos[0] : null;

  return (
    <>
      <div className="sticky top-[65px] z-40 hidden border-b border-border bg-surface md:block">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-1 px-6 py-2 lg:flex-row lg:items-center lg:gap-4 lg:py-2.5">
          <SearchBar
            value={searchInput}
            onChange={setSearchInput}
            onSubmit={submitSearch}
            placeholder="Cari komponen, merek, atau kategori…"
            className="w-full shrink-0 lg:w-[300px] xl:w-[340px]"
            recent={[]}
          />
          <nav
            aria-label="Kategori produk"
            className="flex w-full min-w-0 items-center gap-4 overflow-x-auto whitespace-nowrap text-[0.8rem] font-semibold text-secondary [scrollbar-width:none] lg:w-auto lg:flex-1 [&::-webkit-scrollbar]:hidden"
          >
            {HOME_CATEGORIES.map(({ slug, navLabel }) => (
              <Link
                key={slug}
                to={`/katalog?category=${slug}`}
                className="inline-flex min-h-8 shrink-0 items-center no-underline transition-colors hover:text-primary"
              >
                {navLabel}
              </Link>
            ))}
            <Link to="/promo" className="inline-flex min-h-8 shrink-0 items-center font-bold no-underline transition-colors hover:text-primary">
              Promo
            </Link>
            <Link to="/paket" className="inline-flex min-h-8 shrink-0 items-center font-bold no-underline transition-colors hover:text-primary">
              Paket
            </Link>
            <Link to="/katalog" className="ml-auto inline-flex min-h-8 shrink-0 items-center font-bold text-primary no-underline hover:underline">
              Semua kategori →
            </Link>
          </nav>
        </div>
      </div>

      <div className="mx-auto max-w-[1200px] p-6 max-md:p-4 max-md:pb-24">
        {/* Mobile-first blocks (hidden on desktop) */}
        <div className="mb-5 md:hidden">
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
          <Hero promo={promo} totalLabel={totalLabel} />
        )}

        <QuickCategories />

        <section className="my-12 max-md:my-8">
          <SectionHeading
            action={
              <Link
                to="/paket"
                className="inline-flex min-h-8 items-center gap-1 text-[0.78rem] font-bold uppercase tracking-[0.06em] text-primary no-underline hover:underline max-md:hidden"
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
                          <span className="text-[0.64rem] font-extrabold uppercase tracking-[0.16em] max-md:text-[0.56rem]">
                            {pkg.tag ? categoryLabel(pkg.tag) : 'Paket rakitan'}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col gap-2 px-3 pb-3 pt-2.5 md:px-4 md:pb-4 md:pt-3">
                      <div className="flex items-center gap-1.5 text-[0.62rem] font-extrabold uppercase tracking-[0.1em] text-primary md:text-[0.66rem]">
                        <Wrench className="h-3.5 w-3.5" /> Paket rakitan
                      </div>
                      <Link
                        to={`/paket/${pkg._id || pkg.id}`}
                        className="line-clamp-2 py-1 text-[0.86rem] font-bold leading-snug text-ink no-underline hover:text-primary md:text-[0.98rem]"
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
                        className="mt-auto hidden items-center gap-1 pt-2 text-[0.74rem] font-extrabold uppercase tracking-[0.08em] text-ink no-underline hover:text-primary md:inline-flex"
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
              <div className="flex gap-1.5 overflow-x-auto pb-0.5" role="group" aria-label="Pilih produk unggulan">
                {PRODUCT_TABS.map((tab) => {
                  const active = productTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setProductTab(tab.key)}
                      aria-pressed={active}
                      className={`inline-flex min-h-9 shrink-0 items-center rounded-full border px-3 text-[0.7rem] font-extrabold uppercase tracking-[0.05em] transition-colors ${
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
            Produk pilihan
          </SectionHeading>
          {productsLoading ? (
            <Skeleton height="240px" />
          ) : displayProducts.length === 0 ? (
            <EmptyState title="Belum ada produk pada pilihan ini" />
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

        <section
          aria-label="Layanan BuildWise"
          className="mt-12 grid grid-cols-2 gap-4 border-y border-border py-6 md:grid-cols-4 max-md:mt-8"
        >
          {TRUST_ITEMS.map(({ icon: Icon, label }) => (
            <div key={label} className="flex items-center gap-3">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-subtle text-primary">
                <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
              </span>
              <span className="text-[0.82rem] font-bold text-ink">{label}</span>
            </div>
          ))}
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
