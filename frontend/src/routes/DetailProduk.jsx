import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  Star,
  Truck,
  Zap,
} from 'lucide-react';
import { get as getData } from '../lib/data.js';
import { addToCart } from '../lib/cart.js';
import { getAuth } from '../lib/session.js';
import { createReview, listReviews } from '../lib/reviews.js';
import { categoryLabel, discountPercent, effectivePrice, formatIDR } from '../lib/catalog.js';
import { CategoryArt, ProductCard, specLabel, specRows } from '../components/ProductCard.jsx';
import { EmptyState, ErrorState, Skeleton } from '../components/States.jsx';
import { Shell } from '../components/Layout.jsx';
import { ToastProvider, useToast } from '../components/Toast.jsx';
import { btnClasses } from '../components/Button.jsx';
import { Tabs, TabsList, TabsTab } from '../components/ui/tabs';
import { Textarea } from '../components/ui/textarea';

// Blurb generik per kategori (fakta umum, bukan klaim produk).
const CATEGORY_BLURB = {
  CPU: 'Prosesor (CPU) adalah otak komputer yang mengeksekusi instruksi dan menentukan kecepatan pemrosesan sistem.',
  Motherboard: 'Motherboard adalah papan utama yang menghubungkan seluruh komponen komputer agar bekerja sebagai satu sistem.',
  RAM: 'RAM (memori) menyimpan data kerja sementara agar aplikasi berjalan responsif saat multitasking.',
  'Graphics Card': 'Kartu grafis (GPU) mengolah tampilan visual, gaming, dan beban kerja kreatif seperti rendering dan editing video.',
  SSD: 'SSD adalah media penyimpanan cepat berbasis flash untuk booting dan loading yang jauh lebih responsif.',
  'Power Supply': 'Power Supply (PSU) menyalurkan daya listrik yang stabil ke seluruh komponen komputer.',
  Case: 'Casing melindungi komponen sekaligus mengatur aliran udara dan tampilan rakitan PC.',
};

function fullSpecs(product) {
  const INTERNAL = new Set(['source_sheet', 'subcategory']);
  return Object.entries(product?.specs || {})
    .filter(([k]) => !INTERNAL.has(k))
    .map(([k, v]) => ({ label: specLabel(k), value: String(v) }));
}

function powerOf(product) {
  const s = product?.specs || {};
  const raw = s.tdp ?? s.wattage ?? s.wattage_w ?? s.power;
  if (raw === undefined || raw === null || raw === '') return null;
  const text = String(raw);
  return /w$/i.test(text) || /^\d+$/.test(text) ? `${text.replace(/w$/i, '')}W` : text;
}

