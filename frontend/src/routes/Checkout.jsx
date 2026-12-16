import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  Box,
  Check,
  ChevronDown,
  ChevronLeft,
  CircleAlert,
  CreditCard,
  Pencil,
  Plus,
  QrCode,
  Store,
  TicketPercent,
  Trash2,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import { getCart } from '../lib/cart.js';
import { api, ownerParams } from '../lib/api.js';
import { checkoutOrder } from '../lib/orders.js';
import { createAddress, deleteAddress, formatAddress, listAddresses, updateAddress } from '../lib/addresses.js';
import { effectivePrice, formatIDR } from '../lib/catalog.js';
import { getAuth } from '../lib/session.js';
import { getPaymentConfig, loadSnap, requestSnapToken } from '../lib/payments.js';
import { phoneError } from '../lib/validation.js';
import { DEFAULT_STORE_SETTINGS, getPublicSettings } from '../lib/settings.js';
import { Shell } from '../components/Layout.jsx';
import { Modal } from '../components/Modal.jsx';
import { EmptyState, ErrorState, Skeleton } from '../components/States.jsx';
import { ToastProvider, useToast } from '../components/Toast.jsx';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Checkbox } from '../components/ui/checkbox';
import { RadioGroup, Radio } from '../components/ui/radio-group';
import { btnClasses } from '../components/Button.jsx';
import { CategoryArt } from '../components/ProductCard.jsx';

const cartItemId = (item) => item?.id || item?._id;

const CHECKOUT_STEPS = ['Keranjang', 'Checkout', 'Selesai'];

