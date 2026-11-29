import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Download, RefreshCw, ShieldAlert, Wallet } from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  downloadFinanceReport,
  formatIDR,
  getAdmin,
  getMarginReport,
  getProfitLoss,
  getTaxReport,
  logoutAdmin,
} from '@/lib/admin.js';

const TABS = [
  { key: 'profit-loss', label: 'Laba Rugi' },
  { key: 'tax', label: 'PPN Keluaran' },
  { key: 'margin', label: 'Margin' },
];

const GROUPS = [
  { value: 'product', label: 'Per produk' },
  { value: 'category', label: 'Per kategori' },
  { value: 'brand', label: 'Per brand' },
];

function isoDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function defaultPeriod() {
  const now = new Date();
  return { from: isoDate(new Date(now.getFullYear(), now.getMonth(), 1)), to: isoDate(now) };
}

function percent(value) {
  return `${Number(value || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`;
}

function Stat({ label, value, note, tone = 'ink' }) {
  const toneClass = tone === 'good' ? 'text-success' : tone === 'bad' ? 'text-danger' : 'text-ink';
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <p className="m-0 text-[0.76rem] font-semibold text-secondary">{label}</p>
      <p className={`m-0 mt-1 text-[1.25rem] font-extrabold tabular-nums ${toneClass}`}>{value}</p>
      {note && <p className="m-0 mt-1 text-[0.72rem] text-muted">{note}</p>}
    </div>
  );
}

function EmptyRows({ colSpan, text }) {
  return (
    <TableRow>
      <TableCell colSpan={colSpan}>
        <div className="flex flex-col items-center gap-1 py-8 text-center">
          <Wallet className="size-7 text-muted" />
          <p className="m-0 text-[0.85rem] text-secondary">{text}</p>
        </div>
      </TableCell>
    </TableRow>
  );
}

