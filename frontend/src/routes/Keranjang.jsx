import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  Minus,
  Package,
  Pencil,
  Plus,
  ShoppingCart,
  Tag,
  Trash2,
  Wrench,
} from 'lucide-react';
import { get as getData } from '../lib/data.js';
import { api } from '../lib/api.js';
import { getCart, removeCartItem, setCartItemQty } from '../lib/cart.js';
import { categoryLabel, effectivePrice, formatIDR } from '../lib/catalog.js';
import { Shell } from '../components/Layout.jsx';
import { EmptyState, ErrorState, Skeleton } from '../components/States.jsx';
import { ToastProvider, useToast } from '../components/Toast.jsx';
import { btnClasses } from '../components/Button.jsx';
import { Checkbox } from '../components/ui/checkbox';
import { CategoryArt } from '../components/ProductCard.jsx';

// Model Mongo diserialisasi dengan `id`; `_id` hanya ada pada fallback mock.
const idOf = (entity) => entity?.id || entity?._id;

function ProductThumb({ product, className = 'size-16 max-md:size-14' }) {
  if (product?.image) {
    return (
      <img
        src={product.image}
        alt=""
        className={`${className} shrink-0 rounded-xl border border-border bg-surface object-contain p-1`}
      />
    );
  }
  return (
    <span className={`${className} shrink-0 overflow-hidden rounded-xl`}>
      <CategoryArt category={product?.category} compact />
    </span>
  );
}

function PromoBadge({ brand, promoBrands }) {
  if (!brand || !promoBrands.has(brand)) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[0.68rem] font-extrabold text-surface">
      <Tag className="h-3 w-3" /> Promo {brand}
    </span>
  );
}

