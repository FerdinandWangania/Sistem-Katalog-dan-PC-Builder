import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Wallet,
} from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  createOperatingExpense,
  deleteOperatingExpense,
  downloadFinanceReport,
  formatDate,
  formatIDR,
  getAdmin,
  getMarginReport,
  getProfitLoss,
  getTaxReport,
  listOperatingExpenses,
  logoutAdmin,
  updateOperatingExpense,
} from '@/lib/admin.js';

const TABS = [
  { key: 'profit-loss', label: 'Laba Rugi' },
  { key: 'tax', label: 'PPN Keluaran' },
  { key: 'margin', label: 'Margin' },
  { key: 'expenses', label: 'Biaya Operasional' },
];

const GROUPS = [
  { value: 'product', label: 'Per produk' },
  { value: 'category', label: 'Per kategori' },
  { value: 'brand', label: 'Per brand' },
];

// Sama dengan OperatingExpense::CATEGORIES di backend.
const EXPENSE_CATEGORIES = [
  { value: 'sewa', label: 'Sewa Tempat' },
  { value: 'gaji', label: 'Gaji & Tunjangan' },
  { value: 'listrik_internet', label: 'Listrik & Internet' },
  { value: 'iklan', label: 'Iklan & Marketing' },
  { value: 'pengiriman', label: 'Pengiriman & Logistik' },
  { value: 'administrasi', label: 'Administrasi & Bank' },
  { value: 'lainnya', label: 'Lainnya' },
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
  const [downloading, setDownloading] = useState(null);
  const [notice, setNotice] = useState(null);

  const [expenseForm, setExpenseForm] = useState(null);
  const [expenseFieldErrors, setExpenseFieldErrors] = useState({});
  const [expenseFormError, setExpenseFormError] = useState(null);
  const [expenseSaving, setExpenseSaving] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState(null);
  const [expenseDeleting, setExpenseDeleting] = useState(false);
  const [expenseDeleteError, setExpenseDeleteError] = useState(null);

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
      const fetcher = tab === 'tax'
        ? getTaxReport
        : tab === 'margin'
          ? getMarginReport
          : tab === 'expenses'
            ? listOperatingExpenses
            : getProfitLoss;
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

  const download = async (format) => {
    setDownloading(format);
    try {
      const { blob, filename } = await downloadFinanceReport(tab, query, format);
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
      setDownloading(null);
    }
  };

  const openCreateExpense = () => {
    setExpenseForm({
      mode: 'create',
      values: { expense_date: to || isoDate(new Date()), category: 'sewa', description: '', amount: '' },
    });
    setExpenseFieldErrors({});
    setExpenseFormError(null);
  };

  const openEditExpense = (expense) => {
    setExpenseForm({
      mode: 'edit',
      id: expense.id || expense._id,
      values: {
        expense_date: expense.date || to || isoDate(new Date()),
        category: expense.category || 'sewa',
        description: expense.description || '',
        amount: expense.amount !== undefined && expense.amount !== null ? String(expense.amount) : '',
      },
    });
    setExpenseFieldErrors({});
    setExpenseFormError(null);
  };

  const setExpenseField = (key, value) => {
    setExpenseForm((current) => (current ? { ...current, values: { ...current.values, [key]: value } } : current));
    setExpenseFieldErrors((current) => ({ ...current, [key]: null }));
  };

  const submitExpense = async (event) => {
    event?.preventDefault?.();
    if (!expenseForm || expenseSaving) return;

    const errors = {};
    const amount = Number(expenseForm.values.amount);
    if (!expenseForm.values.expense_date) errors.expense_date = 'Tanggal wajib diisi.';
    if (!expenseForm.values.category) errors.category = 'Kategori wajib dipilih.';
    if (!String(expenseForm.values.description || '').trim()) errors.description = 'Keterangan wajib diisi.';
    if (!Number.isFinite(amount) || amount < 1) errors.amount = 'Nominal minimal Rp1.';
    setExpenseFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setExpenseSaving(true);
    setExpenseFormError(null);
    try {
      const payload = {
        expense_date: expenseForm.values.expense_date,
        category: expenseForm.values.category,
        description: String(expenseForm.values.description).trim(),
        amount,
      };
      const res = expenseForm.mode === 'create'
        ? await createOperatingExpense(payload)
        : await updateOperatingExpense(expenseForm.id, payload);
      setExpenseForm(null);
      setNotice(res.message || 'Biaya operasional berhasil disimpan.');
      await load();
    } catch (err) {
      if (handleAuthError(err)) return;
      if (err.fields) setExpenseFieldErrors(err.fields);
      setExpenseFormError(err);
    } finally {
      setExpenseSaving(false);
    }
  };

  const confirmDeleteExpense = async () => {
    if (!expenseToDelete || expenseDeleting) return;
    setExpenseDeleting(true);
    setExpenseDeleteError(null);
    try {
      const res = await deleteOperatingExpense(expenseToDelete.id || expenseToDelete._id);
      setExpenseToDelete(null);
      setNotice(res.message || 'Biaya operasional berhasil dihapus.');
      await load();
    } catch (err) {
      if (handleAuthError(err)) return;
      setExpenseDeleteError(err);
    } finally {
      setExpenseDeleting(false);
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

  const expenseTotal = Number(data?.total || 0);
  const expenseCount = Number(data?.count || 0);

  return (
    <AdminShell
      title="Keuangan"
      description="Laporan dari order yang sudah terbayar. PPN inklusif mengikuti konfigurasi toko."
      actions={
        <>
          <Button variant="outline" className="h-11" onClick={load} disabled={loading || invalidRange}>
            <RefreshCw className="size-4" /> Muat ulang
          </Button>
          {tab !== 'expenses' && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    className="h-11"
                    disabled={loading || downloading !== null || invalidRange}
                    isLoading={downloading !== null}
                  >
                    <Download className="size-4" /> Unduh Laporan
                    <ChevronDown className="size-4" aria-hidden="true" />
                  </Button>
                }
              />
              <DropdownMenuContent align="end" className="min-w-[190px]">
                <DropdownMenuItem className="min-h-11 gap-2 px-3" onClick={() => download('xlsx')}>
                  <FileSpreadsheet className="size-4" /> Excel (.xlsx)
                </DropdownMenuItem>
                <DropdownMenuItem className="min-h-11 gap-2 px-3" onClick={() => download('csv')}>
                  <FileText className="size-4" /> CSV (.csv)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </>
      }
    >
      <div className="grid gap-4">
        <div className="rounded-2xl border border-border bg-surface p-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="fin-from">Dari tanggal</Label>
              <Input id="fin-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="h-11 w-[170px]" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="fin-to">Sampai tanggal</Label>
              <Input id="fin-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} className="h-11 w-[170px]" />
            </div>
            {tab === 'margin' && (
              <div className="grid gap-1.5">
                <Label>Kelompokkan</Label>
                <Select items={GROUPS} value={groupBy} onValueChange={setGroupBy}>
                  <SelectTrigger className="h-11 w-[180px] data-[size=default]:h-11"><SelectValue /></SelectTrigger>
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
                  className="h-11"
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

        {notice && (
          <Alert variant="success">
            <Check />
            <AlertTitle>Berhasil</AlertTitle>
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}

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
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <Stat label="Pendapatan bersih" value={formatIDR(data.revenue_net)} note={`${data.orders_count || 0} order terbayar`} />
              <Stat label="HPP" value={formatIDR(data.cogs)} note={Number(data.missing_hpp_lines) > 0 ? `${data.missing_hpp_lines} baris tanpa HPP` : 'Semua baris punya HPP'} />
              <Stat label="Laba kotor" value={formatIDR(data.profit)} note={`Margin ${percent(data.profit_margin_percent)}`} tone={Number(data.profit) >= 0 ? 'good' : 'bad'} />
              <Stat label="Biaya operasional" value={formatIDR(data.operating_expenses)} note={`${data.operating_expenses_count || 0} catatan`} />
              <Stat
                label="Laba bersih"
                value={formatIDR(data.net_profit)}
                note={`Margin ${percent(data.net_profit_margin_percent)}`}
                tone={Number(data.net_profit) >= 0 ? 'good' : 'bad'}
              />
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
                  <TableRow><TableCell>Laba kotor</TableCell><TableCell className="text-end font-semibold tabular-nums">{formatIDR(data.profit)}</TableCell></TableRow>
                  <TableRow><TableCell>Biaya operasional</TableCell><TableCell className="text-end tabular-nums">-{formatIDR(data.operating_expenses)}</TableCell></TableRow>
                  <TableRow><TableCell className="font-semibold text-ink">Laba bersih</TableCell><TableCell className="text-end font-extrabold tabular-nums">{formatIDR(data.net_profit)}</TableCell></TableRow>
                  <TableRow><TableCell>Margin kotor</TableCell><TableCell className="text-end tabular-nums">{percent(data.profit_margin_percent)}</TableCell></TableRow>
                  <TableRow><TableCell>Margin bersih</TableCell><TableCell className="text-end tabular-nums">{percent(data.net_profit_margin_percent)}</TableCell></TableRow>
                </TableBody>
              </Table>
            </div>

            {Number(data.missing_hpp_lines) > 0 && (
              <Alert variant="warning">
                <AlertTriangle />
                <AlertTitle>Sebagian item belum punya HPP</AlertTitle>
                <AlertDescription>
                  {data.missing_hpp_lines} baris dihitung dengan HPP 0 sehingga laba bisa terlihat lebih besar.
                  Isi HPP produk di menu Produk atau catat pembelian di menu Pembelian agar laporan akurat.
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

        {!loading && !error && data && tab === 'expenses' && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Stat label="Total biaya operasional" value={formatIDR(expenseTotal)} note={`${expenseCount} catatan pada periode ini`} />
              <Stat
                label="Rata-rata per catatan"
                value={formatIDR(expenseCount > 0 ? expenseTotal / expenseCount : 0)}
                note="Dihitung dari total biaya dibagi jumlah catatan"
              />
            </div>

            <div className="overflow-hidden rounded-2xl border border-border bg-surface">
              <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
                <p className="m-0 text-[0.9rem] font-bold text-ink">Biaya Operasional</p>
                <Separator orientation="vertical" className="h-4" />
                <p className="m-0 text-[0.78rem] text-muted">
                  {data.period?.from || from} – {data.period?.to || to}
                </p>
                <Button className="ms-auto h-11" onClick={openCreateExpense}>
                  <Plus className="size-4" /> Tambah Biaya
                </Button>
              </div>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tanggal</TableHead>
                      <TableHead>Kategori</TableHead>
                      <TableHead>Keterangan</TableHead>
                      <TableHead>Dicatat oleh</TableHead>
                      <TableHead className="text-end">Nominal</TableHead>
                      <TableHead className="text-end">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(data.expenses || []).length === 0 && <EmptyRows colSpan={6} text="Belum ada biaya operasional pada periode ini." />}
                    {(data.expenses || []).map((row) => (
                      <TableRow key={row.id || row._id}>
                        <TableCell className="whitespace-nowrap text-secondary">{formatDate(row.date)}</TableCell>
                        <TableCell><Badge variant="secondary">{row.category_label || row.category}</Badge></TableCell>
                        <TableCell className="max-w-[340px] min-w-[200px] whitespace-normal font-semibold text-ink">{row.description}</TableCell>
                        <TableCell className="text-secondary">{row.created_by_name || '—'}</TableCell>
                        <TableCell className="text-end font-semibold tabular-nums">{formatIDR(row.amount)}</TableCell>
                        <TableCell className="text-end">
                          <div className="inline-flex gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-11"
                              onClick={() => openEditExpense(row)}
                              aria-label={`Ubah biaya ${row.description}`}
                            >
                              <Pencil className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-11 text-destructive"
                              onClick={() => {
                                setExpenseToDelete(row);
                                setExpenseDeleteError(null);
                              }}
                              aria-label={`Hapus biaya ${row.description}`}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </>
        )}
      </div>

      <Dialog open={!!expenseForm} onOpenChange={(open) => (!open && !expenseSaving ? setExpenseForm(null) : null)}>
        <DialogContent size="md" className="flex max-h-[92vh] flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b border-border px-4 py-3">
            <DialogTitle>{expenseForm?.mode === 'edit' ? 'Ubah Biaya Operasional' : 'Tambah Biaya Operasional'}</DialogTitle>
            <DialogDescription>Biaya di luar HPP yang mengurangi laba kotor untuk menghitung laba bersih.</DialogDescription>
          </DialogHeader>

          <form onSubmit={submitExpense} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {expenseFormError && (
                <Alert variant="destructive">
                  <AlertTriangle />
                  <AlertTitle>Biaya belum bisa disimpan</AlertTitle>
                  <AlertDescription>{expenseFormError.message}</AlertDescription>
                </Alert>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="expense-date">Tanggal</Label>
                  <Input
                    id="expense-date"
                    type="date"
                    className="h-11"
                    value={expenseForm?.values.expense_date || ''}
                    onChange={(event) => setExpenseField('expense_date', event.target.value)}
                  />
                  {expenseFieldErrors.expense_date && <p className="m-0 text-[0.78rem] font-semibold text-danger">{expenseFieldErrors.expense_date}</p>}
                </div>
                <div className="grid gap-1.5">
                  <Label>Kategori</Label>
                  <Select
                    items={EXPENSE_CATEGORIES}
                    value={expenseForm?.values.category || 'sewa'}
                    onValueChange={(value) => setExpenseField('category', value)}
                  >
                    <SelectTrigger className="h-11 w-full data-[size=default]:h-11"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {EXPENSE_CATEGORIES.map((item) => (
                        <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {expenseFieldErrors.category && <p className="m-0 text-[0.78rem] font-semibold text-danger">{expenseFieldErrors.category}</p>}
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="expense-description">Keterangan</Label>
                <Input
                  id="expense-description"
                  className="h-11"
                  maxLength={255}
                  value={expenseForm?.values.description || ''}
                  onChange={(event) => setExpenseField('description', event.target.value)}
                  placeholder="cth. Tagihan listrik Desember"
                />
                {expenseFieldErrors.description && <p className="m-0 text-[0.78rem] font-semibold text-danger">{expenseFieldErrors.description}</p>}
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="expense-amount">Nominal</Label>
                <Input
                  id="expense-amount"
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  className="h-11"
                  value={expenseForm?.values.amount ?? ''}
                  onChange={(event) => setExpenseField('amount', event.target.value)}
                  placeholder="cth. 500000"
                />
                {Number(expenseForm?.values.amount) > 0 && (
                  <p className="m-0 text-[0.78rem] text-muted">Nominal: {formatIDR(expenseForm.values.amount)}</p>
                )}
                {expenseFieldErrors.amount && <p className="m-0 text-[0.78rem] font-semibold text-danger">{expenseFieldErrors.amount}</p>}
              </div>
            </div>

            <DialogFooter className="mx-0 mb-0 rounded-b-xl border-t border-border bg-subtle/50 p-4">
              <Button type="button" variant="outline" className="h-11" onClick={() => setExpenseForm(null)} disabled={expenseSaving}>Batal</Button>
              <Button type="submit" className="h-11" isLoading={expenseSaving}>
                {expenseForm?.mode === 'edit' ? 'Simpan Perubahan' : 'Simpan Biaya'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!expenseToDelete} onOpenChange={(open) => (!open && !expenseDeleting ? setExpenseToDelete(null) : null)}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Hapus biaya operasional?</DialogTitle>
            <DialogDescription>
              "{expenseToDelete?.description}" sebesar {formatIDR(expenseToDelete?.amount || 0)} akan dihapus permanen.
            </DialogDescription>
          </DialogHeader>
          {expenseDeleteError && (
            <Alert variant="destructive">
              <AlertTriangle />
              <AlertTitle>Biaya tidak bisa dihapus</AlertTitle>
              <AlertDescription>{expenseDeleteError.message}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button variant="outline" className="h-11" onClick={() => setExpenseToDelete(null)} disabled={expenseDeleting}>Batal</Button>
            <Button variant="destructive" className="h-11" onClick={confirmDeleteExpense} isLoading={expenseDeleting}>Hapus Biaya</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
