import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronDown, Loader2, SlidersHorizontal, X } from 'lucide-react';
import { get as getData } from '../lib/data.js';
import { addToCart } from '../lib/cart.js';
import {
  CATEGORY_LABELS,
  COMPONENT_SLUGS,
  categoryLabel,
} from '../lib/catalog.js';
import { ProductCard } from '../components/ProductCard.jsx';
import { DesktopSearchBar } from '../components/DesktopSearchBar.jsx';
import { EmptyState, ErrorState, Skeleton } from '../components/States.jsx';
import { Shell } from '../components/Layout.jsx';
import { ToastProvider, useToast } from '../components/Toast.jsx';
import { btnClasses } from '../components/Button.jsx';

// Urutan server: price_asc | price_desc | discount_desc | (default name asc).
// "Unggulan" = flagship: tanpa flag featured/rating di data seed, urutan
// diambil dari harga tertinggi agar katalog tidak terisi SKU aksesori acak.
// Ganti ke discount_desc begitu seed promo (#77) mengisi discount_price.
const SORTS = [
  { value: 'unggulan', label: 'Unggulan' },
  { value: 'price_asc', label: 'Harga terendah' },
  { value: 'name_asc', label: 'Nama A–Z' },
];

const PER_PAGE = 20;

const MAIN_SLUGS = [...new Set([...COMPONENT_SLUGS, 'ram', 'ssd', 'gpu'])];
const OTHER_SLUGS = Object.keys(CATEGORY_LABELS).filter((slug) => !MAIN_SLUGS.includes(slug));

function FilterChip({ active, children, ...props }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`inline-flex min-h-8 cursor-pointer items-center rounded-full border px-3 py-1 text-[0.72rem] font-bold uppercase tracking-[0.04em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 ${
        active
          ? 'border-transparent bg-primary text-surface'
          : 'border-border bg-surface text-secondary hover:border-primary/40 hover:text-ink'
      }`}
      {...props}
    >
      {children}
    </button>
  );
}