export default function AdminKeuangan() {
  const navigate = useNavigate();
  const admin = getAdmin();
  const allowed = !!admin && ['keuangan', 'superadmin'].includes(admin.role);

  const [tab, setTab] = useState('profit-loss');
  const [from, setFrom] = useState(defaultPeriod().from);
  const [to, setTo] = useState(defaultPeriod().to);
  const [groupBy, setGroupBy] = useState('product');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(false);

  const handleAuthError = useCallback(
    (err) => {
      if (err?.status !== 401) return false;
      logoutAdmin();
      navigate('/login-admin', { replace: true });
      return true;
    },
    [navigate],
  );

  const query = useMemo(
    () => ({ from, to, ...(tab === 'margin' ? { group_by: groupBy } : {}) }),
    [from, to, tab, groupBy],
  );

  const load = useCallback(async () => {
    if (!allowed) return;
    if (from && to && to < from) return;
    setLoading(true);
    setError(null);
    setData(null);
    try {
      const fetcher = tab === 'tax' ? getTaxReport : tab === 'margin' ? getMarginReport : getProfitLoss;
      const res = await fetcher(query);
      setData(res.data || null);
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [allowed, tab, query, handleAuthError]);

  useEffect(() => {
    load();
  }, [load]);

  const invalidRange = from && to && to < from;

  const download = async () => {
    setDownloading(true);
    try {
      const { blob, filename } = await downloadFinanceReport(tab, query);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      if (!handleAuthError(err)) setError(err);
    } finally {
      setDownloading(false);
    }
  };

  if (!allowed) {
    return (
      <AdminShell title="Keuangan" description="Laporan laba rugi, PPN, dan margin.">
        <Alert variant="destructive">
          <ShieldAlert />
          <AlertTitle>Akses ditolak</AlertTitle>
          <AlertDescription>
            Halaman ini hanya untuk role <strong>keuangan</strong> dan <strong>superadmin</strong>.
          </AlertDescription>
        </Alert>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Keuangan"
      description="Laporan dari order yang sudah terbayar. PPN inklusif mengikuti konfigurasi toko."
      actions={
        <>
          <Button variant="outline" onClick={load} disabled={loading || invalidRange}>
            <RefreshCw className="size-4" /> Muat ulang
          </Button>
          <Button onClick={download} disabled={loading || downloading || invalidRange} isLoading={downloading}>
            <Download className="size-4" /> Unduh CSV
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <div className="rounded-2xl border border-border bg-surface p-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="fin-from">Dari tanggal</Label>
              <Input id="fin-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="w-[170px]" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="fin-to">Sampai tanggal</Label>
              <Input id="fin-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} className="w-[170px]" />
            </div>
            {tab === 'margin' && (
              <div className="grid gap-1.5">
                <Label>Kelompokkan</Label>
                <Select items={GROUPS} value={groupBy} onValueChange={setGroupBy}>
                  <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {GROUPS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="ml-auto flex flex-wrap gap-1.5" role="tablist" aria-label="Jenis laporan">
              {TABS.map((item) => (
                <Button
                  key={item.key}
                  role="tab"
                  aria-selected={tab === item.key}
                  variant={tab === item.key ? 'default' : 'outline'}
                  onClick={() => setTab(item.key)}
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </div>
          {invalidRange && (
            <p className="m-0 mt-2 text-[0.78rem] font-semibold text-danger">
              Tanggal akhir harus setelah tanggal mulai.
            </p>
          )}
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>Gagal memuat laporan</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}

        {loading && !data && (
          <div className="grid gap-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        )}

        {!loading && !error && data && tab === 'profit-loss' && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Stat label="Pendapatan bersih" value={formatIDR(data.revenue_net)} note={`${data.orders_count || 0} order terbayar`} />
              <Stat label="Laba kotor" value={formatIDR(data.profit)} note={`Margin ${percent(data.profit_margin_percent)}`} tone={Number(data.profit) >= 0 ? 'good' : 'bad'} />
              <Stat label="HPP" value={formatIDR(data.cogs)} note={Number(data.missing_hpp_lines) > 0 ? `${data.missing_hpp_lines} baris tanpa HPP` : 'Semua baris punya HPP'} />
              <Stat label="Total diskon" value={formatIDR(data.discount_total)} note={`${data.items_sold || 0} item terjual`} />
            </div>

            <div className="overflow-hidden rounded-2xl border border-border bg-surface">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Metrik</TableHead>
                    <TableHead className="text-end">Nilai</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow><TableCell>Order terbayar</TableCell><TableCell className="text-end tabular-nums">{data.orders_count || 0}</TableCell></TableRow>
                  <TableRow><TableCell>Item terjual</TableCell><TableCell className="text-end tabular-nums">{data.items_sold || 0}</TableCell></TableRow>
                  <TableRow><TableCell>Pendapatan kotor (harga list)</TableCell><TableCell className="text-end tabular-nums">{formatIDR(data.revenue_gross)}</TableCell></TableRow>
                  <TableRow><TableCell>Diskon</TableCell><TableCell className="text-end tabular-nums">-{formatIDR(data.discount_total)}</TableCell></TableRow>
                  <TableRow><TableCell>Pendapatan bersih</TableCell><TableCell className="text-end font-semibold tabular-nums">{formatIDR(data.revenue_net)}</TableCell></TableRow>
                  <TableRow><TableCell>HPP (COGS)</TableCell><TableCell className="text-end tabular-nums">{formatIDR(data.cogs)}</TableCell></TableRow>
                  <TableRow><TableCell>Laba</TableCell><TableCell className="text-end font-extrabold tabular-nums">{formatIDR(data.profit)}</TableCell></TableRow>
                  <TableRow><TableCell>Margin</TableCell><TableCell className="text-end tabular-nums">{percent(data.profit_margin_percent)}</TableCell></TableRow>
                </TableBody>
              </Table>
            </div>

            {Number(data.missing_hpp_lines) > 0 && (
              <Alert variant="warning">
                <AlertTriangle />
                <AlertTitle>Sebagian item belum punya HPP</AlertTitle>
                <AlertDescription>
                  {data.missing_hpp_lines} baris dihitung dengan HPP 0 sehingga laba bisa terlihat lebih besar.
                  Isi HPP produk di menu Produk agar laporan akurat.
                </AlertDescription>
              </Alert>
            )}
          </>
        )}

        {!loading && !error && data && tab === 'tax' && (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="Total penjualan" value={formatIDR(data.gross_amount)} note={`${data.orders_count || 0} order`} />
              <Stat label="DPP" value={formatIDR(data.dpp)} note={`Tarif PPN ${percent(data.tax_rate_percent)}`} />
              <Stat label="PPN keluaran" value={formatIDR(data.ppn)} note="PPN inklusif dalam harga" />
            </div>

            <div className="overflow-hidden rounded-2xl border border-border bg-surface">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>No. Order</TableHead>
                      <TableHead>Tanggal</TableHead>
                      <TableHead className="text-end">Total</TableHead>
                      <TableHead className="text-end">DPP</TableHead>
                      <TableHead className="text-end">PPN</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(data.orders || []).length === 0 && <EmptyRows colSpan={5} text="Belum ada order terbayar pada periode ini." />}
                    {(data.orders || []).map((row) => (
                      <TableRow key={row.order_id}>
                        <TableCell className="font-semibold text-ink">{row.order_number}</TableCell>
                        <TableCell className="text-secondary">{row.date || '—'}</TableCell>
                        <TableCell className="text-end tabular-nums">{formatIDR(row.gross_amount)}</TableCell>
                        <TableCell className="text-end tabular-nums">{formatIDR(row.dpp)}</TableCell>
                        <TableCell className="text-end tabular-nums">{formatIDR(row.ppn)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </>
        )}

        {!loading && !error && data && tab === 'margin' && (
          <div className="overflow-hidden rounded-2xl border border-border bg-surface">
            <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
              <p className="m-0 text-[0.9rem] font-bold text-ink">Margin {GROUPS.find((g) => g.value === (data.group_by || groupBy))?.label.toLowerCase()}</p>
              <Separator orientation="vertical" className="h-4" />
              <p className="m-0 text-[0.78rem] text-muted">
                {data.period?.from || from} – {data.period?.to || to}
              </p>
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Grup</TableHead>
                    <TableHead className="text-end">Qty</TableHead>
                    <TableHead className="text-end">Pendapatan</TableHead>
                    <TableHead className="text-end">HPP</TableHead>
                    <TableHead className="text-end">Laba</TableHead>
                    <TableHead className="text-end">Margin</TableHead>
                    <TableHead className="text-end">Tanpa HPP</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data.rows || []).length === 0 && <EmptyRows colSpan={7} text="Belum ada data margin pada periode ini." />}
                  {(data.rows || []).map((row) => (
                    <TableRow key={row.key || row.label}>
                      <TableCell className="font-semibold text-ink">{row.label}</TableCell>
                      <TableCell className="text-end tabular-nums">{row.quantity}</TableCell>
                      <TableCell className="text-end tabular-nums">{formatIDR(row.revenue)}</TableCell>
                      <TableCell className="text-end tabular-nums">{formatIDR(row.cogs)}</TableCell>
                      <TableCell className="text-end font-semibold tabular-nums">{formatIDR(row.profit)}</TableCell>
                      <TableCell className="text-end tabular-nums">
                        <Badge variant={Number(row.margin_percent) >= 0 ? 'success' : 'destructive'}>
                          {percent(row.margin_percent)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-end tabular-nums">
                        {Number(row.missing_hpp_lines) > 0 ? row.missing_hpp_lines : '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