function CartStepper({ qty, onDec, onInc, disabled }) {
  const btn =
    'inline-flex size-9 items-center justify-center rounded-full border-0 bg-transparent text-ink transition-colors hover:bg-subtle disabled:cursor-default disabled:opacity-30';
  return (
    <span
      className="inline-flex items-center gap-0.5 rounded-full border border-border bg-surface"
      aria-label={`Jumlah ${qty}`}
    >
      <button type="button" aria-label="Kurangi jumlah" className={btn} disabled={disabled || qty <= 1} onClick={onDec}>
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span aria-live="polite" className="inline-flex min-w-7 items-center justify-center text-[0.85rem] font-extrabold">
        {qty}
      </span>
      <button type="button" aria-label="Tambah jumlah" className={btn} disabled={disabled} onClick={onInc}>
        <Plus className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

function DeleteButton({ onClick, label = 'Hapus', busy }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-label={label}
      title={label}
      className="inline-flex size-9 items-center justify-center rounded-full border border-danger/30 bg-transparent text-danger transition-colors hover:bg-danger/10 disabled:opacity-50"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}

// Kartu accordion satu rakitan: checkbox + nama + badge + subtotal,
// detail = strip validasi live + tabel komponen + Ganti/Hapus utuh.
function BuildCard({ build, kind, selected, onToggle, promoBrands, onEdit, onDeleted }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [validation, setValidation] = useState(null);
  const [busy, setBusy] = useState(false);
  const badge = kind === 'package' ? 'Paket rakitan' : 'PC Builder';
  const BadgeIcon = kind === 'package' ? Package : Wrench;

  const components = build.components || [];
  const subtotal =
    build.total_price ?? components.reduce((s, i) => s + (i.price_snapshot ?? effectivePrice(i.product)) * (i.qty || 1), 0);

  // Strip HARGA/STATUS/DAYA: validasi live saat accordion dibuka.
  useEffect(() => {
    if (!open || kind !== 'builder') return;
    let alive = true;
    const body = {};
    const extras = [];
    for (const item of components) {
      const cat = String(item.product?.category || '').toLowerCase();
      const id = item.product_id;
      if (cat === 'cpu') body.cpu_id = id;
      else if (cat === 'motherboard') body.motherboard_id = id;
      else if (cat === 'ram') body.ram_id = id;
      else if (cat === 'ssd') body.storage_id = id;
      else if (cat === 'gpu' || cat === 'vga') body.gpu_id = id;
      else if (cat === 'case') body.case_id = id;
      else if (cat === 'psu') body.psu_id = id;
      else extras.push(id);
    }
    if (extras.length > 0) body.extra_product_ids = extras;
    (async () => {
      try {
        const res = await api.post('/builder/validate', { body });
        if (alive) setValidation(res.data);
      } catch {
        if (alive) setValidation(null);
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, build.build_id]);

  const destroy = async () => {
    setBusy(true);
    try {
      for (const item of components) await removeCartItem(item);
      toast.success(`${build.build_name || 'Rakitan'} dihapus dari keranjang.`);
      onDeleted();
    } catch (e) {
      toast.error(e.message || 'Gagal menghapus rakitan.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface">
      <div className="flex items-center gap-3 px-3 py-3 max-md:flex-wrap md:px-4">
        <Checkbox
          checked={selected}
          onCheckedChange={onToggle}
          aria-label={`Pilih ${build.build_name || 'rakitan'}`}
          className="mt-0.5"
        />
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 border-0 bg-transparent p-0 text-left"
        >
          <span className="min-w-0">
            <span className="block truncate text-[0.95rem] font-bold text-ink">
              {build.build_name || (kind === 'package' ? 'Paket rakitan' : 'Rakitan PC')}
            </span>
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-subtle px-2 py-0.5 text-[0.68rem] font-bold text-secondary">
              <BadgeIcon className="h-3 w-3" /> {badge} · {components.length} komponen
            </span>
          </span>
          <ChevronDown
            className={`ml-auto h-4 w-4 shrink-0 text-secondary transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
        <strong className="whitespace-nowrap text-[0.95rem] font-extrabold text-ink max-md:ml-auto">
          {formatIDR(subtotal)}
        </strong>
      </div>

      {open && (
        <div className="border-t border-border px-3 py-3 md:px-4">
          {kind === 'builder' && validation && (
            <div className="mb-3 grid grid-cols-3 gap-2 rounded-xl bg-subtle px-3 py-3 text-center max-md:px-2">
              <div>
                <p className="m-0 text-[0.64rem] font-bold uppercase tracking-[0.08em] text-muted">Harga</p>
                <p className="m-0 font-extrabold text-ink max-md:text-[0.85rem]">
                  {formatIDR(validation.grand_total ?? subtotal)}
                </p>
              </div>
              <div className="border-x border-border">
                <p className="m-0 text-[0.64rem] font-bold uppercase tracking-[0.08em] text-muted">Kompatibilitas</p>
                <p
                  className={`m-0 font-extrabold max-md:text-[0.85rem] ${
                    validation.is_compatible ? 'text-success' : 'text-danger'
                  }`}
                >
                  {validation.is_compatible ? 'KOMPATIBEL' : 'TIDAK KOMPATIBEL'}
                </p>
              </div>
              <div>
                <p className="m-0 text-[0.64rem] font-bold uppercase tracking-[0.08em] text-muted">Daya</p>
                <p className="m-0 font-extrabold text-ink max-md:text-[0.85rem]">
                  {validation.power_analysis?.total_estimated_watt ?? '–'}W
                </p>
              </div>
            </div>
          )}
          <ul className="m-0 flex list-none flex-col p-0">
            {components.map((item) => {
              const p = item.product || {};
              const key = item._id || `${item.product_id}-${item.qty}`;
              return (
                <li key={key} className="flex items-center gap-3 border-b border-border py-2 last:border-0">
                  <span className="inline-flex size-8 shrink-0 overflow-hidden rounded-lg">
                    <CategoryArt category={p.category} compact />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.7rem] font-bold uppercase tracking-[0.04em] text-primary">
                      {categoryLabel(p.category)}
                    </span>
                    <span className="block truncate text-[0.86rem] font-bold text-ink">{p.name || 'Produk'}</span>
                    <PromoBadge brand={p.brand} promoBrands={promoBrands} />
                  </span>
                  <span className="whitespace-nowrap text-[0.82rem] font-bold">
                    {formatIDR(item.price_snapshot ?? effectivePrice(p))}
                  </span>
                  <span className="w-6 text-right text-[0.8rem] font-bold text-secondary">×{item.qty || 1}</span>
                </li>
              );
            })}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            {kind === 'builder' && (
              <button className={btnClasses('secondary', 'sm')} onClick={() => onEdit(build.build_id)}>
                <Pencil className="w-4 h-4" /> Ganti komponen
              </button>
            )}
            <button
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-danger/30 px-3 text-[0.78rem] font-bold text-danger transition-colors hover:bg-danger/10 disabled:opacity-50"
              onClick={destroy}
              disabled={busy}
            >
              <Trash2 className="h-3.5 w-3.5" /> Hapus rakitan
            </button>
          </div>
          {kind === 'builder' && (
            <p className="m-0 mt-2 text-[0.75rem] text-muted">
              Satuan dalam rakitan tidak bisa diubah — pakai Ganti komponen untuk edit utuh.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function KeranjangInner() {
  const toast = useToast();
  const navigate = useNavigate();
  const [cart, setCart] = useState(null);
  const [error, setError] = useState(null);
  const [promos, setPromos] = useState([]);
  const [selected, setSelected] = useState(() => new Set());
  const [busyKey, setBusyKey] = useState(null);

  const refresh = async () => {
    try {
      const res = await getCart();
      setCart(res.data);
      setError(null);
    } catch (e) {
      setError(e);
      setCart(null);
    }
  };

  useEffect(() => {
    refresh();
    (async () => {
      try {
        const res = await getData('/promotions');
        setPromos(res.data || []);
      } catch {
        setPromos([]);
      }
    })();
  }, []);

  const promoBrands = useMemo(() => new Set(promos.flatMap((p) => p.brands || [])), [promos]);

  const catalogItems = cart?.catalog_items || [];
  const builderBuilds = cart?.builder_builds || [];
  const packageBuilds = cart?.package_builds || [];
  const allKeys = useMemo(
    () => [
      ...catalogItems.map((i) => `c:${idOf(i)}`),
      ...builderBuilds.map((b) => `b:${b.build_id}`),
      ...packageBuilds.map((b) => `p:${b.build_id}`),
    ],
    [cart],
  );
  const allSelected = allKeys.length > 0 && allKeys.every((k) => selected.has(k));

  // Default: semua item dipilih saat keranjang (re)load. Pilihan manual yang
  // sudah ada dipertahankan; item baru otomatis ikut terpilih.
  const knownKeysRef = useRef(new Set());
  useEffect(() => {
    if (!cart) return;
    const previousKeys = knownKeysRef.current;
    const nextKeys = new Set(allKeys);
    setSelected((prev) => {
      const next = new Set();
      for (const key of nextKeys) {
        if (!previousKeys.has(key) || prev.has(key)) next.add(key);
      }
      return next;
    });
    knownKeysRef.current = nextKeys;
  }, [cart, allKeys]);

  const toggle = (key) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const toggleAll = () => {
    setSelected(allSelected ? new Set() : new Set(allKeys));
  };

  const summary = useMemo(() => {
    let count = 0;
    let total = 0;
    for (const i of catalogItems) {
      if (!selected.has(`c:${idOf(i)}`)) continue;
      count += Number(i.qty) || 0;
      total += (i.price_snapshot ?? effectivePrice(i.product)) * (Number(i.qty) || 0);
    }
    for (const [prefix, list] of [['b', builderBuilds], ['p', packageBuilds]]) {
      for (const b of list) {
        if (!selected.has(`${prefix}:${b.build_id}`)) continue;
        const comps = b.components || [];
        count += comps.reduce((s, i) => s + (Number(i.qty) || 0), 0);
        total +=
          b.total_price ??
          comps.reduce((s, i) => s + (i.price_snapshot ?? effectivePrice(i.product)) * (Number(i.qty) || 0), 0);
      }
    }
    return { count, total };
  }, [selected, catalogItems, builderBuilds, packageBuilds]);

  const selectedItemIds = useMemo(() => {
    const ids = [];
    for (const item of catalogItems) {
      if (selected.has(`c:${idOf(item)}`)) ids.push(String(idOf(item)));
    }
    for (const [prefix, builds] of [['b', builderBuilds], ['p', packageBuilds]]) {
      for (const build of builds) {
        if (!selected.has(`${prefix}:${build.build_id}`)) continue;
        for (const component of build.components || []) ids.push(String(idOf(component)));
      }
    }
    return ids;
  }, [selected, catalogItems, builderBuilds, packageBuilds]);

  const goCheckout = () => {
    if (summary.count === 0) {
      toast.error('Pilih minimal satu produk untuk checkout.');
      return;
    }
    // Simpan pilihan agar tetap ada setelah login/daftar dan redirect balik.
    try {
      sessionStorage.setItem('bw_checkout_selection', JSON.stringify(selectedItemIds));
    } catch {
      // storage tidak tersedia: state navigasi tetap dipakai
    }
    navigate('/checkout', { state: { cartItemIds: selectedItemIds } });
  };

  const changeQty = async (item, next) => {
    const key = `c:${idOf(item)}`;
    setBusyKey(key);
    try {
      await setCartItemQty(item, next);
      await refresh();
    } catch (e) {
      toast.error(e.message || 'Gagal mengubah jumlah.');
    } finally {
      setBusyKey(null);
    }
  };

  const deleteItem = async (item) => {
    const key = `c:${idOf(item)}`;
    setBusyKey(key);
    try {
      await removeCartItem(item);
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
      toast.success('Item dihapus dari keranjang.');
      await refresh();
    } catch (e) {
      toast.error(e.message || 'Gagal menghapus item.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] px-5 py-6 max-md:px-4 max-md:pb-28">
      <div className="mb-3 hidden items-center gap-2 text-[0.82rem] md:flex">
        <Link
          to="/"
          className="inline-flex min-h-9 items-center gap-1 py-1 font-semibold text-secondary no-underline hover:text-ink"
        >
          <ChevronLeft className="w-4 h-4" /> Beranda
        </Link>
        <span className="text-muted" aria-hidden="true">
          /
        </span>
        <span className="font-bold text-ink">Keranjang</span>
      </div>

      {/* Mobile: tombol back bubble, sticky di bawah navbar */}
      <div className="sticky top-[48px] z-30 -mx-4 mb-1 bg-bg/85 px-4 py-2 backdrop-blur-sm md:hidden">
        <div className="flex items-center gap-2.5">
          <Link
            to="/"
            aria-label="Kembali ke beranda"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-ink no-underline shadow-md active:scale-95"
          >
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <span className="text-[0.95rem] font-extrabold text-ink">Keranjang</span>
        </div>
      </div>

      {error ? (
        <ErrorState message={error.message} onRetry={refresh} />
      ) : cart === null ? (
        <div className="flex flex-col gap-3">
          <Skeleton height="64px" />
          <Skeleton height="120px" />
          <Skeleton height="120px" />
        </div>
      ) : allKeys.length === 0 ? (
        <EmptyState title="Keranjang masih kosong">
          <ShoppingCart className="mx-auto mb-3 h-10 w-10 text-muted" strokeWidth={1.5} />
          <p className="text-[0.85rem]">Yuk rakit PC impianmu atau cari komponen di katalog.</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <Link to="/builder" className={btnClasses('primary', 'sm')}>
              PC Builder
            </Link>
            <Link to="/katalog" className={btnClasses('secondary', 'sm')}>
              Lihat Katalog
            </Link>
          </div>
        </EmptyState>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          {/* Daftar item */}
          <section className="flex flex-col gap-3" aria-live="polite">
            <div className="rounded-3xl border border-border bg-surface px-5 py-4 max-md:px-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                <h1 className="m-0 inline-flex items-center gap-2 text-[1.2rem] font-extrabold text-ink">
                  <ShoppingCart className="h-5 w-5 text-primary" /> Keranjang
                </h1>
                <span className="rounded-full bg-subtle px-3 py-1 text-[0.78rem] font-bold text-primary">
                  {summary.count} produk dipilih
                </span>
              </div>
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-[0.85rem] font-bold text-ink">
                <Checkbox checked={allSelected} onCheckedChange={toggleAll} aria-label="Pilih semua" />
                Pilih semua
              </label>
            </div>

            <div className="flex flex-col gap-3">
              {[
                ...builderBuilds.map((b) => ({ kind: 'builder', build: b })),
                ...packageBuilds.map((b) => ({ kind: 'package', build: b })),
              ].map(({ kind, build }) => {
                const key = `${kind === 'builder' ? 'b' : 'p'}:${build.build_id}`;
                return (
                  <BuildCard
                    key={key}
                    build={build}
                    kind={kind}
                    selected={selected.has(key)}
                    onToggle={() => toggle(key)}
                    promoBrands={promoBrands}
                    onEdit={(id) => navigate(`/builder?edit_build=${id}`)}
                    onDeleted={refresh}
                  />
                );
              })}

              {catalogItems.map((item) => {
                const p = item.product || {};
                const key = `c:${idOf(item)}`;
                const busy = busyKey === key;
                const unit = Number(item.price_snapshot ?? effectivePrice(p)) || 0;
                const lineTotal = unit * (Number(item.qty) || 1);
                return (
                  <div
                    key={key}
                    className="flex items-start gap-3 rounded-2xl border border-border bg-surface p-3 transition-colors hover:border-primary/40 md:p-4"
                  >
                    <Checkbox
                      checked={selected.has(key)}
                      onCheckedChange={() => toggle(key)}
                      aria-label={`Pilih ${p.name || 'produk'}`}
                      className="mt-1.5"
                    />
                    <ProductThumb product={p} />
                    <div className="min-w-0 flex-1">
                      <p className="m-0 text-[0.66rem] font-extrabold uppercase tracking-[0.1em] text-primary">
                        {categoryLabel(p.category)}
                      </p>
                      <Link
                        to={`/produk/${item.product_id}`}
                        state={{ from: '/keranjang' }}
                        title={p.name || 'Produk'}
                        className="mt-0.5 block truncate py-0.5 text-[0.92rem] font-bold text-ink no-underline hover:text-primary"
                      >
                        {p.name || 'Produk'}
                      </Link>
                      <p className="m-0 mt-1 text-[0.9rem] font-extrabold text-ink">{formatIDR(unit)}</p>
                      <div className="mt-1">
                        <PromoBadge brand={p.brand} promoBrands={promoBrands} />
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2 md:hidden">
                        <CartStepper
                          qty={Number(item.qty) || 1}
                          disabled={busy}
                          onDec={() => changeQty(item, (Number(item.qty) || 1) - 1)}
                          onInc={() => changeQty(item, (Number(item.qty) || 1) + 1)}
                        />
                        {Number(item.qty) > 1 && (
                          <span className="text-[0.8rem] font-bold text-secondary">= {formatIDR(lineTotal)}</span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <DeleteButton onClick={() => deleteItem(item)} busy={busy} label={`Hapus ${p.name || 'produk'}`} />
                      <div className="hidden md:block">
                        <CartStepper
                          qty={Number(item.qty) || 1}
                          disabled={busy}
                          onDec={() => changeQty(item, (Number(item.qty) || 1) - 1)}
                          onInc={() => changeQty(item, (Number(item.qty) || 1) + 1)}
                        />
                      </div>
                      <span className="hidden text-[0.78rem] text-muted md:block">
                        {Number(item.qty) > 1 ? formatIDR(lineTotal) : ''}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Ringkasan */}
          <aside className="rounded-3xl border border-border bg-surface px-5 py-4 lg:sticky lg:top-[76px] max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-30 max-lg:rounded-b-none max-lg:border-x-0 max-lg:border-b-0 max-lg:shadow-[0_-8px_24px_rgba(23,20,39,0.12)] max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="max-lg:flex max-lg:items-center max-lg:justify-between max-lg:gap-3">
              <div className="max-lg:min-w-0 max-lg:flex-1">
                <h2 className="m-0 text-[1rem] font-extrabold text-ink max-lg:hidden">Ringkasan Belanja</h2>
                <div className="max-lg:flex max-lg:items-baseline max-lg:justify-between max-lg:gap-3">
                  <div className="mt-2 flex justify-between border-t border-border pt-2 text-[0.85rem] max-lg:hidden">
                    <span className="text-secondary">Item</span>
                    <strong>{summary.count} produk</strong>
                  </div>
                  <div className="mt-3 flex justify-between text-[0.85rem] max-lg:mt-0 max-lg:flex-col max-lg:gap-0.5">
                    <span className="text-secondary max-lg:text-[0.68rem] max-lg:font-bold max-lg:uppercase max-lg:tracking-[0.08em]">
                      Total
                    </span>
                    <strong className="text-primary max-lg:text-[1.05rem] max-lg:text-ink">
                      {formatIDR(summary.total)}
                    </strong>
                  </div>
                </div>
                <p className="m-0 mt-2 hidden text-[0.72rem] text-muted lg:block">
                  Ongkir dan promo dihitung di langkah checkout.
                </p>
              </div>
              <button
                className={btnClasses('cta', null, 'mt-4 w-full justify-center max-lg:mt-0 max-lg:w-auto max-lg:shrink-0')}
                onClick={goCheckout}
                disabled={summary.count === 0}
              >
                Beli sekarang <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

export default function Keranjang() {
  return (
    <Shell hideBottomNav>
      <ToastProvider>
        <KeranjangInner />
      </ToastProvider>
    </Shell>
  );
}