function SidebarFilters({
  category,
  brand,
  brandOptions,
  categoryCounts,
  onCategory,
  onBrand,
  onReset,
  hasActive,
}) {
  const [showAllCats, setShowAllCats] = useState(false);
  const [brandQuery, setBrandQuery] = useState('');
  const visibleCats = showAllCats ? [...MAIN_SLUGS, ...OTHER_SLUGS] : MAIN_SLUGS;
  const filteredBrands = brandQuery.trim()
    ? brandOptions.filter((b) => b.toLowerCase().includes(brandQuery.trim().toLowerCase()))
    : brandOptions;

  return (
    <div className="flex flex-col gap-7">
      <div>
        <h3 className="m-0 text-[0.7rem] font-extrabold uppercase tracking-[0.12em] text-secondary">Kategori</h3>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <FilterChip active={!category} onClick={() => onCategory('')}>
            Semua
          </FilterChip>
          {visibleCats.map((c) => (
            <FilterChip
              key={c}
              active={category === c}
              onClick={() => onCategory(category === c ? '' : c)}
              title={categoryCounts[c] ? `${categoryCounts[c]} produk` : undefined}
            >
              {categoryLabel(c)}
            </FilterChip>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setShowAllCats((v) => !v)}
          aria-expanded={showAllCats}
          className="mt-3 inline-flex min-h-8 cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-[0.75rem] font-bold text-primary hover:underline"
        >
          {showAllCats ? 'Ringkas kategori' : `Lihat semua kategori (${OTHER_SLUGS.length})`}
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showAllCats ? 'rotate-180' : ''}`} />
        </button>
      </div>

      <div>
        <h3 className="m-0 text-[0.7rem] font-extrabold uppercase tracking-[0.12em] text-secondary">Produsen</h3>
        {brandOptions.length > 8 && (
          <label className="mt-2 flex items-center gap-2 rounded-full border border-border bg-subtle px-3 py-1.5">
            <span className="sr-only">Cari produsen</span>
            <input
              value={brandQuery}
              onChange={(e) => setBrandQuery(e.target.value)}
              placeholder="Cari produsen…"
              className="w-full border-0 bg-transparent text-[0.78rem] text-ink outline-none placeholder:text-placeholder"
            />
          </label>
        )}
        <div className="mt-3 flex flex-wrap gap-1.5">
          <FilterChip active={!brand} onClick={() => onBrand('')}>
            Semua
          </FilterChip>
          {filteredBrands.map((b) => (
            <FilterChip key={b} active={brand === b} onClick={() => onBrand(brand === b ? '' : b)}>
              {b}
            </FilterChip>
          ))}
        </div>
        {filteredBrands.length === 0 && (
          <p className="mt-2 text-[0.78rem] text-muted">Tidak ada produsen yang cocok.</p>
        )}
      </div>

      {hasActive && (
        <button
          type="button"
          className="inline-flex min-h-10 items-center justify-center gap-1.5 self-start rounded-full border border-border bg-surface px-4 py-2 text-[0.78rem] font-bold text-secondary transition-colors hover:bg-subtle hover:text-ink"
          onClick={onReset}
        >
          <X className="h-4 w-4" /> Hapus semua filter
        </button>
      )}
    </div>
  );
}

function KatalogInner() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get('category') || '';
  const brand = searchParams.get('brand') || '';
  const q = searchParams.get('q') || '';
  const sort = searchParams.get('sort') || 'unggulan';

  const [products, setProducts] = useState([]);
  const [meta, setMeta] = useState(null);
  const [status, setStatus] = useState('loading');
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [input, setInput] = useState(q);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [brandOptions, setBrandOptions] = useState([]);
  const [categoryCounts, setCategoryCounts] = useState({});
  const sentinelRef = useRef(null);
  const requestSeq = useRef(0);
  const busyRef = useRef(false);

  useEffect(() => {
    setInput(q);
  }, [q]);

  const patchParams = useCallback(
    (patch) => {
      const next = new URLSearchParams(searchParams);
      for (const [k, v] of Object.entries(patch)) {
        if (v) next.set(k, v);
        else next.delete(k);
      }
      setSearchParams(next);
    },
    [searchParams, setSearchParams],
  );

  // Debounce pencarian -> URL (?q=)
  useEffect(() => {
    if (input === q) return;
    const t = setTimeout(() => {
      patchParams({ q: input.trim() });
    }, 400);
    return () => clearTimeout(t);
  }, [input, q, patchParams]);

  // Opsi filter (produsen + jumlah kategori) — sekali muat, tidak ikut filter.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [brandRes, catRes] = await Promise.allSettled([getData('/brands'), getData('/categories')]);
        if (!alive) return;
        if (brandRes.status === 'fulfilled') {
          const names = (brandRes.value.data || [])
            .filter((b) => Number(b.product_count) > 0)
            .sort((a, b) => Number(b.product_count) - Number(a.product_count))
            .map((b) => b.name)
            .filter(Boolean);
          if (names.length) {
            setBrandOptions(names.slice(0, 18));
          } else {
            // Fallback: turunkan produsen dari halaman produk pertama.
            const fallback = await getData('/products');
            if (alive) {
              const derived = [...new Set((fallback.data || []).map((p) => p.brand).filter(Boolean))]
                .sort()
                .slice(0, 18);
              setBrandOptions(derived);
            }
          }
        }
        if (catRes.status === 'fulfilled') {
          const counts = {};
          for (const c of catRes.value.data || []) counts[c.slug] = Number(c.product_count) || 0;
          setCategoryCounts(counts);
        }
      } catch {
        // abaikan: filter tetap jalan tanpa saran produsen
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const buildQuery = useCallback(
    (page) => {
      const query = { per_page: PER_PAGE, page };
      if (category) query.category = category;
      if (brand) query.brand = brand;
      if (q) query.q = q;
      if (sort === 'unggulan') query.sort = 'price_desc';
      else if (sort === 'price_asc') query.sort = 'price_asc';
      return query;
    },
    [category, brand, q, sort],
  );

  // Muat halaman 1 setiap filter/urutan berubah.
  useEffect(() => {
    const seq = ++requestSeq.current;
    busyRef.current = false;
    setStatus('loading');
    setError(null);
    setProducts([]);
    setMeta(null);
    (async () => {
      try {
        const res = await getData('/products', { query: buildQuery(1) });
        if (seq !== requestSeq.current) return;
        setProducts(res.data || []);
        setMeta(res.meta || null);
        setStatus('ready');
      } catch (e) {
        if (seq !== requestSeq.current) return;
        setError(e);
        setProducts([]);
        setStatus('error');
      }
    })();
  }, [buildQuery]);

  const loadMore = useCallback(async () => {
    if (busyRef.current) return;
    const current = meta?.current_page || 1;
    const last = meta?.last_page || 1;
    if (current >= last) return;
    const seq = requestSeq.current;
    busyRef.current = true;
    setLoadingMore(true);
    try {
      const res = await getData('/products', { query: buildQuery(current + 1) });
      if (seq !== requestSeq.current) return;
      setProducts((prev) => {
        const seen = new Set(prev.map((p) => p._id || p.id));
        return [...prev, ...(res.data || []).filter((p) => !seen.has(p._id || p.id))];
      });
      setMeta(res.meta || null);
    } catch (e) {
      if (seq === requestSeq.current) toast.error(e.message || 'Gagal memuat produk berikutnya.');
    } finally {
      busyRef.current = false;
      if (seq === requestSeq.current) setLoadingMore(false);
    }
  }, [meta, buildQuery, toast]);

  const hasMore = Boolean(meta && (meta.current_page || 1) < (meta.last_page || 1));

  // Infinite scroll: muat halaman berikutnya saat sentinel masuk viewport.
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) loadMore();
      },
      { rootMargin: '600px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [hasMore, loadMore]);

  const addProduct = async (product) => {
    try {
      await addToCart({ product_id: product._id || product.id, qty: 1, source_type: 'catalog' });
      toast.success(`${product.name} masuk keranjang.`);
    } catch (e) {
      toast.error(e.message || 'Gagal menambah ke keranjang.');
    }
  };

  const total = meta?.total ?? products.length;
  const loading = status === 'loading';
  const hasActive = Boolean(category || brand || q);

  const visibleBrands = useMemo(() => {
    const extra = brand && !brandOptions.includes(brand) ? [brand] : [];
    return [...extra, ...brandOptions];
  }, [brand, brandOptions]);

  const categoryTitle = category ? categoryLabel(category).toUpperCase() : 'SEMUA KOMPONEN';

  const resetAll = () => {
    setSearchParams({});
  };

  const sidebarProps = {
    category,
    brand,
    brandOptions: visibleBrands,
    categoryCounts,
    onCategory: (v) => patchParams({ category: v }),
    onBrand: (v) => patchParams({ brand: v }),
    onReset: resetAll,
    hasActive,
  };

  return (
    <div>
      {/* Sub-header: kembali | judul | cari | jumlah | urutkan — lengket di bawah navbar */}
      <div className="sticky top-[57px] z-40 border-b border-border bg-surface max-md:top-[47px]">
        <div className="flex flex-wrap items-center gap-3 px-6 py-2 max-md:gap-2 max-md:px-4">
          <Link
            to="/builder"
            aria-label="Kembali ke Builder"
            title="Kembali ke Builder"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-subtle text-secondary no-underline transition-colors hover:text-ink max-md:size-9"
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <h1 className="m-0 whitespace-nowrap text-[0.8rem] font-extrabold uppercase leading-none tracking-[0.1em] text-ink">
            {categoryTitle}
          </h1>
          <DesktopSearchBar
            value={input}
            onChange={setInput}
            onSubmit={(v) => patchParams({ q: v.trim() })}
            onFilterClick={() => setMobileOpen((v) => !v)}
            filterClassName="md:hidden"
            className="md:ml-auto"
          />
          <div className="flex items-center gap-3 max-md:w-full max-md:gap-2 md:ml-auto">
            <span className="whitespace-nowrap rounded-full bg-subtle px-3 py-1 text-[0.78rem] font-bold leading-tight text-primary">
              {loading ? '…' : `${total.toLocaleString('id-ID')} produk`}
            </span>
            <label className="inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-full border border-border bg-surface px-3 py-1 text-[0.78rem] text-secondary">
              <span className="hidden lg:inline">Urutkan:</span>
              <span className="md:hidden">
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <select
                value={SORTS.some((s) => s.value === sort) ? sort : 'unggulan'}
                onChange={(e) => patchParams({ sort: e.target.value === 'unggulan' ? '' : e.target.value })}
                aria-label="Urutkan produk"
                className="cursor-pointer border-0 bg-transparent py-1 font-bold text-ink outline-none"
              >
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>

      <div className="flex items-stretch">
        <aside className="hidden w-[264px] shrink-0 border-r border-border bg-surface p-6 md:block">
          <SidebarFilters {...sidebarProps} />
        </aside>

        <section className="min-w-0 flex-1 p-6 max-md:p-4 max-md:pb-24" aria-live="polite" aria-busy={loading}>
          {mobileOpen && (
            <div className="mb-4 rounded-[20px] border border-border bg-surface p-5 md:hidden">
              <SidebarFilters {...sidebarProps} />
            </div>
          )}
          {status === 'error' ? (
            <ErrorState message={error?.message} onRetry={() => window.location.reload()} />
          ) : loading ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 max-md:gap-3">
              {Array.from({ length: 10 }).map((_, i) => (
                <Skeleton key={i} height="320px" />
              ))}
            </div>
          ) : total === 0 ? (
            <EmptyState title="Tidak ada produk yang cocok">
              <p className="text-[0.85rem]">Coba ubah kata kunci atau filter yang aktif.</p>
              <button className={btnClasses('secondary', 'sm')} onClick={resetAll}>
                Reset filter
              </button>
            </EmptyState>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-[0.78rem] text-muted">
                <span>
                  Menampilkan <strong className="text-ink">{products.length.toLocaleString('id-ID')}</strong> dari{' '}
                  {total.toLocaleString('id-ID')} produk
                </span>
                {q && (
                  <span className="rounded-full bg-subtle px-3 py-1">
                    Pencarian: <strong className="text-ink">{q}</strong>
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 max-md:gap-3">
                {products.map((p) => {
                  const id = p._id || p.id;
                  return (
                    <div key={id} className="h-full [contain-intrinsic-size:360px] [content-visibility:auto]">
                      <ProductCard product={p} onAdd={addProduct} />
                    </div>
                  );
                })}
              </div>
              {hasMore && (
                <div className="mt-8 flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={loadMore}
                    disabled={loadingMore}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface px-6 text-[0.82rem] font-bold text-ink transition-colors hover:bg-subtle disabled:opacity-60"
                  >
                    {loadingMore ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {loadingMore ? 'Memuat…' : 'Muat lebih banyak'}
                  </button>
                  <div ref={sentinelRef} aria-hidden="true" className="h-1 w-full" />
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default function Katalog() {
  return (
    <Shell hideFooter>
      <ToastProvider>
        <KatalogInner />
      </ToastProvider>
    </Shell>
  );
}
