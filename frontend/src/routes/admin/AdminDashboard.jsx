import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CreditCard,
  PackageCheck,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Trophy,
  Users,
} from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  entityId,
  formatDateTime,
  formatIDR,
  getAdminStats,
  listOrders,
  listTopProducts,
  logoutAdmin,
} from '@/lib/admin.js';

const PAID_STATUSES = ['processing', 'shipped', 'delivered'];

const STATUS_ITEMS = [
  { key: 'pending', label: 'Menunggu', variant: 'warning' },
  { key: 'processing', label: 'Diproses', variant: 'info' },
  { key: 'shipped', label: 'Dikirim', variant: 'info' },
  { key: 'delivered', label: 'Selesai', variant: 'success' },
  { key: 'cancelled', label: 'Batal', variant: 'destructive' },
];

const TREND_MODES = [
  { value: '30d', label: '30 hari terakhir', group: 'day', count: 30 },
  { value: '7d', label: '7 hari terakhir', group: 'day', count: 7 },
  { value: '12m', label: '12 bulan terakhir', group: 'month', count: 12 },
];

function pad(n) {
  return String(n).padStart(2, '0');
}

function dayKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function monthKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

function compactIDR(value) {
  const n = Number(value) || 0;
  if (n >= 1_000_000_000) return `Rp${(n / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} M`;
  if (n >= 1_000_000) return `Rp${(n / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
  if (n >= 1_000) return `Rp${Math.round(n / 1_000)} rb`;
  return `Rp${n}`;
}

function paidDateOf(order) {
  const paidPayment = (order.payments || []).find((payment) => payment.status === 'paid' && payment.paid_at);
  return paidPayment?.paid_at || order.created_at;
}

function buildTrend(orders, mode) {
  const config = TREND_MODES.find((item) => item.value === mode) || TREND_MODES[0];
  const now = new Date();
  const buckets = [];
  const byKey = new Map();

  for (let i = config.count - 1; i >= 0; i -= 1) {
    const date = config.group === 'month'
      ? new Date(now.getFullYear(), now.getMonth() - i, 1)
      : new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);

    const key = config.group === 'month' ? monthKey(date) : dayKey(date);
    const label = config.group === 'month'
      ? date.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' })
      : date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });

    const bucket = { key, label, revenue: 0, orders: 0, paid_orders: 0 };
    buckets.push(bucket);
    byKey.set(key, bucket);
  }

  for (const order of orders || []) {
    const created = new Date(order.created_at);
    if (Number.isNaN(created.getTime())) continue;
    const createdBucket = byKey.get(config.group === 'month' ? monthKey(created) : dayKey(created));
    if (createdBucket) createdBucket.orders += 1;

    if (!PAID_STATUSES.includes(order.status)) continue;
    const paidAt = new Date(paidDateOf(order));
    if (Number.isNaN(paidAt.getTime())) continue;
    const paidBucket = byKey.get(config.group === 'month' ? monthKey(paidAt) : dayKey(paidAt));
    if (paidBucket) {
      paidBucket.revenue += Number(order.total_amount) || 0;
      paidBucket.paid_orders += 1;
    }
  }

  return buckets;
}

function StatusBadge({ status }) {
  const config = STATUS_ITEMS.find((item) => item.key === status) || { label: status, variant: 'secondary' };
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

function StatCard({ icon: Icon, label, value, note, children, tone = 'default', valueClassName = '' }) {
  const toneClass = tone === 'bad' ? 'text-danger' : tone === 'good' ? 'text-success' : 'text-ink';
  return (
    <div className="flex min-h-[140px] flex-col rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="m-0 text-[0.76rem] font-semibold text-secondary">{label}</p>
        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-subtle text-primary">
          <Icon className="size-4" />
        </span>
      </div>
      <p className={`m-0 mt-2 text-[1.25rem] font-extrabold leading-tight tabular-nums ${toneClass} ${valueClassName}`}>{value}</p>
      {note && <p className="m-0 mt-1 text-[0.72rem] text-muted">{note}</p>}
      {children && <div className="mt-auto pt-2">{children}</div>}
    </div>
  );
}

function TrendChart({ data }) {
  const containerRef = useRef(null);
  const [size, setSize] = useState({ width: 680, height: 230 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    const measure = () => {
      const width = Math.max(300, Math.round(el.clientWidth));
      const height = Math.max(200, Math.round(el.clientHeight));
      setSize((current) => (current.width === width && current.height === height ? current : { width, height }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { width, height } = size;
  const paddingX = 34;
  const paddingTop = 18;
  const paddingBottom = 34;
  const maxRevenue = Math.max(...data.map((item) => item.revenue), 1);
  const usableWidth = width - paddingX * 2;
  const usableHeight = height - paddingTop - paddingBottom;
  const step = data.length > 1 ? usableWidth / (data.length - 1) : 0;

  const points = data.map((item, index) => ({
    ...item,
    x: paddingX + index * step,
    y: paddingTop + usableHeight - (item.revenue / maxRevenue) * usableHeight,
  }));

  const line = points.map((point) => `${point.x},${point.y}`).join(' ');
  const area = `${paddingX},${paddingTop + usableHeight} ${line} ${paddingX + usableWidth},${paddingTop + usableHeight}`;
  const labelEvery = Math.max(1, Math.ceil(data.length / 6));
  const hasRevenue = data.some((item) => item.revenue > 0);

  return (
    <div ref={containerRef} className="h-full min-h-[230px] w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Grafik tren pendapatan dari order terbayar"
        className="h-full w-full"
      >
        <defs>
          <linearGradient id="bw-trend-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = paddingTop + usableHeight * ratio;
          const value = maxRevenue * (1 - ratio);
          return (
            <g key={ratio}>
              <line x1={paddingX} x2={width - paddingX} y1={y} y2={y} stroke="var(--color-border)" strokeDasharray="3 4" />
              <text x={4} y={y + 3} fontSize="9" fill="var(--color-muted)">
                {compactIDR(value)}
              </text>
            </g>
          );
        })}

        {hasRevenue && <polygon points={area} fill="url(#bw-trend-fill)" />}
        {hasRevenue && <polyline points={line} fill="none" stroke="var(--color-primary)" strokeWidth="2.5" strokeLinejoin="round" />}

        {points.map((point, index) => (
          <g key={point.key}>
            {hasRevenue && (
              <circle cx={point.x} cy={point.y} r="2.6" fill="var(--color-surface)" stroke="var(--color-primary)" strokeWidth="1.8">
                <title>{`${point.label}: ${formatIDR(point.revenue)} · ${point.paid_orders} order terbayar`}</title>
              </circle>
            )}
            {index % labelEvery === 0 && (
              <text x={point.x} y={height - 10} textAnchor="middle" fontSize="9" fill="var(--color-muted)">
                {point.label}
              </text>
            )}
          </g>
        ))}

        {!hasRevenue && (
          <text x={width / 2} y={paddingTop + usableHeight / 2} textAnchor="middle" fontSize="11" fill="var(--color-muted)">
            Belum ada pendapatan terbayar pada periode ini
          </text>
        )}
      </svg>
    </div>
  );
}

export default function AdminDashboard() {
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [trendMode, setTrendMode] = useState('30d');

  const handleAuthError = useCallback(
    (err) => {
      if (err?.status !== 401) return false;
      logoutAdmin();
      navigate('/login-admin', { replace: true });
      return true;
    },
    [navigate],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, ordersRes, topRes] = await Promise.all([
        getAdminStats(),
        listOrders(),
        listTopProducts({ limit: 5 }),
      ]);
      setStats(statsRes.data || null);
      setOrders(ordersRes.data || []);
      setTopProducts(topRes.data?.rows || []);
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [handleAuthError]);

  useEffect(() => {
    load();
  }, [load]);

  const trend = useMemo(() => buildTrend(orders, trendMode), [orders, trendMode]);
  const trendModeLabel = TREND_MODES.find((item) => item.value === trendMode)?.label || '';

  const pendingOrders = useMemo(
    () => (orders || [])
      .filter((order) => ['pending', 'processing'].includes(order.status))
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, 7),
    [orders],
  );

  const top = topProducts[0];
  const lowStock = stats?.products?.low_stock || [];
  const ordersByStatus = stats?.orders || {};
  const paidOrders = PAID_STATUSES.reduce((sum, status) => sum + Number(ordersByStatus[status] || 0), 0);

  return (
    <AdminShell
      title="Dashboard"
      description="Ringkasan operasional toko. Semua angka diambil langsung dari API."
      actions={
        <Button variant="outline" onClick={load} disabled={loading}>
          <RefreshCw className="size-4" /> Muat ulang
        </Button>
      }
    >
      <div className="grid gap-4 [&>*]:min-w-0">
        {error && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>Gagal memuat dashboard</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}

        {loading && !stats ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-[150px] w-full" />
            ))}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard
              icon={CreditCard}
              label="Pendapatan terbayar"
              value={formatIDR(stats?.revenue)}
              note={`${paidOrders} order diproses/dikirim/selesai`}
              tone="good"
            >
              <Link to="/admin/pembayaran" className="inline-flex items-center gap-1 text-[0.78rem] font-semibold text-primary no-underline">
                Lihat transaksi <ArrowRight className="size-3.5" />
              </Link>
            </StatCard>
            <StatCard
              icon={ShoppingBag}
              label="Pesanan"
              value={stats?.orders?.total ?? 0}
              note="Total sepanjang waktu"
            >
              <div className="flex flex-wrap gap-1">
                {STATUS_ITEMS.filter((item) => Number(ordersByStatus[item.key] || 0) > 0).map((item) => (
                  <Badge key={item.key} variant={item.variant}>
                    {item.label} {Number(ordersByStatus[item.key] || 0)}
                  </Badge>
                ))}
                {STATUS_ITEMS.every((item) => Number(ordersByStatus[item.key] || 0) === 0) && (
                  <span className="text-[0.76rem] text-muted">Belum ada pesanan</span>
                )}
              </div>
            </StatCard>
            <StatCard
              icon={Boxes}
              label="Produk"
              value={stats?.products?.total ?? 0}
              note={`${lowStock.length} produk stok < 5`}
              tone={lowStock.length > 0 ? 'bad' : 'default'}
            >
              <Link to="/admin/produk" className="inline-flex items-center gap-1 text-[0.78rem] font-semibold text-primary no-underline">
                Kelola stok <ArrowRight className="size-3.5" />
              </Link>
            </StatCard>
            <StatCard
              icon={Users}
              label="Pengguna"
              value={stats?.users?.total ?? 0}
              note={`${stats?.users?.customer ?? 0} customer · ${stats?.users?.admin ?? 0} admin`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="m-0 text-[0.72rem] text-muted">Keuangan: {stats?.users?.keuangan ?? 0} akun</p>
                <Link to="/admin/pelanggan" className="inline-flex items-center gap-1 text-[0.76rem] font-semibold text-primary no-underline">
                  Pelanggan <ArrowRight className="size-3.5" />
                </Link>
              </div>
            </StatCard>
            <StatCard
              icon={Trophy}
              label="Produk terlaris"
              value={top ? top.name : 'Belum ada'}
              valueClassName="line-clamp-2 text-[0.98rem]"
              note={top ? `${top.quantity} terjual · ${formatIDR(top.revenue)}` : 'Belum ada order terbayar bulan ini'}
            >
              <Link to="/admin/pembayaran" className="inline-flex items-center gap-1 text-[0.78rem] font-semibold text-primary no-underline">
                Lihat laporan <ArrowRight className="size-3.5" />
              </Link>
            </StatCard>
          </div>
        )}

        <div className="grid gap-4 [&>*]:min-w-0 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="flex flex-col rounded-2xl border border-border bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="m-0 flex items-center gap-2 text-[0.95rem] font-extrabold text-ink">
                  <TrendingUp className="size-4 text-primary" /> Tren pendapatan
                </p>
                <p className="m-0 text-[0.76rem] text-muted">Hanya order terbayar; {trendModeLabel.toLowerCase()}.</p>
              </div>
              <div className="w-[190px] max-sm:w-full">
                <Select
                  items={TREND_MODES.map((item) => ({ value: item.value, label: item.label }))}
                  value={trendMode}
                  onValueChange={setTrendMode}
                >
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TREND_MODES.map((item) => (
                      <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="mt-3 flex-1">
              {loading && orders.length === 0 ? <Skeleton className="h-[230px] w-full" /> : <TrendChart data={trend} />}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-3">
              {[
                ['Total periode', formatIDR(trend.reduce((sum, point) => sum + (Number(point.revenue) || 0), 0))],
                ['Rata-rata', formatIDR(trend.length ? Math.round(trend.reduce((sum, point) => sum + (Number(point.revenue) || 0), 0) / trend.length) : 0)],
                ['Puncak', formatIDR(trend.reduce((max, point) => Math.max(max, Number(point.revenue) || 0), 0))],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="m-0 text-[0.68rem] font-semibold text-muted">{label}</p>
                  <p className="m-0 mt-0.5 text-[0.82rem] font-extrabold tabular-nums text-ink">{value}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="m-0 flex items-center gap-2 text-[0.95rem] font-extrabold text-ink">
                  <PackageCheck className="size-4 text-primary" /> Menunggu tindakan
                </p>
                <p className="m-0 text-[0.76rem] text-muted">Pesanan pending dan yang perlu diproses.</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => navigate('/admin/pesanan')}>
                Semua
              </Button>
            </div>

            <div className="mt-3">
              {loading && orders.length === 0 && <Skeleton className="h-32 w-full" />}
              {!loading && pendingOrders.length === 0 && (
                <div className="flex flex-col items-center gap-1 py-10 text-center">
                  <PackageCheck className="size-7 text-success" />
                  <p className="m-0 text-[0.85rem] font-semibold text-ink">Tidak ada pesanan tertunda</p>
                  <p className="m-0 text-[0.75rem] text-muted">Semua pesanan sudah diproses.</p>
                </div>
              )}
              {pendingOrders.length > 0 && (
                <ul className="m-0 flex list-none flex-col gap-2 p-0 xl:max-h-[360px] xl:overflow-y-auto xl:pe-1 xl:[scrollbar-color:var(--color-border)_transparent] xl:[scrollbar-width:thin]">
                  {pendingOrders.map((order) => (
                    <li key={entityId(order)} className="rounded-xl border border-border px-3 py-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="m-0 truncate text-[0.83rem] font-semibold text-ink">{order.order_number}</p>
                          <p className="m-0 text-[0.72rem] text-muted">{formatDateTime(order.created_at)}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={order.status} />
                          <span className="text-[0.8rem] font-semibold tabular-nums">{formatIDR(order.total_amount)}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/pesanan?order=${entityId(order)}`)}
                        className="mt-1.5 inline-flex items-center gap-1 bg-transparent p-0 text-[0.76rem] font-semibold text-primary"
                      >
                        Buka detail <ArrowRight className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div>
              <p className="m-0 text-[0.95rem] font-extrabold text-ink">Stok kritis</p>
              <p className="m-0 text-[0.76rem] text-muted">Produk dengan stok di bawah 5 unit.</p>
            </div>
            <Badge variant={lowStock.length > 0 ? 'warning' : 'success'}>
              {lowStock.length} produk
            </Badge>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Produk</TableHead>
                  <TableHead className="text-end">Stok</TableHead>
                  <TableHead className="w-[150px] text-end">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && lowStock.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3}><Skeleton className="h-7 w-full" /></TableCell>
                  </TableRow>
                )}
                {!loading && lowStock.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="py-8 text-center text-[0.85rem] text-muted">
                      Semua produk memiliki stok aman.
                    </TableCell>
                  </TableRow>
                )}
                {lowStock.map((product) => (
                  <TableRow key={entityId(product) || product.name}>
                    <TableCell className="font-semibold text-ink">{product.name}</TableCell>
                    <TableCell className="text-end">
                      <Badge variant={Number(product.stock) <= 0 ? 'destructive' : 'warning'}>
                        {Number(product.stock) <= 0 ? 'Habis' : `${product.stock} unit`}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-end">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/admin/produk?q=${encodeURIComponent(product.name)}`)}
                      >
                        Restock
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {!loading && lowStock.length > 0 && (
            <div className="border-t border-border px-4 py-2.5">
              <p className="m-0 text-[0.75rem] text-muted">
                Tombol Restock membuka halaman Produk dengan pencarian nama produk.
              </p>
            </div>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