function CheckoutSteps({ current = 1 }) {
  return (
    <ol
      aria-label="Langkah checkout"
      className="mb-4 flex list-none items-center gap-2 rounded-2xl border border-border bg-surface px-4 py-3 text-[0.75rem] max-md:text-[0.68rem]"
    >
      {CHECKOUT_STEPS.map((step, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <li key={step} className="flex items-center gap-2">
            <span
              className={`inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[0.68rem] font-extrabold ${
                done
                  ? 'bg-primary/15 text-primary'
                  : now
                    ? 'bg-primary text-surface'
                    : 'border border-border bg-surface text-muted'
              }`}
              aria-hidden="true"
            >
              {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <span className={`font-bold ${now ? 'text-ink' : done ? 'text-secondary' : 'text-muted'}`}>
              {step}
            </span>
            {i < CHECKOUT_STEPS.length - 1 && (
              <span className="mx-1 h-px w-4 bg-border md:w-8" aria-hidden="true" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

const METHODS = [
  { key: 'qris', label: 'QRIS', sub: 'QR', provider: 'midtrans', Icon: QrCode },
  { key: 'cc', label: 'Credit Card', sub: 'CC', provider: 'xendit', Icon: CreditCard },
  { key: 'va_bca', label: 'VA BCA', sub: 'VA', provider: 'bca_va', Icon: Wallet },
  { key: 'va_mandiri', label: 'VA Mandiri', sub: 'VA', provider: 'mandiri_va', Icon: Wallet },
];

function thumbOf(p, product) {
  const img = product?.image || p?.image;
  if (img) return <img src={img} alt="" className="size-16 shrink-0 rounded-xl border border-border bg-surface object-contain p-1" />;
  return (
    <span className="size-16 shrink-0 overflow-hidden rounded-xl">
      <CategoryArt category={product?.category || p?.category} compact />
    </span>
  );
}

function CheckoutInner() {
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const preselectedIds = useMemo(() => {
    let ids = location.state?.cartItemIds;
    if (!Array.isArray(ids) || ids.length === 0) {
      try {
        const stored = JSON.parse(sessionStorage.getItem('bw_checkout_selection') || 'null');
        if (Array.isArray(stored) && stored.length > 0) ids = stored;
      } catch {
        // abaikan storage rusak
      }
    }
    return Array.isArray(ids) && ids.length > 0 ? new Set(ids.map(String)) : null;
  }, [location.state]);
  const [cart, setCart] = useState(null);
  const [error, setError] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [addrsAreMock, setAddrsAreMock] = useState(false);
  const [selectedAddrId, setSelectedAddrId] = useState(null);
  const [addrModal, setAddrModal] = useState(false);
  const [addrForm, setAddrForm] = useState(null); // null | {id?} — mode tambah/edit di modal
  const [addrFields, setAddrFields] = useState({ label: '', recipient: '', phone: '', address: '', city: '', is_default: false });
  const [fieldErrors, setFieldErrors] = useState({});
  const [addrBusy, setAddrBusy] = useState(false);
  const [shipping, setShipping] = useState('kurir'); // kurir | pickup
  const [method, setMethod] = useState('va_bca');
  const [showAllMethods, setShowAllMethods] = useState(false);
  const [busy, setBusy] = useState(false);
  const [buildErrors, setBuildErrors] = useState([]);
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState(null);
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoError, setPromoError] = useState(null);
  const [store, setStore] = useState(DEFAULT_STORE_SETTINGS);
  const [payConfig, setPayConfig] = useState(null);

  useEffect(() => {
    let active = true;
    getPaymentConfig()
      .then((config) => { if (active) setPayConfig(config); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await getCart();
        setCart(res.data);
      } catch (e) {
        setError(e);
      }
    })();
    getPublicSettings()
      .then(setStore)
      .catch(() => {
        // Tetap pakai DEFAULT_STORE_SETTINGS bila endpoint gagal.
      });
    refreshAddresses();
  }, []);

  const refreshAddresses = async () => {
    try {
      const { list, isMock } = await listAddresses();
      setAddresses(list);
      setAddrsAreMock(isMock);
      setSelectedAddrId((prev) => {
        if (prev && list.some((a) => (a._id || a.id) === prev)) return prev;
        const def = list.find((a) => a.is_default) || list[0];
        return def ? def._id || def.id : null;
      });
    } catch (e) {
      toast.error(e.message || 'Gagal memuat daftar alamat.');
    }
  };

  const selectedAddress = addresses.find((a) => (a._id || a.id) === selectedAddrId) || null;

  const allCatalogItems = cart?.catalog_items || [];
  const allBuilds = [...(cart?.builder_builds || []), ...(cart?.package_builds || [])];
  // Setelah login/merge, id pilihan bisa saja tidak ada lagi (item digabung).
  // Bila tidak satu pun cocok, jatuh ke semua item keranjang agar checkout tetap jalan.
  const selectionIsPresent = preselectedIds !== null && (
    allCatalogItems.some((item) => preselectedIds.has(String(cartItemId(item))))
    || allBuilds.some((build) => (build.components || []).some((component) => preselectedIds.has(String(cartItemId(component)))))
  );
  const selectionIds = selectionIsPresent ? preselectedIds : null;
  const matchesSelection = (entity) => !selectionIds || selectionIds.has(String(cartItemId(entity)));
  const catalogItems = allCatalogItems.filter(matchesSelection);
  const builds = allBuilds.filter((build) => (build.components || []).some(matchesSelection));
  const itemCount = selectionIds
    ? catalogItems.reduce((s, i) => s + (Number(i.qty) || 0), 0)
      + builds.reduce((s, b) => s + (b.components || []).reduce((x, c) => x + (Number(c.qty) || 0), 0), 0)
    : (cart?.item_count ?? allCatalogItems.reduce((s, i) => s + (Number(i.qty) || 0), 0) + allBuilds.reduce((s, b) => s + (b.components || []).length, 0));

  const subtotal = selectionIds
    ? catalogItems.reduce((s, i) => s + (Number(i.price_snapshot ?? effectivePrice(i.product)) || 0) * (Number(i.qty) || 0), 0)
      + builds.reduce((s, b) => s + (Number(b.total_price ?? 0) || 0), 0)
    : (cart?.total_price ?? 0);
  const ongkir = shipping === 'pickup' ? 0 : Number(store.shipping_fee) || 0;
  const promoDiscount = selectionIds
    ? (promo?.items || [])
      .filter((line) => selectionIds.has(String(line.cart_item_id)))
      .reduce((s, line) => s + (Number(line.discount_amount) || 0), 0)
    : (Number(promo?.discount_amount) || 0);
  const discountedSubtotal = Math.max(0, subtotal - promoDiscount);
  const ccFeeRate = (Number(store.credit_card_service_fee_percent) || 0) / 100;
  const fee = method === 'cc' ? Math.round((discountedSubtotal + ongkir) * ccFeeRate) : 0;
  const total = discountedSubtotal + ongkir + fee;
  const promoItemsById = new Map((promo?.items || []).map((line) => [String(line.cart_item_id), line]));
  const qrisLimit = Number(store.qris_max_amount) || 0;
  const qrisBlocked = total > qrisLimit;

  // Jangan biarkan QRIS tetap terpilih saat total melewati batas.
  useEffect(() => {
    if (qrisBlocked && method === 'qris') setMethod('va_bca');
  }, [qrisBlocked, method]);
  const methodCfg = METHODS.find((m) => m.key === method) || METHODS[2];
  const visibleMethods = showAllMethods ? METHODS : METHODS.slice(0, 3);

  const patchAddrField = (k, v) => {
    setAddrFields((a) => ({ ...a, [k]: v }));
    setFieldErrors((e) => ({ ...e, [k]: null }));
  };

  const validateAddrForm = () => {
    const errs = {};
    const v = addrFields;
    if (!String(v.label || '').trim()) errs.label = 'Label wajib diisi (cth. Rumah/Kantor).';
    if (!String(v.recipient || '').trim()) errs.recipient = 'Nama penerima wajib diisi.';
    const phoneIssue = phoneError(v.phone, { required: true });
    if (phoneIssue) errs.phone = phoneIssue;
    if (!String(v.address || '').trim()) errs.address = 'Alamat lengkap wajib diisi.';
    if (!String(v.city || '').trim()) errs.city = 'Kota wajib diisi.';
    setFieldErrors(errs);
    return { ok: Object.keys(errs).length === 0, errs };
  };

  const openAddrForm = (existing = null) => {
    setFieldErrors({});
    setAddrFields(
      existing
        ? { label: existing.label || '', recipient: existing.recipient || '', phone: existing.phone || '', address: existing.address || '', city: existing.city || '', is_default: Boolean(existing.is_default) }
        : { label: '', recipient: '', phone: '', address: '', city: '', is_default: addresses.length === 0 },
    );
    setAddrForm(existing ? { id: existing._id || existing.id } : {});
  };

  const saveAddrForm = async () => {
    const { ok, errs } = validateAddrForm();
    if (!ok) {
      toast.error(errs._global || 'Lengkapi alamat dulu.');
      return;
    }
    setAddrBusy(true);
    try {
      const payload = { ...addrFields, label: addrFields.label.trim(), recipient: addrFields.recipient.trim(), phone: addrFields.phone.trim(), address: addrFields.address.trim(), city: addrFields.city.trim() };
      let savedId = null;
      if (addrForm?.id) {
        const res = await updateAddress(addrForm.id, payload);
        savedId = res.data?._id || res.data?.id || addrForm.id;
        toast.success('Alamat berhasil diubah.');
      } else {
        const res = await createAddress(payload);
        savedId = res.data?._id || res.data?.id;
        toast.success('Alamat berhasil ditambahkan.');
      }
      setAddrForm(null);
      await refreshAddresses();
      if (savedId) setSelectedAddrId(savedId);
    } catch (e) {
      if (e.fields) setFieldErrors(e.fields);
      toast.error(e.payload?.message || e.message || 'Gagal menyimpan alamat.');
    } finally {
      setAddrBusy(false);
    }
  };

  const removeAddress = async (id) => {
    setAddrBusy(true);
    try {
      await deleteAddress(id);
      toast.success('Alamat dihapus.');
      await refreshAddresses();
    } catch (e) {
      toast.error(e.message || 'Gagal menghapus alamat.');
    } finally {
      setAddrBusy(false);
    }
  };

  const applyPromo = async () => {
    const code = promoInput.trim();
    if (!code || promoBusy) return;
    setPromoBusy(true);
    setPromoError(null);
    try {
      const res = await api.post('/promo-codes/validate', { body: { ...ownerParams(), code } });
      setPromo(res.data || null);
      setPromoInput(res.data?.code || code.toUpperCase());
      toast.success(res.message || 'Kode promo diterapkan.');
    } catch (e) {
      setPromo(null);
      setPromoError(e.payload?.message || e.message || 'Kode promo tidak valid.');
    } finally {
      setPromoBusy(false);
    }
  };

  const removePromo = () => {
    setPromo(null);
    setPromoError(null);
    setPromoInput('');
  };

  const submit = async () => {
    if (busy) return; // kunci anti double-order
    if (!getAuth()?.token) {
      navigate('/login', {
        replace: true,
        state: { from: '/checkout', info: 'Masuk atau daftar dulu untuk menyelesaikan pembayaran.' },
      });
      return;
    }
    if (method === 'qris' && qrisBlocked) {
      toast.error(`QRIS melebihi batas maksimal (${formatIDR(qrisLimit)}). Pilih metode lain.`);
      return;
    }
    if (!selectedAddress) {
      setAddrModal(true);
      toast.error('Pilih atau tambah alamat pengiriman dulu.');
      return;
    }
    setBusy(true);
    setBuildErrors([]);
    try {
      // Kirim address_id bila alamat berasal dari server; mode mock/legacy
      // mengirim string alamat. shipping_fee hanya untuk fallback mock —
      // backend selalu menghitung ulang ongkir dan service fee.
      const body = {
        shipping_method: shipping === 'pickup' ? 'pickup' : 'courier',
        shipping_fee: ongkir + fee,
        gateway_provider: methodCfg.provider,
        payment_method: method === 'qris' ? 'qris' : method === 'cc' ? 'credit_card' : 'bank_transfer',
      };
      if (promo?.code) body.promo_code = promo.code;
      if (selectionIds) body.cart_item_ids = [...selectionIds];
      if (addrsAreMock) body.shipping_address = formatAddress(selectedAddress);
      else body.address_id = selectedAddress._id || selectedAddress.id;
      const res = await checkoutOrder(body);
      const orderId = res.data?.order?.id || res.data?.order?._id;
      try {
        sessionStorage.removeItem('bw_checkout_selection');
      } catch {
        // abaikan
      }
      // Bila gateway aktif, buka pembayaran langsung dari halaman checkout.
      if (orderId && payConfig?.gateway?.enabled) {
        try {
          const gateway = payConfig.gateway;
          const snap = await loadSnap(gateway.snap_script_url, gateway.client_key);
          const tokenRes = await requestSnapToken(orderId);
          const token = tokenRes.data?.snap_token;
          if (!token) throw new Error('Token pembayaran tidak tersedia.');

          await new Promise((resolve) => {
            snap.pay(token, {
              onSuccess: () => resolve(),
              onPending: () => resolve(),
              onError: () => resolve(),
              onClose: () => resolve(),
            });
          });
        } catch (e) {
          toast.error(e.payload?.message || e.message || 'Gagal membuka pembayaran Midtrans.');
        }
      }
      if (!orderId || !payConfig?.gateway?.enabled) {
        toast.success('Checkout berhasil! Lanjut ke pembayaran.');
      }
      navigate(orderId ? `/pesanan/${orderId}` : '/pesanan');
    } catch (e) {
      const builds422 = e.payload?.builds || e.fields?.builds;
      if (e.status === 422 && Array.isArray(builds422)) {
        setBuildErrors(builds422);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (e.status === 403 && (e.payload?.email_verified === false || /verifikasi/i.test(e.payload?.message || ''))) {
        toast.error('Verifikasi email dulu sebelum checkout.');
        navigate('/verifikasi-email', { state: { from: '/checkout' } });
      } else {
        toast.error(e.payload?.message || e.message || 'Checkout gagal.');
      }
    } finally {
      setBusy(false);
    }
  };

  const inputCls = (bad) =>
    `w-full bg-subtle border rounded-xl px-3 py-2 text-[0.85rem] text-ink outline-none focus:border-primary ${bad ? 'border-danger' : 'border-border'}`;

  if (!getAuth()?.token) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: '/checkout',
          info: 'Masuk atau daftar dulu untuk menyelesaikan pembayaran. Keranjang dan item pilihanmu tetap tersimpan.',
        }}
      />
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-5 py-6 max-md:px-4 max-md:pb-6">
      <div className="hidden md:flex items-center gap-2 text-[0.82rem] mb-3">
        <Link to="/keranjang" className="inline-flex min-h-9 items-center gap-1 py-1 text-secondary no-underline font-semibold">
          <ChevronLeft className="w-4 h-4" /> Keranjang
        </Link>
        <span className="text-muted">/</span>
        <span className="text-ink font-bold">Checkout</span>
      </div>

      {/* Mobile: tombol back bubble, sticky di bawah navbar */}
      <div className="md:hidden sticky top-[48px] z-30 -mx-4 px-4 py-2 bg-bg/85 backdrop-blur-sm mb-1">
        <div className="flex items-center gap-2.5">
          <Link
            to="/keranjang"
            aria-label="Kembali ke keranjang"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface border border-border shadow-md text-ink no-underline shrink-0 active:scale-95"
          >
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <span className="font-extrabold text-ink text-[0.95rem]">Checkout</span>
        </div>
      </div>

      {error ? (
        <ErrorState message={error.message} onRetry={() => window.location.reload()} />
      ) : cart === null ? (
        <div className="flex flex-col gap-3">
          <Skeleton height="120px" />
          <Skeleton height="200px" />
        </div>
      ) : itemCount === 0 ? (
        <EmptyState title="Tidak ada yang di-checkout">
          <p className="text-[0.85rem]">Keranjangmu kosong. Tambah komponen dulu sebelum checkout.</p>
          <div className="flex gap-2 justify-center mt-2">
            <Link to="/keranjang" className={btnClasses('primary', 'sm')}>
              Kembali ke Keranjang
            </Link>
          </div>
        </EmptyState>
      ) : (
        <>
        <CheckoutSteps current={1} />
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
          <div className="flex flex-col gap-5 min-w-0">
            {buildErrors.length > 0 && (
              <div className="bg-danger/10 border border-danger/30 rounded-2xl px-4 py-3" role="alert">
                <p className="m-0 mb-1.5 flex items-center gap-2 text-danger font-extrabold text-[0.85rem]">
                  <CircleAlert className="w-4 h-4" /> Rakitan tidak lagi kompatibel — order tidak dibuat
                </p>
                <ul className="m-0 pl-5 text-[0.83rem] text-danger flex flex-col gap-1">
                  {buildErrors.map((b) => (
                    <li key={b.build_id}>
                      <strong>{b.build_name || b.build_id}</strong>
                      <ul className="pl-4">
                        {(b.errors || []).map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
                <Link to="/keranjang" className={`${btnClasses('secondary', 'sm')} mt-2`}>
                  Perbaiki di Keranjang
                </Link>
              </div>
            )}

            {/* Alamat Pengiriman (display ala mockup + modal Daftar Alamat) */}
            <section className="bg-surface border border-border rounded-3xl px-5 py-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="m-0 text-[0.8rem] font-extrabold uppercase tracking-[0.1em] text-secondary">Alamat Pengiriman</h2>
                <button
                  className={`${btnClasses('secondary', 'sm')}${addresses.length === 0 ? ' max-sm:hidden' : ''}`}
                  onClick={() => {
                    setAddrForm(null);
                    if (addresses.length === 0) openAddrForm();
                    setAddrModal(true);
                  }}
                >
                  {addresses.length > 0 ? 'Ubah' : (<><Plus className="w-3.5 h-3.5" /> Tambah Alamat</>)}
                </button>
              </div>
              {selectedAddress ? (
                <div className="mt-3 pt-3 border-t border-border">
                  <p className="m-0 text-[0.9rem] font-bold">
                    {selectedAddress.label} <span className="text-muted font-normal">|</span>{' '}
                    <span className="text-secondary font-semibold">+{String(selectedAddress.phone || '').replace(/^\+/, '')}</span>{' '}
                    {selectedAddress.is_default && (
                      <span className="ml-1 bg-primary/10 text-primary rounded-full px-2 py-0.5 text-[0.7rem] font-extrabold">Alamat Utama</span>
                    )}
                  </p>
                  <p className="m-0 mt-1 text-[0.85rem] text-secondary">
                    {selectedAddress.address}, {selectedAddress.city}
                  </p>
                  <p className="m-0 mt-0.5 text-[0.75rem] text-muted">Penerima: {selectedAddress.recipient}</p>
                </div>
              ) : (
                <div className="mt-3 pt-3 border-t border-border flex flex-col gap-2">
                  <p className="m-0 text-[0.85rem] text-secondary">Belum ada alamat. Tambah dulu sebelum checkout.</p>
                  <button
                    className={`${btnClasses('primary', 'sm', 'w-full justify-center')} sm:hidden`}
                    onClick={() => { setAddrForm(null); openAddrForm(); setAddrModal(true); }}
                  >
                    <Plus className="w-4 h-4" /> Tambah Alamat
                  </button>
                </div>
              )}
              <Link to="/alamat" className="mt-2 inline-flex min-h-9 items-center gap-1 py-1 text-[0.78rem] font-semibold text-primary no-underline">
                Kelola semua alamat
              </Link>
            </section>

            <Modal open={addrModal} title={addrForm ? (addrForm.id ? 'Ubah Alamat' : 'Tambah Alamat') : 'Daftar Alamat'} onClose={() => { setAddrModal(false); setAddrForm(null); }}>
              {addrForm ? (
                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block text-[0.78rem] font-bold text-secondary">
                      Label <span className="font-normal text-muted">(Rumah/Kantor)</span>
                      <Input
                        id="chk-label"
                        value={addrFields.label}
                        onChange={(e) => patchAddrField('label', e.target.value)}
                        placeholder="Rumah"
                        aria-invalid={Boolean(fieldErrors.label)}
                        aria-describedby={fieldErrors.label ? 'chk-label-error' : undefined}
                        className="mt-1 h-auto bg-subtle px-3 py-2 text-[0.85rem]"
                      />
                      {fieldErrors.label && <span id="chk-label-error" className="text-danger font-semibold">{fieldErrors.label}</span>}
                    </label>
                    <label className="block text-[0.78rem] font-bold text-secondary">
                      Nama penerima
                      <Input
                        id="chk-recipient"
                        value={addrFields.recipient}
                        onChange={(e) => patchAddrField('recipient', e.target.value)}
                        placeholder="Nama lengkap"
                        aria-invalid={Boolean(fieldErrors.recipient)}
                        aria-describedby={fieldErrors.recipient ? 'chk-recipient-error' : undefined}
                        className="mt-1 h-auto bg-subtle px-3 py-2 text-[0.85rem]"
                      />
                      {fieldErrors.recipient && <span id="chk-recipient-error" className="text-danger font-semibold">{fieldErrors.recipient}</span>}
                    </label>
                    <label className="block text-[0.78rem] font-bold text-secondary sm:col-span-2">
                      No. telepon
                      <Input
                        id="chk-phone"
                        value={addrFields.phone}
                        onChange={(e) => patchAddrField('phone', e.target.value)}
                        placeholder="08xxxxxxxxxx"
                        inputMode="tel"
                        aria-invalid={Boolean(fieldErrors.phone)}
                        aria-describedby={fieldErrors.phone ? 'chk-phone-error' : undefined}
                        className="mt-1 h-auto bg-subtle px-3 py-2 text-[0.85rem]"
                      />
                      {fieldErrors.phone && <span id="chk-phone-error" className="text-danger font-semibold">{fieldErrors.phone}</span>}
                    </label>
                    <label className="block text-[0.78rem] font-bold text-secondary sm:col-span-2">
                      Alamat lengkap
                      <Textarea
                        id="chk-address"
                        value={addrFields.address}
                        onChange={(e) => patchAddrField('address', e.target.value)}
                        placeholder="Jalan, nomor rumah, patokan"
                        rows={2}
                        aria-invalid={Boolean(fieldErrors.address)}
                        aria-describedby={fieldErrors.address ? 'chk-address-error' : undefined}
                        className="mt-1 min-h-[64px] bg-subtle px-3 py-2 text-[0.85rem]"
                      />
                      {fieldErrors.address && <span id="chk-address-error" className="text-danger font-semibold">{fieldErrors.address}</span>}
                    </label>
                    <label className="block text-[0.78rem] font-bold text-secondary sm:col-span-2">
                      Kota
                      <Input
                        id="chk-city"
                        value={addrFields.city}
                        onChange={(e) => patchAddrField('city', e.target.value)}
                        placeholder="Kota / kabupaten"
                        aria-invalid={Boolean(fieldErrors.city)}
                        aria-describedby={fieldErrors.city ? 'chk-city-error' : undefined}
                        className="mt-1 h-auto bg-subtle px-3 py-2 text-[0.85rem]"
                      />
                      {fieldErrors.city && <span id="chk-city-error" className="text-danger font-semibold">{fieldErrors.city}</span>}
                    </label>
                    <label className="sm:col-span-2 inline-flex items-center gap-2 text-[0.82rem] font-semibold cursor-pointer">
                      <Checkbox
                        checked={Boolean(addrFields.is_default)}
                        onCheckedChange={(checked) => patchAddrField('is_default', checked === true)}
                      />
                      Jadikan alamat utama
                    </label>
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button className={btnClasses('secondary', 'sm')} disabled={addrBusy} onClick={() => setAddrForm(null)}>
                      Kembali
                    </button>
                    <button className={btnClasses('primary', 'sm')} disabled={addrBusy} onClick={saveAddrForm}>
                      <Check className="w-4 h-4" /> {addrBusy ? 'Menyimpan…' : 'Simpan Alamat'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {fieldErrors._global && <p className="m-0 text-danger text-[0.82rem] font-semibold">{fieldErrors._global}</p>}
                  {addresses.length === 0 && (
                    <p className="m-0 text-[0.85rem] text-secondary">Belum ada alamat tersimpan.</p>
                  )}
                  <RadioGroup
                    value={selectedAddrId}
                    onValueChange={(v) => setSelectedAddrId(v)}
                    aria-label="Pilih alamat pengiriman"
                    className="gap-3"
                  >
                    {addresses.map((a) => {
                      const aid = a._id || a.id;
                      return (
                        <div key={aid} className="flex items-start gap-2">
                          <Radio value={aid} className="min-w-0 flex-1">
                            <span className="block truncate text-[0.88rem] font-bold text-ink">
                              {a.label} <span className="font-normal text-muted">|</span> +
                              {String(a.phone || '').replace(/^\+/, '')}
                            </span>
                            {a.is_default && (
                              <span className="mt-1 inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-[0.65rem] font-extrabold text-primary">
                                ALAMAT UTAMA
                              </span>
                            )}
                            <span className="mt-1 block text-[0.82rem] text-secondary">
                              {a.address}, {a.city} <span className="text-muted">· {a.recipient}</span>
                            </span>
                          </Radio>
                          <span className="flex shrink-0 flex-col gap-1 pt-1">
                            <button
                              onClick={() => openAddrForm(a)}
                              disabled={addrBusy}
                              aria-label={`Ubah alamat ${a.label}`}
                              title="Ubah alamat"
                              className="inline-flex size-9 items-center justify-center rounded-full border border-primary/30 text-primary transition-colors hover:bg-primary/10 disabled:opacity-50"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => removeAddress(aid)}
                              disabled={addrBusy}
                              aria-label={`Hapus alamat ${a.label}`}
                              title="Hapus alamat"
                              className="inline-flex size-9 items-center justify-center rounded-full border border-danger/30 text-danger transition-colors hover:bg-danger/10 disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </span>
                        </div>
                      );
                    })}
                  </RadioGroup>
                  <button
                    className={btnClasses('cta', 'sm', 'justify-center')}
                    disabled={addrBusy || addresses.length >= 10}
                    title={addresses.length >= 10 ? 'Maksimal 10 alamat' : 'Tambah alamat baru'}
                    onClick={() => openAddrForm()}
                  >
                    <Plus className="w-4 h-4" /> Tambah Alamat
                  </button>
                  {addresses.length >= 10 && <p className="m-0 text-[0.75rem] text-muted">Maksimal 10 alamat per akun.</p>}
                </div>
              )}
            </Modal>

            {/* Detail pesanan */}
            <section className="bg-surface border border-border rounded-3xl px-5 py-4">
              <h2 className="m-0 text-[0.8rem] font-extrabold uppercase tracking-[0.1em] text-secondary">Detail Pesanan</h2>
              <ul className="m-0 mt-2 p-0 list-none">
                {catalogItems.map((item) => {
                  const p = item.product || {};
                  const promoLine = promoItemsById.get(String(cartItemId(item)));
                  const lineDiscount = Number(promoLine?.discount_amount) || 0;
                  return (
                    <li key={cartItemId(item)} className="flex items-center gap-3 py-2.5 border-t border-border">
                      {thumbOf(item, p)}
                      <span className="flex-1 min-w-0">
                        <span className="block font-bold text-[0.9rem] truncate">{p.name || 'Produk'}</span>
                        <span className="block text-success font-extrabold">{formatIDR(item.price_snapshot ?? effectivePrice(p))}</span>
                        {lineDiscount > 0 && (
                          <span className="block text-[0.72rem] font-semibold text-success">Hemat {formatIDR(lineDiscount)}</span>
                        )}
                        <span className="block text-[0.75rem] text-muted">Jumlah: {item.qty || 1}</span>
                      </span>
                    </li>
                  );
                })}
                {builds.map((b) => (
                  <li key={b.build_id} className="flex items-center gap-3 py-2.5 border-t border-border">
                    <span className="w-16 h-16 rounded-xl bg-subtle inline-flex items-center justify-center shrink-0">
                      <Box className="w-6 h-6 text-secondary" />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-bold text-[0.9rem] truncate">{b.build_name || 'Rakitan PC'}</span>
                      <span className="block text-success font-extrabold">{formatIDR(b.total_price ?? 0)}</span>
                      <span className="block text-[0.75rem] text-muted">Rakitan · {(b.components || []).length} komponen</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Pengiriman */}
            <section className="bg-surface border border-border rounded-3xl px-5 py-4">
              <h2 className="m-0 text-[0.8rem] font-extrabold uppercase tracking-[0.1em] text-secondary">Pilih Pengiriman</h2>
              <p className="m-0 mt-1 text-[0.8rem] text-secondary">Estimasi tiba 2–3 hari untuk pengiriman kurir.</p>
              <RadioGroup value={shipping} onValueChange={(v) => setShipping(v)} aria-label="Pilih pengiriman" className="mt-3">
                <Radio value="kurir">
                  <span className="flex items-center gap-3">
                    <Truck className="w-5 h-5 shrink-0 text-secondary" />
                    <span className="min-w-0 flex-1">
                      <strong className="block text-[0.88rem] text-ink">Kurir — Reguler</strong>
                      <span className="block text-[0.75rem] text-muted">Estimasi tiba 2–3 hari</span>
                    </span>
                    <strong className="whitespace-nowrap text-[0.88rem] text-ink">{formatIDR(store.shipping_fee)}</strong>
                  </span>
                </Radio>
                <Radio value="pickup">
                  <span className="flex items-center gap-3">
                    <Store className="w-5 h-5 shrink-0 text-secondary" />
                    <span className="min-w-0 flex-1">
                      <strong className="block text-[0.88rem] text-ink">[TOKO] - BuildWise</strong>
                      <span className="block text-[0.75rem] text-muted">Ambil di toko, hari ini</span>
                    </span>
                    <strong className="whitespace-nowrap text-[0.88rem] text-ink">{formatIDR(0)}</strong>
                  </span>
                </Radio>
              </RadioGroup>
              <p className="m-0 mt-3 text-[0.78rem] text-success bg-success/10 border border-success/30 rounded-xl px-3 py-2">
                *biaya pengiriman sudah termasuk asuransi
              </p>
            </section>
          </div>

          {/* Ringkasan */}
          <aside className="bg-surface border border-border rounded-3xl px-5 py-4 lg:sticky lg:top-[76px]">
            <h2 className="m-0 text-[0.8rem] font-extrabold uppercase tracking-[0.1em] text-secondary">Ringkasan Pembelian</h2>

            <div className="mt-3 pt-3 border-t border-border">
              <p className="m-0 flex items-center gap-1 text-[0.78rem] font-bold text-secondary">
                <TicketPercent className="w-3.5 h-3.5" /> Kode Promo
              </p>
              {promo ? (
                <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-success/40 bg-success/10 px-3 py-2">
                  <span className="min-w-0">
                    <strong className="block text-[0.85rem] text-success-ink">{promo.code}</strong>
                    <span className="block text-[0.72rem] text-secondary">Hemat {formatIDR(promoDiscount)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={removePromo}
                    aria-label="Lepas kode promo"
                    className="inline-flex items-center justify-center w-6 h-6 rounded-full border border-success/40 bg-transparent text-success-ink cursor-pointer hover:bg-success/20"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      value={promoInput}
                      onChange={(e) => { setPromoInput(e.target.value.toUpperCase()); setPromoError(null); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyPromo(); } }}
                      placeholder="cth. GAMING10"
                      className={`${inputCls(false)} font-mono uppercase tracking-wide`}
                      aria-label="Kode promo"
                    />
                    <button
                      type="button"
                      className={btnClasses('secondary', 'sm', 'shrink-0')}
                      disabled={promoBusy || !promoInput.trim()}
                      onClick={applyPromo}
                    >
                      {promoBusy ? '…' : 'Terapkan'}
                    </button>
                  </div>
                  {promoError && <p className="m-0 mt-1 text-[0.75rem] font-semibold text-danger">{promoError}</p>}
                </>
              )}
            </div>

            <div className="flex justify-between text-[0.85rem] mt-3 pt-3 border-t border-border">
              <span className="text-secondary">Item</span>
              <strong>{itemCount}</strong>
            </div>
            <div className="flex justify-between text-[0.85rem] mt-2">
              <span className="text-secondary">Subtotal</span>
              <strong>{formatIDR(subtotal)}</strong>
            </div>
            {promoDiscount > 0 && (
              <div className="flex justify-between text-[0.85rem] mt-2">
                <span className="text-secondary">Diskon ({promo?.code})</span>
                <strong className="text-success">-{formatIDR(promoDiscount)}</strong>
              </div>
            )}
            <div className="flex justify-between text-[0.85rem] mt-2">
              <span className="text-secondary">Ongkos Kirim</span>
              <strong>{formatIDR(ongkir)}</strong>
            </div>
            {fee > 0 && (
              <div className="flex justify-between text-[0.85rem] mt-2">
                <span className="text-secondary">Biaya layanan CC ({store.credit_card_service_fee_percent}%)</span>
                <strong>{formatIDR(fee)}</strong>
              </div>
            )}
            <div className="flex justify-between text-[0.85rem] mt-2">
              <span className="text-secondary">Total Tagihan</span>
              <strong>{formatIDR(total)}</strong>
            </div>

            <h3 className="m-0 mt-4 pt-3 border-t border-border text-[0.8rem] font-extrabold uppercase tracking-[0.08em] text-secondary">
              Metode Pembayaran
            </h3>
            <RadioGroup value={method} onValueChange={(v) => setMethod(v)} aria-label="Metode pembayaran" className="mt-2">
              {visibleMethods.map(({ key, label: methodLabel, sub, Icon }) => {
                const disabled = key === 'qris' && qrisBlocked;

                return (
                  <Radio key={key} value={key} disabled={disabled} className="px-4 py-2.5">
                    <span className="flex items-center gap-3">
                      <Icon className="w-5 h-5 text-secondary shrink-0" />
                      <span className="min-w-0 flex-1">
                        <strong className="block text-[0.85rem] text-ink">{methodLabel}</strong>
                        <span className="block text-[0.72rem] text-muted">{sub}</span>
                        {disabled && (
                          <span className="mt-1 block rounded-lg bg-danger/10 px-2 py-1 text-[0.72rem] font-semibold text-danger">
                            Melebihi batas maksimal ({formatIDR(qrisLimit)})
                          </span>
                        )}
                      </span>
                    </span>
                  </Radio>
                );
              })}
            </RadioGroup>
            {!showAllMethods ? (
              <button onClick={() => setShowAllMethods(true)} className="mt-2 inline-flex min-h-10 w-full items-center justify-center gap-1 border-0 bg-transparent text-[0.82rem] font-bold text-primary">
                Lihat Semua <ChevronDown className="w-3.5 h-3.5" />
              </button>
            ) : null}

            <button
              className={btnClasses('cta', null, 'w-full mt-4 justify-center max-lg:hidden')}
              disabled={busy || (method === 'qris' && qrisBlocked)}
              title={method === 'qris' && qrisBlocked ? `QRIS melebihi batas maksimal (${formatIDR(qrisLimit)})` : 'Buat pesanan dan lanjut ke pembayaran'}
              onClick={submit}
            >
              {busy ? 'Memproses…' : 'Bayar Sekarang'}
            </button>
          </aside>
        </div>
        </>
      )}

      {/* Mobile: bar Total + Bayar statis di paling bawah (tidak sticky) */}
      {!error && cart !== null && itemCount > 0 && (
        <div className="md:hidden -mx-4 px-4 mt-4 pb-[max(0.9rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-3 bg-surface border border-border rounded-2xl px-4 py-3 shadow-[0_-8px_24px_rgba(23,20,39,0.12)]">
            <div className="min-w-0">
              <p className="m-0 text-[0.68rem] font-bold tracking-[0.06em] text-muted">TOTAL</p>
              <strong className="block truncate text-[0.95rem]">{formatIDR(total)}</strong>
            </div>
            <button
              className={btnClasses('cta', 'sm', 'flex-1 justify-center')}
              disabled={busy || (method === 'qris' && qrisBlocked)}
              title={method === 'qris' && qrisBlocked ? `QRIS melebihi batas maksimal (${formatIDR(qrisLimit)})` : 'Buat pesanan dan lanjut ke pembayaran'}
              onClick={submit}
            >
              {busy ? 'Memproses…' : 'Bayar Sekarang'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Checkout() {
  return (
    <Shell hideBottomNav hideFooter>
      <ToastProvider>
        <CheckoutInner />
      </ToastProvider>
    </Shell>
  );
}
