import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleAlert, Package, ReceiptText, Search } from 'lucide-react';
import { cancelOrder, listOrders } from '../lib/orders.js';
import { effectivePrice, formatIDR } from '../lib/catalog.js';
import { AccountLayout } from '../components/account/AccountLayout.jsx';
import { CategoryArt } from '../components/ProductCard.jsx';
import { EmptyState, ErrorState, Skeleton } from '../components/States.jsx';
import { ToastProvider, useToast } from '../components/Toast.jsx';
import { btnClasses } from '../components/Button.jsx';
import { Modal } from '../components/Modal.jsx';
import { Input } from '../components/ui/input';

const EXPIRY_MS = 24 * 3600e3;

function isExpired(order) {
  if (order?.status !== 'pending' || !order?.created_at) return false;
  return Date.now() - new Date(order.created_at).getTime() > EXPIRY_MS;
}

function statusOf(order) {
  if (order.status === 'pending' && isExpired(order)) return 'expired';
  return order.status; // pending | processing | shipped | delivered | refunded | cancelled
}

// Model Mongo diserialisasi dengan `id`; `_id` hanya ada pada fallback mock.
const idOf = (entity) => entity?.id || entity?._id;

const CHIPS = [
  { key: 'semua', label: 'Semua' },
  { key: 'proses', label: 'Dalam Proses', match: ['processing', 'shipped'] },
  { key: 'lunas', label: 'Sudah Dibayar', match: ['delivered'] },
  { key: 'refund', label: 'Refunded', match: ['refunded'] },
  { key: 'kedaluwarsa', label: 'Kadaluarsa', match: ['expired'] },
  { key: 'menunggu', label: 'Menunggu', match: ['pending'] },
  { key: 'batal', label: 'Dibatalkan', match: ['cancelled'] },
];

const BADGES = {
  pending: 'bg-warning/15 text-warning border-warning/40',
  expired: 'bg-danger/10 text-danger border-danger/30',
  processing: 'bg-primary/10 text-primary border-primary/30',
  shipped: 'bg-primary/10 text-primary border-primary/30',
  delivered: 'bg-success/15 text-success border-success/30',
  refunded: 'bg-info/10 text-info border-info/30',
  cancelled: 'bg-subtle text-muted border-border',
};

const BADGE_LABEL = {
  pending: 'Menunggu Pembayaran',
  expired: 'Kadaluarsa',
  processing: 'Dalam Proses',
  shipped: 'Dalam Proses',
  delivered: 'Sudah Dibayar',
  refunded: 'Refunded',
  cancelled: 'Dibatalkan',
};

function fmtDateTime(v) {
  try {
    return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(v));
  } catch {
    return '-';
  }
}

