import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CreditCard, Eye, ReceiptText, RefreshCw, Search } from 'lucide-react';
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
  formatIDR,
  getOrder,
  listOrders,
  logoutAdmin,
  updateOrderStatus,
} from '@/lib/admin.js';

const STATUS = {
  pending: { label: 'Menunggu Pembayaran', variant: 'warning', final: false },
  processing: { label: 'Diproses', variant: 'info', final: false },
  shipped: { label: 'Dikirim', variant: 'info', final: false },
  delivered: { label: 'Selesai', variant: 'success', final: true },
  refunded: { label: 'Refunded', variant: 'info', final: true },
  cancelled: { label: 'Dibatalkan', variant: 'destructive', final: true },
};

const FILTER_ITEMS = [
  { value: '', label: 'Semua status' },
  { value: 'pending', label: STATUS.pending.label },
  { value: 'processing', label: STATUS.processing.label },
  { value: 'shipped', label: STATUS.shipped.label },
  { value: 'delivered', label: STATUS.delivered.label },
  { value: 'refunded', label: STATUS.refunded.label },
  { value: 'cancelled', label: STATUS.cancelled.label },
];

const NEXT_ITEMS = ['processing', 'shipped', 'delivered', 'cancelled'].map((value) => ({
  value,
  label: STATUS[value].label,
}));

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Makassar' });
}

