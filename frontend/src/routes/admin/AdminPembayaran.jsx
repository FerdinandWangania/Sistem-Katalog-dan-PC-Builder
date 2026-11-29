import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  ExternalLink,
  Eye,
  RefreshCw,
  ReceiptText,
  Trophy,
} from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  entityId,
  formatDateTime,
  formatIDR,
  getPaymentLog,
  listPaymentLogs,
  listTopProducts,
  logoutAdmin,
} from '@/lib/admin.js';

const STATUS_ITEMS = [
  { value: '', label: 'Semua status' },
  { value: 'paid', label: 'Paid' },
  { value: 'pending', label: 'Pending' },
  { value: 'failed', label: 'Failed' },
  { value: 'expired', label: 'Expired' },
  { value: 'refunded', label: 'Refunded' },
];

const METHOD_ITEMS = [
  { value: '', label: 'Semua metode' },
  { value: 'bank_transfer', label: 'Bank Transfer / VA' },
  { value: 'qris', label: 'QRIS' },
  { value: 'credit_card', label: 'Kartu Kredit' },
];

const STATUS_BADGE = {
  paid: 'success',
  pending: 'warning',
  failed: 'destructive',
  expired: 'secondary',
  refunded: 'info',
};

function isoDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function monthStart() {
  const now = new Date();
  return isoDate(new Date(now.getFullYear(), now.getMonth(), 1));
}

function StatusBadge({ status }) {
  return <Badge variant={STATUS_BADGE[status] || 'secondary'}>{status || '—'}</Badge>;
}