function PesananInner() {
  const toast = useToast();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState(null);
  const [q, setQ] = useState('');
  const [chip, setChip] = useState('semua');
  const [busyId, setBusyId] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);

  const refresh = async () => {
    try {
      const res = await listOrders();
      setOrders(res.data || []);
      setError(null);
    } catch (e) {
      setError(e);
      setOrders([]);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const chipCounts = useMemo(() => {
    const counts = { semua: (orders || []).length };
    for (const c of CHIPS) {
      if (!c.match) continue;
      counts[c.key] = (orders || []).filter((o) => c.match.includes(statusOf(o))).length;
    }
    return counts;
  }, [orders]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return (orders || []).filter((o) => {
      const st = statusOf(o);
      const chipCfg = CHIPS.find((c) => c.key === chip);
      if (chipCfg?.match && !chipCfg.match.includes(st)) return false;
      if (!query) return true;
      const hay = [o.order_number, ...(o.items || []).map((i) => i.product?.name || i.build_name || '')].join(' ').toLowerCase();
      return hay.includes(query);
    });
  }, [orders, q, chip]);

  const cancel = async (order) => {
    setBusyId(idOf(order));
    try {
      await cancelOrder(idOf(order));
      toast.success('Pesanan dibatalkan, stok dikembalikan.');
      await refresh();
    } catch (e) {
      toast.error(e.message || 'Gagal membatalkan.');
    } finally {
      setBusyId(null);
      setCancelTarget(null);
    }
  };

  return (
    <div className="pb-6">
      <section className="rounded-3xl border border-border bg-surface px-6 py-5 max-md:px-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
          <div>
            <p className="m-0 inline-flex items-center gap-1.5 text-[0.66rem] font-extrabold uppercase tracking-[0.16em] text-primary">
              <ReceiptText className="h-3.5 w-3.5" /> Akun pembeli
            </p>
            <h1 className="m-0 mt-1.5 text-[1.35rem] font-extrabold leading-tight text-ink">Daftar Transaksi</h1>
          </div>
          {orders !== null && (
            <span className="rounded-full bg-subtle px-3 py-1 text-[0.78rem] font-bold text-primary">
              {orders.length} pesanan
            </span>
          )}
        </div>

        <label className="mt-4 flex min-h-11 items-center gap-2 rounded-full border border-border bg-subtle px-4 py-2">
          <Search className="h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nomor atau nama produk"
            aria-label="Cari transaksi"
            className="h-auto flex-1 border-0 bg-transparent px-0 py-0 text-[0.88rem] text-ink shadow-none placeholder:text-placeholder focus-visible:ring-0 md:text-[0.88rem]"
          />
        </label>

        <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Filter status">
          {CHIPS.map((c) => {
            const active = chip === c.key;
            return (
              <button
                key={c.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setChip(c.key)}
                className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-[0.74rem] font-bold transition-colors ${
                  active
                    ? 'border-transparent bg-primary text-surface'
                    : 'border-border bg-surface text-secondary hover:border-primary/40 hover:text-ink'
                }`}
              >
                {c.label}
                {orders !== null && (
                  <span className={`tabular-nums text-[0.68rem] ${active ? 'text-surface/70' : 'text-muted'}`}>
                    {chipCounts[c.key] ?? 0}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-col gap-3">
          {error ? (
            <ErrorState message={error.message} onRetry={refresh} />
          ) : orders === null ? (
            <>
              <Skeleton height="150px" />
              <Skeleton height="150px" />
            </>
          ) : filtered.length === 0 ? (
            <EmptyState title={orders.length === 0 ? 'Belum ada transaksi' : 'Tidak ada transaksi yang cocok'}>
              <Package className="mx-auto mb-3 h-9 w-9 text-muted" strokeWidth={1.5} />
              <p className="text-[0.85rem]">
                {orders.length === 0 ? 'Checkout keranjangmu untuk membuat pesanan pertama.' : 'Coba kata kunci atau filter lain.'}
              </p>
              {orders.length === 0 && (
                <Link to="/keranjang" className={`${btnClasses('primary', 'sm')} mt-2`}>
                  Ke Keranjang
                </Link>
              )}
            </EmptyState>
          ) : (
            filtered.map((o) => {
              const st = statusOf(o);
              const first = o.items?.[0];
              const firstProduct = first?.product || {};
              const rest = (o.items || []).length - 1;
              return (
                <article
                  key={idOf(o) || o.order_number}
                  className="rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-primary/40"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[0.7rem] font-extrabold ${BADGES[st]}`}>
                      {BADGE_LABEL[st]}
                    </span>
                    <span className="font-mono text-[0.76rem] font-semibold text-muted">#{o.order_number}</span>
                    <span className="ml-auto text-[0.74rem] text-muted">{fmtDateTime(o.created_at)}</span>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <span className="size-14 shrink-0 overflow-hidden rounded-xl">
                      {firstProduct.image ? (
                        <img src={firstProduct.image} alt="" className="h-full w-full bg-surface object-contain p-1" />
                      ) : (
                        <CategoryArt category={firstProduct.category || first?.category} compact />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="m-0 truncate text-[0.92rem] font-bold text-ink">
                        {firstProduct.name || first?.build_name || 'Pesanan'}
                      </p>
                      <p className="m-0 mt-0.5 text-[0.8rem] text-secondary">
                        ×{first?.qty || 1} {formatIDR(first?.price_snapshot ?? effectivePrice(firstProduct))}
                        {rest > 0 && <span className="font-semibold text-muted"> +{rest} item lain</span>}
                      </p>
                    </div>
                    <strong className="hidden whitespace-nowrap text-[0.98rem] font-extrabold text-ink max-md:hidden">
                      {formatIDR(o.total_amount)}
                    </strong>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    <span className="text-[0.78rem] text-muted">
                      Total: <strong className="text-ink">{formatIDR(o.total_amount)}</strong>
                    </span>
                    <span className="ml-auto flex flex-wrap gap-2">
                      {st === 'pending' && (
                        <button
                          type="button"
                          className={btnClasses('secondary', 'sm')}
                          disabled={busyId === idOf(o)}
                          onClick={() => setCancelTarget(o)}
                        >
                          Batalkan
                        </button>
                      )}
                      <Link
                        to={`/pesanan/${idOf(o)}`}
                        className={st === 'pending' ? btnClasses('primary', 'sm') : btnClasses('secondary', 'sm')}
                      >
                        {st === 'pending' ? 'Bayar sekarang' : 'Detail transaksi'}
                      </Link>
                    </span>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {orders !== null && !error && (
          <p className="m-0 mt-3 text-[0.76rem] text-muted">
            Menampilkan {filtered.length} dari {orders.length} transaksi · Status: {CHIPS.find((c) => c.key === chip)?.label}
          </p>
        )}
      </section>

      {orders !== null && orders.length === 0 && !error && (
        <p className="mt-3 inline-flex items-center gap-1.5 text-[0.8rem] text-secondary">
          <CircleAlert className="w-4 h-4" /> Riwayat transaksi kosong — mulai dari keranjang.
        </p>
      )}

      <Modal
        open={!!cancelTarget}
        title="Batalkan pesanan?"
        onClose={() => setCancelTarget(null)}
        footer={[
          <button key="no" className={btnClasses('secondary', 'sm')} onClick={() => setCancelTarget(null)}>
            Tidak
          </button>,
          <button
            key="yes"
            className={btnClasses('primary', 'sm')}
            disabled={!!busyId}
            onClick={() => cancelTarget && cancel(cancelTarget)}
          >
            {busyId ? 'Membatalkan…' : 'Ya, batalkan'}
          </button>,
        ]}
      >
        <p className="m-0 text-[0.9rem] text-secondary">
          Pesanan <strong className="text-ink">{cancelTarget?.order_number}</strong> akan dibatalkan dan stok
          dikembalikan. Tindakan ini tidak bisa diurungkan.
        </p>
      </Modal>
    </div>
  );
}

export default function Pesanan() {
  return (
    <ToastProvider>
      <AccountLayout active="transaksi">
        <PesananInner />
      </AccountLayout>
    </ToastProvider>
  );
}