function StatusBadge({ status }) {
  const config = STATUS[status] || { label: status, variant: 'secondary' };
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

export default function AdminPesanan() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [rows, setRows] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [query, setQuery] = useState('');

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [nextStatus, setNextStatus] = useState('processing');
  const [savingStatus, setSavingStatus] = useState(false);
  const [detailError, setDetailError] = useState(null);
  const [notice, setNotice] = useState(null);

  const handleAuthError = (err) => {
    if (err?.status !== 401) return false;
    logoutAdmin();
    navigate('/login-admin', { replace: true });
    return true;
  };

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await listOrders({ status: statusFilter || undefined });
      setRows(res.data || []);
    } catch (err) {
      if (handleAuthError(err)) return;
      setLoadError(err);
      setRows([]);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows || [];
    return (rows || []).filter((order) =>
      [order.order_number, order.shipping_address, order.payment_method]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q)),
    );
  }, [rows, query]);

  const openDetail = async (order) => {
    setDetail(order);
    setDetailError(null);
    setNextStatus(STATUS[order.status]?.final ? order.status : 'processing');
    setDetailLoading(true);
    try {
      const res = await getOrder(order._id || order.id);
      setDetail(res.data);
    } catch (err) {
      if (handleAuthError(err)) return;
      setDetailError(err);
    } finally {
      setDetailLoading(false);
    }
  };

  const saveStatus = async () => {
    if (!detail || savingStatus) return;
    setSavingStatus(true);
    setDetailError(null);
    try {
      const res = await updateOrderStatus(detail._id || detail.id, nextStatus);
      setDetail(res.data);
      setNotice(`Status ${detail.order_number} diubah menjadi ${STATUS[nextStatus]?.label || nextStatus}.`);
      await load();
    } catch (err) {
      if (handleAuthError(err)) return;
      setDetailError(err);
    } finally {
      setSavingStatus(false);
    }
  };

  const detailFinal = detail ? !!STATUS[detail.status]?.final : false;

  // Tautan dari Riwayat Transaksi: /admin/pesanan?order=<id> langsung membuka detail.
  useEffect(() => {
    const wanted = searchParams.get('order');
    if (!wanted || !rows || detail) return;
    const found = rows.find((order) => String(order._id || order.id) === wanted);
    if (found) {
      openDetail(found);
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, searchParams]);

  return (
    <AdminShell
      title="Pesanan"
      description="Pantau pesanan, lihat detail, dan ubah status sampai final."
      actions={
        <Button variant="outline" onClick={load} disabled={loading}>
          <RefreshCw className="size-4" /> Muat ulang
        </Button>
      }
    >
      <div className="grid gap-4">
        {notice && (
          <Alert className="border-border bg-surface">
            <AlertTitle className="text-[0.9rem]">{notice}</AlertTitle>
            <AlertDescription>
              <button className="underline" onClick={() => setNotice(null)}>Tutup</button>
            </AlertDescription>
          </Alert>
        )}

        <div className="rounded-2xl border border-border bg-surface p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cari nomor pesanan, alamat, metode..."
                className="ps-9"
                aria-label="Cari pesanan"
              />
            </div>
            <div className="w-[240px] max-sm:w-full">
              <Select items={FILTER_ITEMS} value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FILTER_ITEMS.map((item) => (
                    <SelectItem key={item.value || 'all'} value={item.value}>{item.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {loadError && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>Gagal memuat pesanan</AlertTitle>
            <AlertDescription>{loadError.message}</AlertDescription>
          </Alert>
        )}

        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[220px]">Pesanan</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Pembayaran</TableHead>
                  <TableHead className="text-end">Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[70px] text-end">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading &&
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={`skeleton-${i}`}>
                      <TableCell colSpan={6}><Skeleton className="h-6 w-full" /></TableCell>
                    </TableRow>
                  ))}

                {!loading && filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <div className="flex flex-col items-center gap-2 py-10 text-center">
                        <ReceiptText className="size-8 text-muted" />
                        <p className="m-0 font-semibold text-ink">Tidak ada pesanan</p>
                        <p className="m-0 text-[0.85rem] text-secondary">Ubah filter status atau kata kunci.</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}

                {!loading &&
                  filtered.map((order) => (
                    <TableRow key={order._id || order.id}>
                      <TableCell>
                        <span className="block font-semibold text-ink">{order.order_number}</span>
                        <span className="block max-w-[280px] truncate text-[0.75rem] text-muted">
                          {order.shipping_address || 'Alamat belum diisi'}
                        </span>
                      </TableCell>
                      <TableCell className="text-[0.82rem] text-secondary">{formatDate(order.created_at)}</TableCell>
                      <TableCell className="text-[0.82rem] text-secondary">
                        {String(order.payment_method || '—').replace(/_/g, ' ')}
                      </TableCell>
                      <TableCell className="text-end font-semibold tabular-nums">{formatIDR(order.total_amount)}</TableCell>
                      <TableCell><StatusBadge status={order.status} /></TableCell>
                      <TableCell className="text-end">
                        <Button variant="ghost" size="icon-sm" onClick={() => openDetail(order)} aria-label={`Detail ${order.order_number}`}>
                          <Eye className="size-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>

      <Dialog open={!!detail} onOpenChange={(open) => (!open ? setDetail(null) : null)}>
        <DialogContent size="xl" className="flex max-h-[92vh] flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b border-border px-4 py-3">
            <DialogTitle>Detail Pesanan</DialogTitle>
            <DialogDescription>{detail?.order_number}</DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
            {detailError && (
              <Alert variant="destructive">
                <AlertTriangle />
                <AlertTitle>Terjadi kesalahan</AlertTitle>
                <AlertDescription>{detailError.message}</AlertDescription>
              </Alert>
            )}

            {detailLoading && <Skeleton height="6rem" />}

            {detail && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={detail.status} />
                  <span className="text-[0.8rem] text-secondary">Dibuat {formatDate(detail.created_at)}</span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="ms-auto"
                    onClick={() => {
                      const orderId = detail.id || detail._id;
                      setDetail(null);
                      navigate(`/admin/pembayaran?order_id=${orderId}`);
                    }}
                  >
                    <CreditCard className="size-4" /> Lihat Log Pembayaran
                  </Button>
                </div>

                <div className="rounded-xl border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Item</TableHead>
                        <TableHead className="text-end">Qty</TableHead>
                        <TableHead className="text-end">Harga</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(detail.items || []).map((item) => (
                        <TableRow key={item._id || item.id}>
                          <TableCell>
                            <span className="block max-w-[360px] truncate font-semibold text-ink">
                              {item.product?.name || item.build_name || 'Item'}
                            </span>
                            <span className="text-[0.72rem] text-muted">{item.source_type}</span>
                          </TableCell>
                          <TableCell className="text-end tabular-nums">{item.qty}</TableCell>
                          <TableCell className="text-end tabular-nums">{formatIDR(item.price_snapshot)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <div className="grid gap-1 rounded-xl border border-border bg-subtle/50 p-3 text-[0.85rem]">
                  <div className="flex justify-between"><span className="text-secondary">Subtotal</span><span className="tabular-nums">{formatIDR(detail.subtotal)}</span></div>
                  <div className="flex justify-between"><span className="text-secondary">Ongkir</span><span className="tabular-nums">{formatIDR(detail.shipping_fee)}</span></div>
                  <div className="flex justify-between"><span className="text-secondary">Biaya layanan</span><span className="tabular-nums">{formatIDR(detail.service_fee)}</span></div>
                  {Number(detail.discount_amount) > 0 && (
                    <div className="flex justify-between"><span className="text-secondary">Diskon</span><span className="tabular-nums text-success">-{formatIDR(detail.discount_amount)}</span></div>
                  )}
                  <Separator className="my-1" />
                  <div className="flex justify-between font-extrabold"><span>Total</span><span className="tabular-nums">{formatIDR(detail.total_amount)}</span></div>
                </div>

                <div className="grid gap-1 text-[0.85rem]">
                  <p className="m-0"><span className="font-semibold">Alamat:</span> {detail.shipping_address || '—'}</p>
                  <p className="m-0"><span className="font-semibold">Pengiriman:</span> {detail.shipping_method === 'pickup' ? 'Ambil di toko' : 'Kurir'}</p>
                  <p className="m-0"><span className="font-semibold">Pembayaran:</span> {String(detail.payment_method || '—').replace(/_/g, ' ')}</p>
                  <p className="m-0"><span className="font-semibold">Batas bayar:</span> {formatDate(detail.expired_at)}</p>
                </div>

                <Separator />

                <div className="grid gap-2 sm:grid-cols-[220px_auto] sm:items-end">
                  <div className="grid gap-1.5">
                    <Label>Status pesanan</Label>
                    <Select
                      items={NEXT_ITEMS}
                      value={nextStatus}
                      onValueChange={setNextStatus}
                      disabled={detailFinal}
                    >
                      <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {NEXT_ITEMS.map((item) => (
                          <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button onClick={saveStatus} disabled={detailFinal || savingStatus} isLoading={savingStatus}>
                    Perbarui Status
                  </Button>
                </div>

                {detailFinal && (
                  <p className="m-0 text-[0.78rem] text-muted">
                    Status {STATUS[detail.status]?.label || detail.status} bersifat final dan tidak bisa diubah lagi.
                  </p>
                )}
              </>
            )}
          </div>

          <DialogFooter className="mx-0 mb-0 rounded-b-xl border-t border-border bg-subtle/50 p-4">
            <Button variant="outline" onClick={() => setDetail(null)}>Tutup</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