export default function AdminPembayaran() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialOrderId = searchParams.get('order_id') || '';
  const [tab, setTab] = useState('logs');

  // Log pembayaran
  const [rows, setRows] = useState(null);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({ status: '', method: '', from: '', to: '', order_id: initialOrderId, page: 1 });

  const [detailId, setDetailId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);

  // Produk terlaris
  const [topFrom, setTopFrom] = useState(monthStart());
  const [topTo, setTopTo] = useState(isoDate(new Date()));
  const [top, setTop] = useState(null);
  const [topLoading, setTopLoading] = useState(false);
  const [topError, setTopError] = useState(null);

  const handleAuthError = useCallback(
    (err) => {
      if (err?.status !== 401) return false;
      logoutAdmin();
      navigate('/login-admin', { replace: true });
      return true;
    },
    [navigate],
  );

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = {
        status: filters.status || undefined,
        method: filters.method || undefined,
        from: filters.from || undefined,
        to: filters.to || undefined,
        order_id: filters.order_id || undefined,
        page: filters.page,
        per_page: 20,
      };
      const res = await listPaymentLogs(query);
      setRows(res.data || []);
      setMeta(res.meta || null);
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err);
      setRows([]);
      setMeta(null);
    } finally {
      setLoading(false);
    }
  }, [filters, handleAuthError]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const loadTop = useCallback(async () => {
    setTopLoading(true);
    setTopError(null);
    try {
      const res = await listTopProducts({ from: topFrom, to: topTo, limit: 20 });
      setTop(res.data || null);
    } catch (err) {
      if (handleAuthError(err)) return;
      setTopError(err);
      setTop(null);
    } finally {
      setTopLoading(false);
    }
  }, [topFrom, topTo, handleAuthError]);

  useEffect(() => {
    if (tab === 'top') loadTop();
  }, [tab, loadTop]);

  const openDetail = async (log) => {
    const id = entityId(log);
    setDetailId(id);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const res = await getPaymentLog(id);
      setDetail(res.data || null);
    } catch (err) {
      if (handleAuthError(err)) return;
      setDetailError(err);
    } finally {
      setDetailLoading(false);
    }
  };

  const filterLabel = useMemo(() => {
    const parts = [];
    if (filters.status) parts.push(`status ${filters.status}`);
    if (filters.method) parts.push(filters.method.replace(/_/g, ' '));
    if (filters.order_id) parts.push(`order ${filters.order_id}`);
    if (filters.from) parts.push(`dari ${filters.from}`);
    if (filters.to) parts.push(`sampai ${filters.to}`);
    return parts.length ? parts.join(' · ') : 'semua log';
  }, [filters]);

  const setFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value, page: 1 }));

  return (
    <AdminShell
      title="Riwayat Transaksi"
      description="Log callback pembayaran untuk rekonsiliasi, plus produk terlaris per periode."
      actions={
        <Button variant="outline" onClick={tab === 'logs' ? loadLogs : loadTop} disabled={loading || topLoading}>
          <RefreshCw className="size-4" /> Muat ulang
        </Button>
      }
    >
      <div className="grid gap-4">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Jenis laporan">
          <Button role="tab" aria-selected={tab === 'logs'} variant={tab === 'logs' ? 'default' : 'outline'} onClick={() => setTab('logs')}>
            <ReceiptText className="size-4" /> Log Pembayaran
          </Button>
          <Button role="tab" aria-selected={tab === 'top'} variant={tab === 'top' ? 'default' : 'outline'} onClick={() => setTab('top')}>
            <Trophy className="size-4" /> Produk Terlaris
          </Button>
        </div>

        {tab === 'logs' && (
          <>
            <div className="rounded-2xl border border-border bg-surface p-3">
              <div className="flex flex-wrap items-end gap-2">
                <div className="grid w-[170px] gap-1.5">
                  <Label>Status</Label>
                  <Select items={STATUS_ITEMS} value={filters.status} onValueChange={(value) => setFilter('status', value)}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {STATUS_ITEMS.map((item) => (
                        <SelectItem key={item.value || 'all'} value={item.value}>{item.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid w-[190px] gap-1.5">
                  <Label>Metode</Label>
                  <Select items={METHOD_ITEMS} value={filters.method} onValueChange={(value) => setFilter('method', value)}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {METHOD_ITEMS.map((item) => (
                        <SelectItem key={item.value || 'all'} value={item.value}>{item.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="log-from">Dari</Label>
                  <Input id="log-from" type="date" className="w-[160px]" value={filters.from} onChange={(event) => setFilter('from', event.target.value)} />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="log-to">Sampai</Label>
                  <Input id="log-to" type="date" className="w-[160px]" value={filters.to} onChange={(event) => setFilter('to', event.target.value)} />
                </div>
                <p className="m-0 ml-auto text-[0.76rem] text-muted">Menampilkan {filterLabel}</p>
              </div>
              {filters.order_id && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Badge variant="info">Filter order aktif</Badge>
                  <code className="text-[0.75rem] text-secondary">{filters.order_id}</code>
                  <Button variant="ghost" size="xs" onClick={() => setFilter('order_id', '')}>
                    Hapus filter order
                  </Button>
                </div>
              )}
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertTriangle />
                <AlertTitle>Gagal memuat log pembayaran</AlertTitle>
                <AlertDescription>{error.message}</AlertDescription>
              </Alert>
            )}

            <div className="overflow-hidden rounded-2xl border border-border bg-surface">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[150px]">Diterima</TableHead>
                      <TableHead>Order</TableHead>
                      <TableHead>ID Transaksi</TableHead>
                      <TableHead>Metode</TableHead>
                      <TableHead className="text-end">Nominal</TableHead>
                      <TableHead>Status gateway</TableHead>
                      <TableHead>Rekonsiliasi</TableHead>
                      <TableHead className="w-[60px] text-end">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading && Array.from({ length: 6 }).map((_, i) => (
                      <TableRow key={`skeleton-${i}`}>
                        <TableCell colSpan={8}><Skeleton className="h-7 w-full" /></TableCell>
                      </TableRow>
                    ))}

                    {!loading && (rows || []).length === 0 && (
                      <TableRow>
                        <TableCell colSpan={8}>
                          <div className="flex flex-col items-center gap-2 py-10 text-center">
                            <CreditCard className="size-8 text-muted" />
                            <p className="m-0 font-semibold text-ink">Belum ada log pembayaran</p>
                            <p className="m-0 text-[0.85rem] text-secondary">
                              Log muncul setelah gateway mengirim callback. Coba ubah filter status/tanggal.
                            </p>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}

                    {!loading && (rows || []).map((log) => (
                      <TableRow key={entityId(log)}>
                        <TableCell className="text-[0.8rem] text-secondary">{formatDateTime(log.received_at)}</TableCell>
                        <TableCell>
                          <span className="block font-semibold text-ink">{log.order?.order_number || log.order_id || '—'}</span>
                          {log.order?.status && <Badge variant="outline" className="mt-0.5">{log.order.status}</Badge>}
                        </TableCell>
                        <TableCell className="max-w-[160px] truncate text-[0.78rem] text-muted" title={log.gateway_transaction_id || ''}>
                          {log.gateway_transaction_id || '—'}
                        </TableCell>
                        <TableCell className="text-[0.8rem] text-secondary">{String(log.gateway_method || '—').replace(/_/g, ' ')}</TableCell>
                        <TableCell className="text-end font-semibold tabular-nums">{formatIDR(log.amount)}</TableCell>
                        <TableCell className="text-[0.8rem] text-secondary">{log.gateway_status || '—'}</TableCell>
                        <TableCell><StatusBadge status={log.reconciled_status} /></TableCell>
                        <TableCell className="text-end">
                          <Button variant="ghost" size="icon-sm" onClick={() => openDetail(log)} aria-label="Detail log">
                            <Eye className="size-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3">
                <p className="m-0 text-[0.78rem] text-muted">
                  {meta ? `Halaman ${meta.current_page} dari ${meta.last_page} · ${meta.total} log` : '—'}
                </p>
                <div className="flex gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={loading || !meta || meta.current_page <= 1}
                    onClick={() => setFilters((current) => ({ ...current, page: Math.max(1, current.page - 1) }))}
                  >
                    <ChevronLeft className="size-4" /> Sebelumnya
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={loading || !meta || meta.current_page >= meta.last_page}
                    onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
                  >
                    Berikutnya <ChevronRight className="size-4" />
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}

        {tab === 'top' && (
          <>
            <div className="rounded-2xl border border-border bg-surface p-3">
              <div className="flex flex-wrap items-end gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="top-from">Dari tanggal</Label>
                  <Input id="top-from" type="date" className="w-[170px]" value={topFrom} onChange={(event) => setTopFrom(event.target.value)} />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="top-to">Sampai tanggal</Label>
                  <Input id="top-to" type="date" className="w-[170px]" value={topTo} onChange={(event) => setTopTo(event.target.value)} />
                </div>
                <Button onClick={loadTop} disabled={topLoading} isLoading={topLoading}>
                  <RefreshCw className="size-4" /> Terapkan
                </Button>
                <p className="m-0 ml-auto text-[0.76rem] text-muted">Diurutkan dari pendapatan terbesar.</p>
              </div>
            </div>

            {topError && (
              <Alert variant="destructive">
                <AlertTriangle />
                <AlertTitle>Gagal memuat produk terlaris</AlertTitle>
                <AlertDescription>{topError.message}</AlertDescription>
              </Alert>
            )}

            <div className="overflow-hidden rounded-2xl border border-border bg-surface">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[50px]">#</TableHead>
                      <TableHead className="min-w-[220px]">Produk</TableHead>
                      <TableHead>Brand</TableHead>
                      <TableHead>Kategori</TableHead>
                      <TableHead className="text-end">Qty</TableHead>
                      <TableHead className="text-end">Pendapatan</TableHead>
                      <TableHead className="text-end">Order</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topLoading && Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={`top-skeleton-${i}`}>
                        <TableCell colSpan={7}><Skeleton className="h-7 w-full" /></TableCell>
                      </TableRow>
                    ))}

                    {!topLoading && (!top?.rows || top.rows.length === 0) && (
                      <TableRow>
                        <TableCell colSpan={7}>
                          <div className="flex flex-col items-center gap-2 py-10 text-center">
                            <Trophy className="size-8 text-muted" />
                            <p className="m-0 font-semibold text-ink">Belum ada penjualan</p>
                            <p className="m-0 text-[0.85rem] text-secondary">Tidak ada order terbayar pada periode ini.</p>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}

                    {!topLoading && (top?.rows || []).map((row, index) => (
                      <TableRow key={row.product_id || row.name}>
                        <TableCell className="text-secondary tabular-nums">{index + 1}</TableCell>
                        <TableCell className="font-semibold text-ink">{row.name}</TableCell>
                        <TableCell className="text-secondary">{row.brand || '—'}</TableCell>
                        <TableCell className="text-secondary">{row.category || '—'}</TableCell>
                        <TableCell className="text-end tabular-nums">{row.quantity}</TableCell>
                        <TableCell className="text-end font-semibold tabular-nums">{formatIDR(row.revenue)}</TableCell>
                        <TableCell className="text-end tabular-nums">{row.orders_count}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </>
        )}
      </div>

      <Dialog open={!!detailId} onOpenChange={(open) => (!open ? setDetailId(null) : null)}>
        <DialogContent size="2xl" className="flex max-h-[92vh] flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b border-border px-4 py-3">
            <DialogTitle>Detail Log Pembayaran</DialogTitle>
            <DialogDescription>Payload mentah gateway dan seluruh attempt untuk order ini.</DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
            {detailError && (
              <Alert variant="destructive">
                <AlertTriangle />
                <AlertTitle>Gagal memuat detail</AlertTitle>
                <AlertDescription>{detailError.message}</AlertDescription>
              </Alert>
            )}
            {detailLoading && <Skeleton className="h-40 w-full" />}

            {detail && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={detail.log?.reconciled_status} />
                  <Badge variant="outline">gateway: {detail.log?.gateway_status || '—'}</Badge>
                  <span className="text-[0.8rem] text-secondary">{formatDateTime(detail.log?.received_at)}</span>
                </div>

                <dl className="m-0 grid gap-x-3 gap-y-2 text-[0.85rem] sm:grid-cols-[150px_1fr]">
                  <dt className="m-0 font-semibold text-secondary">ID log</dt>
                  <dd className="m-0 break-all text-ink">{entityId(detail.log)}</dd>
                  <dt className="m-0 font-semibold text-secondary">ID pembayaran</dt>
                  <dd className="m-0 break-all text-ink">{detail.log?.payment_id || '—'}</dd>
                  <dt className="m-0 font-semibold text-secondary">Order</dt>
                  <dd className="m-0 break-all text-ink">{detail.order?.order_number || detail.log?.order_id || '—'}</dd>
                  <dt className="m-0 font-semibold text-secondary">ID transaksi</dt>
                  <dd className="m-0 break-all text-ink">{detail.log?.gateway_transaction_id || '—'}</dd>
                  <dt className="m-0 font-semibold text-secondary">Metode</dt>
                  <dd className="m-0 text-ink">{String(detail.log?.gateway_method || '—').replace(/_/g, ' ')}</dd>
                  <dt className="m-0 font-semibold text-secondary">Nominal</dt>
                  <dd className="m-0 font-semibold tabular-nums text-ink">{formatIDR(detail.log?.amount)}</dd>
                  <dt className="m-0 font-semibold text-secondary">Status order</dt>
                  <dd className="m-0 text-ink">{detail.order?.status || '—'}</dd>
                </dl>

                <div className="flex flex-wrap gap-2">
                  {detail.order && (
                    <Button
                      variant="outline"
                      onClick={() => navigate(`/admin/pesanan?order=${entityId(detail.order)}`)}
                    >
                      <ExternalLink className="size-4" /> Buka Detail Pesanan
                    </Button>
                  )}
                  <Button variant="ghost" onClick={() => navigate('/admin/pesanan')}>
                    Daftar Pesanan
                  </Button>
                </div>

                <Separator />

                <div>
                  <p className="m-0 mb-2 text-[0.9rem] font-bold text-ink">Payment attempts</p>
                  <div className="overflow-x-auto rounded-xl border border-border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Dibuat</TableHead>
                          <TableHead>Metode</TableHead>
                          <TableHead className="text-end">Nominal</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>VA / Referensi</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(detail.payment_attempts || []).length === 0 && (
                          <TableRow>
                            <TableCell colSpan={5} className="py-6 text-center text-[0.82rem] text-muted">
                              Tidak ada attempt pembayaran.
                            </TableCell>
                          </TableRow>
                        )}
                        {(detail.payment_attempts || []).map((attempt) => (
                          <TableRow key={entityId(attempt)}>
                            <TableCell className="text-[0.78rem] text-secondary">{formatDateTime(attempt.created_at)}</TableCell>
                            <TableCell className="text-[0.8rem]">{String(attempt.payment_method || '—').replace(/_/g, ' ')}</TableCell>
                            <TableCell className="text-end tabular-nums">{formatIDR(attempt.amount)}</TableCell>
                            <TableCell><Badge variant="outline">{attempt.status || '—'}</Badge></TableCell>
                            <TableCell className="text-[0.76rem] text-muted">
                              {attempt.va_number || attempt.snap_token || '—'}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                <div>
                  <p className="m-0 mb-2 text-[0.9rem] font-bold text-ink">Payload mentah</p>
                  <pre className="m-0 max-h-64 overflow-auto rounded-xl border border-border bg-subtle/60 p-3 text-[0.72rem] text-secondary">
{JSON.stringify(detail.log?.raw_payload ?? {}, null, 2)}
                  </pre>
                </div>
              </>
            )}
          </div>

          <DialogFooter className="mx-0 mb-0 rounded-b-xl border-t border-border bg-subtle/50 p-4">
            <Button variant="outline" onClick={() => setDetailId(null)}>Tutup</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