function DetailInner() {
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const [searchParams] = useSearchParams();

  // Dua mode masuk: katalog (default) vs builder (?mode=builder&slot=CPU&return=/builder).
  const isBuilder = searchParams.get('mode') === 'builder';
  const slot = searchParams.get('slot') || '';
  const returnTo = searchParams.get('return') || '/builder';

  const [product, setProduct] = useState(null);
  const [error, setError] = useState(null);
  const [activeImg, setActiveImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [tab, setTab] = useState('deskripsi');
  const [related, setRelated] = useState(null);
  const [variantIdx, setVariantIdx] = useState(0);
  const [reviews, setReviews] = useState(null);
  const [reviewsError, setReviewsError] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewFormError, setReviewFormError] = useState(null);
  const [reviewNotice, setReviewNotice] = useState(null);
  const stripRef = useRef(null);
  const auth = getAuth();

  useEffect(() => {
    let alive = true;
    setError(null);
    setProduct(null);
    setActiveImg(0);
    setQty(1);
    setTab('deskripsi');
    setRelated(null);
    setVariantIdx(0);
    (async () => {
      try {
        const res = await getData(`/products/${id}`);
        if (alive) setProduct(res.data || null);
      } catch (e) {
        if (alive) {
          setError(e);
          setProduct(null);
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  // Produk terkait: kategori sama, kecuali produk ini.
  useEffect(() => {
    if (!product?.category) return;
    let alive = true;
    (async () => {
      try {
        const res = await getData('/products', { query: { category: product.category } });
        if (!alive) return;
        const mine = product._id || product.id;
        setRelated((res.data || []).filter((p) => (p._id || p.id) !== mine).slice(0, 4));
      } catch {
        if (alive) setRelated([]);
      }
    })();
    return () => {
      alive = false;
    };
  }, [product]);

  // Ulasan produk (FR-016): list publik dimuat per produk.
  useEffect(() => {
    let alive = true;
    setReviews(null);
    setReviewsError(null);
    (async () => {
      try {
        const res = await listReviews({ product_id: id, per_page: 50 });
        if (alive) setReviews(res.data || []);
      } catch (e) {
        if (alive) {
          setReviewsError(e);
          setReviews([]);
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  const loading = product === null && !error;
  const pct = discountPercent(product);
  const stock = product?.stock ?? 0;
  const outOfStock = stock <= 0;
  const maxQty = Math.max(1, stock);
  const images = Array.isArray(product?.images) && product.images.length > 0 ? product.images : product?.image ? [product.image] : [];
  const specs = fullSpecs(product);
  const featureSpecs = specRows(product, 4);
  const power = powerOf(product);
  const label = categoryLabel(product?.category);
  const blurb = CATEGORY_BLURB[label] || '';
  const descSpec = specs
    .slice(0, 3)
    .map((s) => `${s.label} ${s.value}`)
    .join(', ');

  // Varian eksplisit dari data produk (product.variants).
  // Tanpa data varian -> seksi dikosongkan (tidak ditampilkan sama sekali).
  const variantOptions = (Array.isArray(product?.variants) ? product.variants : [])
    .map((v) => (typeof v === 'string' ? { label: v } : v))
    .filter((v) => v && v.label);

  const chooseVariant = (i) => {
    setVariantIdx(i);
    const v = variantOptions[i];
    const currentId = product._id || product.id;
    if (v?.product_id && v.product_id !== currentId) {
      const qs = searchParams.toString();
      navigate(`/produk/${v.product_id}${qs ? `?${qs}` : ''}`);
    }
  };

  const stateFrom = typeof location.state?.from === 'string' && location.state.from.startsWith('/')
    ? location.state.from
    : null;
  const fallbackPath = isBuilder ? returnTo : (stateFrom || '/katalog');

  // Kembali ke halaman asal user (katalog, beranda, paket, keranjang, builder, dll).
  const goBack = () => {
    const historyIndex = window.history.state?.idx;
    if (typeof historyIndex === 'number' && historyIndex > 0) {
      navigate(-1);
      return;
    }
    navigate(fallbackPath);
  };

  const chooseComponent = () => {
    const [base, qs] = returnTo.split('?');
    const params = new URLSearchParams(qs || '');
    if (slot) params.set('slot', slot);
    params.set('product', id);
    navigate(`${base}?${params.toString()}`);
  };

  const add = async () => {
    try {
      await addToCart({ product_id: product._id || product.id, qty, source_type: 'catalog' });
      toast.success(`${product.name} ×${qty} masuk keranjang.`);
    } catch (e) {
      toast.error(e.message || 'Gagal menambah ke keranjang.');
    }
  };

  const reviewCount = product?.review_count ?? (reviews ? reviews.length : 0);
  const reviewAverage = Number(product?.rating)
    || (reviews && reviews.length > 0
      ? reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length
      : 0);
  const myReview = auth?.user_id && reviews
    ? reviews.find((review) => String(review.user_id) === String(auth.user_id))
    : null;

  const submitReview = async (event) => {
    event?.preventDefault?.();
    if (!product || reviewBusy) return;
    if (!reviewComment.trim()) {
      setReviewFormError(new Error('Komentar wajib diisi.'));
      return;
    }
    setReviewBusy(true);
    setReviewFormError(null);
    setReviewNotice(null);
    try {
      const res = await createReview({
        product_id: product._id || product.id,
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setReviews((current) => [res.data, ...(current || [])]);
      setReviewComment('');
      setReviewNotice('Ulasan berhasil dikirim. Terima kasih!');
      try {
        const fresh = await getData(`/products/${id}`);
        if (fresh.data) setProduct(fresh.data);
      } catch {
        // Rating akan ikut ter-update saat halaman dimuat ulang.
      }
    } catch (e) {
      setReviewFormError(e);
    } finally {
      setReviewBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] p-6 max-md:p-4 max-md:pb-24">
      {/* Bar atas: kembali (kiri) + breadcrumb (kanan) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex min-h-10 items-center gap-1 rounded-full border border-border bg-surface px-3 text-[0.82rem] font-bold text-secondary transition-colors hover:text-ink"
        >
          <ChevronLeft className="h-4 w-4" /> Kembali
        </button>
        <nav aria-label="breadcrumb" className="flex flex-wrap items-center gap-2 text-[0.8rem]">
          <Link to="/" className="py-1 text-secondary no-underline hover:text-ink">
            Beranda
          </Link>
          <span className="text-muted" aria-hidden="true">
            /
          </span>
          <Link to="/katalog" className="py-1 text-secondary no-underline hover:text-ink">
            Katalog
          </Link>
          <span className="text-muted" aria-hidden="true">
            /
          </span>
          {product?.category ? (
            <>
              <Link
                to={`/katalog?category=${encodeURIComponent(product.category)}`}
                className="py-1 text-secondary no-underline hover:text-ink"
              >
                {label}
              </Link>
              <span className="text-muted" aria-hidden="true">
                /
              </span>
            </>
          ) : null}
          <span aria-current="page" className="font-bold text-ink">
            {product?.name || 'Detail Produk'}
          </span>
        </nav>
      </div>

      {error ? (
        error?.status === 404 ? (
          <EmptyState title="Produk tidak ditemukan">
            <p className="text-[0.85rem]">Produk yang kamu cari tidak ada atau sudah dihapus.</p>
            <div className="mt-2 flex justify-center gap-2">
              <button type="button" onClick={goBack} className={btnClasses('primary', 'sm')}>
                <ArrowLeft className="w-4 h-4" /> Kembali
              </button>
              <Link to="/" className={btnClasses('secondary', 'sm')}>
                Beranda
              </Link>
            </div>
          </EmptyState>
        ) : (
          <ErrorState message={error.message} onRetry={() => window.location.reload()} />
        )
      ) : loading ? (
        <div className="mt-6 grid grid-cols-2 gap-8 max-md:grid-cols-1">
          <Skeleton height="420px" />
          <div className="flex flex-col gap-3">
            <Skeleton height="1.5rem" />
            <Skeleton height="2.5rem" />
            <Skeleton height="120px" />
          </div>
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-2 max-md:gap-5">
            {/* Galeri */}
            <div className="h-fit rounded-[24px] border border-border bg-surface p-8 max-md:p-5">
              <div className="relative">
                <span className="absolute left-0 top-0 z-[2] rounded-full bg-primary px-3 py-1 text-[0.66rem] font-extrabold uppercase tracking-[0.12em] text-surface">
                  {product.brand || 'BuildWise'}
                </span>
                {pct > 0 && (
                  <span className="absolute right-0 top-0 z-[2] rounded-full bg-accent px-3 py-1 text-[0.66rem] font-extrabold uppercase tracking-[0.12em] text-surface">
                    Hemat {pct}%
                  </span>
                )}
                {images.length > 0 ? (
                  <img
                    src={images[activeImg]}
                    alt={product.name}
                    className="block aspect-square w-full rounded-2xl bg-surface object-contain mix-blend-multiply"
                  />
                ) : (
                  <div className="aspect-square w-full overflow-hidden rounded-2xl">
                    <CategoryArt category={product.category} />
                  </div>
                )}
              </div>
              {images.length > 1 && (
                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Geser thumbnail ke kiri"
                    onClick={() => stripRef.current?.scrollBy({ left: -160, behavior: 'smooth' })}
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-secondary transition-colors hover:text-ink"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <div ref={stripRef} className="flex flex-1 gap-2 overflow-x-auto py-1">
                    {images.map((src, i) => (
                      <button
                        type="button"
                        key={src + i}
                        onClick={() => setActiveImg(i)}
                        aria-label={`Lihat gambar ${i + 1}`}
                        aria-pressed={activeImg === i}
                        className={`aspect-square w-20 shrink-0 cursor-pointer overflow-hidden rounded-xl border p-0 ${
                          activeImg === i ? 'border-primary' : 'border-border'
                        }`}
                      >
                        <img src={src} alt="" className="block h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    aria-label="Geser thumbnail ke kanan"
                    onClick={() => stripRef.current?.scrollBy({ left: 160, behavior: 'smooth' })}
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border-0 bg-primary text-surface"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Info */}
            <div className="flex flex-col gap-3">
              <p className="m-0 text-[0.72rem] font-extrabold uppercase tracking-[0.16em] text-primary">
                {label}
                {product.brand ? <span className="text-secondary"> • {product.brand}</span> : null}
              </p>
              <h1 className="m-0 text-[1.9rem] font-extrabold leading-tight tracking-[-0.02em] text-ink max-md:text-[1.45rem]">
                {product.name}
              </h1>

              <div className="flex flex-wrap items-center gap-2 text-[0.85rem]">
                <div className="flex gap-[0.15rem]" role="img" aria-label={`Rating ${Number(reviewAverage).toFixed(1)} dari 5`}>
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Star
                      key={i}
                      className={`h-4 w-4 ${i < Math.round(reviewAverage) ? 'fill-current text-warning' : 'text-border'}`}
                    />
                  ))}
                </div>
                <span className="text-muted">
                  {reviewCount > 0 ? `${Number(reviewAverage).toFixed(1)} · ${reviewCount} ulasan` : 'Belum ada ulasan'}
                </span>
                <span className="text-border" aria-hidden="true">
                  |
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setTab('ulasan');
                    document.getElementById('ulasan-produk')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }}
                  className="cursor-pointer border-0 bg-transparent px-0 py-1 font-semibold text-primary"
                >
                  {auth ? 'Tambah ulasan Anda' : 'Masuk untuk menulis ulasan'}
                </button>
              </div>

              <div className="mt-2 border-t border-border pt-4">
                {pct > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[0.95rem] text-muted line-through">{formatIDR(product.price)}</span>
                    <span className="rounded-full bg-accent px-2 py-[0.15rem] text-[0.72rem] font-extrabold text-surface">
                      -{pct}%
                    </span>
                  </div>
                )}
                <strong className="text-[2rem] font-extrabold leading-tight tracking-[-0.02em] text-ink max-md:text-[1.7rem]">
                  {formatIDR(effectivePrice(product))}
                </strong>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[0.82rem]">
                <span className={`inline-flex items-center gap-[0.35rem] font-bold ${outOfStock ? 'text-danger' : 'text-success'}`}>
                  <span className={`h-2 w-2 rounded-full ${outOfStock ? 'bg-danger' : 'bg-success'}`} />
                  {outOfStock ? 'Stok habis' : `Tersedia · ${stock} unit`}
                </span>
                {power && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-subtle px-3 py-1 font-bold text-primary">
                    <Zap className="h-3.5 w-3.5" /> Daya: {power}
                  </span>
                )}
                {!outOfStock && stock < 5 && <span className="font-semibold text-warning">Stok terbatas</span>}
              </div>

              {blurb && <p className="m-0 text-[0.88rem] leading-relaxed text-secondary">{blurb}</p>}

              {variantOptions.length > 0 && (
                <div>
                  <p className="m-0 text-[0.92rem] font-extrabold text-ink">
                    Pilih varian:{' '}
                    <span className="font-semibold text-secondary">{variantOptions[variantIdx]?.label}</span>
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {variantOptions.map((v, i) => {
                      const mine = i === variantIdx;
                      const thumb = v.image || product.image;
                      return (
                        <button
                          type="button"
                          key={`${v.label}-${i}`}
                          onClick={() => chooseVariant(i)}
                          aria-pressed={mine}
                          title={v.label}
                          className={`inline-flex items-center gap-2 rounded-2xl border px-3 py-2 text-[0.85rem] font-semibold ${
                            mine
                              ? 'cursor-default border-success bg-success-bg text-success-ink'
                              : 'cursor-pointer border-border bg-surface text-secondary hover:bg-subtle'
                          }`}
                        >
                          {thumb ? (
                            <img src={thumb} alt="" className="block h-7 w-7 rounded-lg object-cover" />
                          ) : (
                            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-subtle text-[0.7rem] font-bold text-muted">
                              {(product.brand || '?')[0]}
                            </span>
                          )}
                          <span className="max-w-32 truncate">{v.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {featureSpecs.length > 0 && (
                <div className="rounded-2xl border border-border bg-subtle/60 px-4 py-3">
                  <p className="m-0 text-[0.68rem] font-extrabold uppercase tracking-[0.14em] text-secondary">
                    Fitur kunci & spesifikasi
                  </p>
                  <dl className="m-0 mt-2 grid gap-1 text-[0.82rem]">
                    {featureSpecs.map((s) => (
                      <div key={s.label} className="flex justify-between gap-3">
                        <dt className="text-secondary">{s.label}</dt>
                        <dd className="m-0 text-right font-semibold text-ink">{s.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              {isBuilder ? (
                <div className="mt-2 flex flex-col gap-2">
                  <button
                    className={btnClasses('primary', null, 'w-full gap-2 py-3 text-[0.85rem] tracking-[0.08em]')}
                    onClick={chooseComponent}
                    disabled={outOfStock}
                  >
                    {outOfStock ? 'STOK HABIS' : slot ? `PILIH UNTUK ${slot.toUpperCase()}` : 'PILIH KOMPONEN'}
                  </button>
                  <button className={btnClasses('secondary', null, 'w-full')} onClick={goBack}>
                    <ArrowLeft className="w-4 h-4" /> Kembali
                  </button>
                </div>
              ) : (
                <div className="mt-2 flex gap-3 max-lg:flex-col">
                  <div className="inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-border bg-surface px-2 py-1 max-lg:w-full max-lg:justify-between">
                    <button
                      type="button"
                      aria-label="Kurangi jumlah"
                      disabled={qty <= 1 || outOfStock}
                      onClick={() => setQty((v) => Math.max(1, v - 1))}
                      className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-ink transition-colors hover:bg-subtle disabled:cursor-default disabled:opacity-30"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span aria-live="polite" className="min-w-8 text-center font-extrabold">
                      {String(qty).padStart(2, '0')}
                    </span>
                    <button
                      type="button"
                      aria-label="Tambah jumlah"
                      disabled={qty >= maxQty || outOfStock}
                      onClick={() => setQty((v) => Math.min(maxQty, v + 1))}
                      className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-ink transition-colors hover:bg-subtle disabled:cursor-default disabled:opacity-30"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  <button
                    className={btnClasses('primary', null, 'flex-1 gap-2 py-3 text-[0.85rem] tracking-[0.08em]')}
                    onClick={add}
                    disabled={outOfStock}
                  >
                    {outOfStock ? 'STOK HABIS' : 'TAMBAH KE KERANJANG'}
                  </button>
                </div>
              )}

              <ul className="m-0 mt-2 grid list-none grid-cols-3 gap-2 p-0 text-[0.72rem] text-secondary max-md:grid-cols-1">
                {[
                  { icon: Truck, text: 'Kirim 1–2 hari kerja' },
                  { icon: ShieldCheck, text: 'Garansi resmi distributor' },
                  { icon: RotateCcw, text: 'Retur 7 hari' },
                ].map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5 shrink-0 text-primary" />
                    {text}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Tab Deskripsi / Spesifikasi / Ulasan */}
          <div className="mt-10 rounded-[28px] border border-border bg-surface px-8 py-6 max-md:mt-7 max-md:px-5">
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList className="justify-center gap-4 md:gap-8" aria-label="Info produk">
                <TabsTab value="deskripsi" className="whitespace-nowrap px-1 max-md:text-[0.74rem]">
                  DESKRIPSI
                </TabsTab>
                <TabsTab value="spesifikasi" className="whitespace-nowrap px-1 max-md:text-[0.74rem]">
                  SPESIFIKASI
                </TabsTab>
                <TabsTab value="ulasan" className="whitespace-nowrap px-1 max-md:text-[0.74rem]">
                  ULASAN ({reviewCount})
                </TabsTab>
              </TabsList>
            </Tabs>

            {tab === 'deskripsi' ? (
              <div className="flex flex-col gap-4 pt-6 text-[0.92rem] leading-relaxed text-secondary">
                <p className="m-0">
                  {product.name} adalah komponen {label} dari {product.brand}
                  {descSpec ? ` dengan spesifikasi utama meliputi ${descSpec}` : ''}. Harga yang tertera adalah{' '}
                  {formatIDR(effectivePrice(product))} per unit.
                </p>
                {blurb && <p className="m-0">{blurb}</p>}
              </div>
            ) : tab === 'spesifikasi' ? (
              <div className="pt-6">
                {specs.length === 0 ? (
                  <p className="m-0 text-[0.9rem] text-secondary">Spesifikasi belum tersedia untuk produk ini.</p>
                ) : (
                  <dl className="m-0 rounded-2xl border border-border px-5 py-2">
                    {specs.map((s) => (
                      <div key={s.label} className="flex justify-between gap-4 border-b border-border py-2 last:border-0">
                        <dt className="text-secondary">{s.label}</dt>
                        <dd className="m-0 text-right font-semibold text-ink">{s.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            ) : (
              <div id="ulasan-produk" className="flex flex-col gap-5 pt-6">
                {reviewsError && <p className="m-0 text-[0.82rem] text-danger">Gagal memuat ulasan. Coba muat ulang halaman.</p>}

                {reviews === null ? (
                  <Skeleton height="120px" />
                ) : reviews.length === 0 ? (
                  <div className="py-4 text-center">
                    <div className="flex justify-center gap-1" role="img" aria-label="Belum ada rating">
                      {[0, 1, 2, 3, 4].map((i) => (
                        <Star key={i} className="h-5 w-5 text-muted" />
                      ))}
                    </div>
                    <p className="text-[0.9rem] text-secondary">Belum ada ulasan untuk produk ini.</p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {reviews.map((review) => (
                      <article key={review._id || review.id} className="rounded-2xl border border-border px-4 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <strong className="block text-[0.9rem] text-ink">{review.user_name || 'Pengguna'}</strong>
                            <span className="text-[0.72rem] text-muted">
                              {review.created_at
                                ? new Date(review.created_at).toLocaleDateString('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Makassar' })
                                : ''}
                            </span>
                          </div>
                          <span className="flex gap-0.5" aria-label={`${review.rating} dari 5 bintang`}>
                            {[1, 2, 3, 4, 5].map((n) => (
                              <Star
                                key={n}
                                className={`h-4 w-4 ${n <= Number(review.rating) ? 'fill-current text-warning' : 'text-border'}`}
                              />
                            ))}
                          </span>
                        </div>
                        <p className="m-0 mt-2 whitespace-pre-wrap text-[0.9rem] text-secondary">{review.comment}</p>
                      </article>
                    ))}
                  </div>
                )}

                <div className="border-t border-border pt-4">
                  {reviewNotice && <p className="m-0 mb-3 text-[0.82rem] font-semibold text-success">{reviewNotice}</p>}

                  {!auth ? (
                    <p className="m-0 text-[0.85rem] text-secondary">
                      <Link to="/login" className="font-semibold text-primary">
                        Masuk
                      </Link>{' '}
                      dulu untuk menulis ulasan.
                    </p>
                  ) : myReview ? (
                    <p className="m-0 text-[0.85rem] text-secondary">
                      Anda sudah mengulas produk ini ({myReview.rating}/5).
                    </p>
                  ) : (
                    <form onSubmit={submitReview} className="flex flex-col gap-3">
                      <p className="m-0 text-[0.9rem] font-extrabold text-ink">Tulis ulasan</p>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            type="button"
                            key={n}
                            onClick={() => setReviewRating(n)}
                            aria-label={`Beri ${n} bintang`}
                            aria-pressed={reviewRating === n}
                            className="cursor-pointer border-0 bg-transparent p-0"
                          >
                            <Star className={`h-6 w-6 ${n <= reviewRating ? 'fill-current text-warning' : 'text-border'}`} />
                          </button>
                        ))}
                        <span className="ms-1 text-[0.8rem] text-muted">{reviewRating}/5</span>
                      </div>
                      <Textarea
                        id="review-comment"
                        value={reviewComment}
                        onChange={(event) => {
                          setReviewComment(event.target.value);
                          setReviewFormError(null);
                        }}
                        rows={3}
                        maxLength={1000}
                        placeholder="Ceritakan pengalamanmu memakai produk ini..."
                        aria-label="Ulasan produk"
                        aria-invalid={Boolean(reviewFormError)}
                        aria-describedby={reviewFormError ? 'review-comment-error' : undefined}
                        className="min-h-[88px] bg-subtle px-3 py-2 text-[0.85rem]"
                      />
                      {reviewFormError && (
                        <p id="review-comment-error" className="m-0 text-[0.78rem] font-semibold text-danger">
                          {reviewFormError.message}
                        </p>
                      )}
                      <button type="submit" className={btnClasses('primary', 'sm', 'self-start')} disabled={reviewBusy}>
                        {reviewBusy ? 'Mengirim…' : 'Kirim Ulasan'}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Produk terkait */}
          {related !== null && related.length > 0 && (
            <section className="mt-10 max-md:mt-7">
              <h2 className="relative m-0 pb-[0.55rem] text-[1.05rem] font-extrabold uppercase tracking-[0.12em] text-ink after:absolute after:bottom-0 after:left-0 after:h-[3px] after:w-12 after:rounded-sm after:bg-primary">
                Produk terkait
              </h2>
              <div className="mt-5 grid grid-cols-4 gap-4 max-[900px]:grid-cols-2 max-md:gap-3">
                {related.map((p) => (
                  <div key={p._id || p.id} className="h-full">
                    <ProductCard product={p} />
                  </div>
                ))}
              </div>
            </section>
          )}
          {related === null && (
            <section className="mt-10 max-md:mt-7">
              <h2 className="relative m-0 pb-[0.55rem] text-[1.05rem] font-extrabold uppercase tracking-[0.12em] text-ink after:absolute after:bottom-0 after:left-0 after:h-[3px] after:w-12 after:rounded-sm after:bg-primary">
                Produk terkait
              </h2>
              <div className="mt-5 grid grid-cols-4 gap-4 max-[900px]:grid-cols-2 max-md:gap-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} height="300px" />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

export default function DetailProduk() {
  return (
    <Shell>
      <ToastProvider>
        <DetailInner />
      </ToastProvider>
    </Shell>
  );
}
