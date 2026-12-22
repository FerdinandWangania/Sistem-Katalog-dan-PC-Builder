import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Download,
  FileDown,
  FileSpreadsheet,
  FileText,
  History,
  Info,
  Lock,
  LockOpen,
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
  closePeriod,
  createOperatingExpense,
  deleteOperatingExpense,
  downloadFinanceReport,
  formatDate,
  formatDateTime,
  formatIDR,
  getAdmin,
  getCashFlowReport,
  getComparisonReport,
  getMarginReport,
  getProfitLoss,
  getReconciliationReport,
  getTaxReport,
  listFinanceAuditLogs,
  listOperatingExpenses,
  listPeriodClosings,
  logoutAdmin,
  reopenPeriod,
  updateOperatingExpense,
} from '@/lib/admin.js';

const TABS = [
  { key: 'profit-loss', label: 'Laba Rugi' },
  { key: 'tax', label: 'PPN Keluaran' },
  { key: 'cash-flow', label: 'Arus Kas' },
  { key: 'margin', label: 'Margin' },
  { key: 'comparison', label: 'Perbandingan' },
  { key: 'reconciliation', label: 'Rekonsiliasi' },
  { key: 'expenses', label: 'Biaya Operasional' },
  { key: 'audit', label: 'Audit & Tutup Buku' },
];

const DOWNLOADABLE_TABS = ['profit-loss', 'tax', 'cash-flow', 'margin', 'reconciliation'];

const REPORT_FETCHERS = {
  tax: getTaxReport,
  margin: getMarginReport,
  'cash-flow': getCashFlowReport,
  reconciliation: getReconciliationReport,
  comparison: getComparisonReport,
  expenses: listOperatingExpenses,
};

const AUDIT_ACTIONS = {
  'expense.created': 'Biaya ditambah',
  'expense.updated': 'Biaya diubah',
  'expense.deleted': 'Biaya dihapus',
  'purchase.created': 'Pembelian dicatat',
  'order.status_changed': 'Status order',
  'payment.refunded': 'Refund pembayaran',
  'settings.updated': 'Pengaturan diubah',
  'closing.created': 'Tutup buku',
  'closing.reopened': 'Buka buku',
};

const ROLE_LABELS = {
  keuangan: 'Keuangan',
  superadmin: 'Superadmin',
  admin: 'Admin',
};

function defaultClosingPeriod() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatSigned(value, unit) {
  const number = Number(value || 0);
  const sign = number > 0 ? '+' : '';
  if (unit === 'integer') return `${sign}${number.toLocaleString('id-ID')}`;
  if (number < 0) return `-${formatIDR(Math.abs(number))}`;
  return `${sign}${formatIDR(number)}`;
}

const PERIOD_PRESETS = [
  { key: 'this-month', label: 'Bulan ini' },
  { key: 'last-month', label: 'Bulan lalu' },
  { key: 'last-30', label: '30 hari terakhir' },
  { key: 'this-year', label: 'Tahun ini' },
];

const PAYMENT_METHOD_LABELS = {
  bank_transfer: 'Transfer Bank',
  qris: 'QRIS',
  credit_card: 'Kartu Kredit',
};

const PAYMENT_STATUS_LABELS = {
  paid: 'Terbayar',
  refunded: 'Refund',
  pending: 'Menunggu',
  expired: 'Kedaluwarsa',
  failed: 'Gagal',
};

const ORDER_STATUS_LABELS = {
  pending: 'Menunggu',
  processing: 'Diproses',
  shipped: 'Dikirim',
  delivered: 'Diterima',
  cancelled: 'Dibatalkan',
  refunded: 'Refund',
};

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

function presetPeriod(key) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();

  if (key === 'last-month') {
    return { from: isoDate(new Date(year, month - 1, 1)), to: isoDate(new Date(year, month, 0)) };
  }
  if (key === 'last-30') {
    const start = new Date(year, month, now.getDate() - 29);
    return { from: isoDate(start), to: isoDate(now) };
  }
  if (key === 'this-year') {
    return { from: `${year}-01-01`, to: isoDate(now) };
  }
  return { from: isoDate(new Date(year, month, 1)), to: isoDate(now) };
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

  const [closingPeriod, setClosingPeriod] = useState(defaultClosingPeriod);
  const [closingNotes, setClosingNotes] = useState('');
  const [closingSaving, setClosingSaving] = useState(false);
  const [closingError, setClosingError] = useState(null);
  const [closingToReopen, setClosingToReopen] = useState(null);
  const [closingReopening, setClosingReopening] = useState(false);
  const [closingReopenError, setClosingReopenError] = useState(null);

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
    if (tab !== 'audit' && from && to && to < from) return;
    setLoading(true);
    setError(null);
    setData(null);
    try {
      if (tab === 'audit') {
        const [closingsRes, logsRes] = await Promise.all([
          listPeriodClosings(),
          listFinanceAuditLogs({ from: from || undefined, to: to || undefined, per_page: 100 }),
        ]);
        setData({
          closings: closingsRes.data || [],
          logs: logsRes.data || [],
          meta: logsRes.meta || null,
        });
      } else {
        const fetcher = REPORT_FETCHERS[tab] || getProfitLoss;
        const res = await fetcher(query);
        setData(res.data || null);
      }
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [allowed, tab, query, handleAuthError, from, to]);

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

  const submitClosing = async (event) => {
    event?.preventDefault?.();
    if (closingSaving) return;
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(closingPeriod)) {
      setClosingError({ message: 'Pilih periode bulan yang valid.' });
      return;
    }
    setClosingSaving(true);
    setClosingError(null);
    try {
      const res = await closePeriod({ period: closingPeriod, notes: closingNotes.trim() || null });
      setClosingNotes('');
      setNotice(res.message || 'Periode berhasil ditutup.');
      await load();
    } catch (err) {
      if (handleAuthError(err)) return;
      setClosingError(err);
    } finally {
      setClosingSaving(false);
    }
  };

  const confirmReopen = async () => {
    if (!closingToReopen || closingReopening) return;
    setClosingReopening(true);
    setClosingReopenError(null);
    try {
      const res = await reopenPeriod(closingToReopen.id || closingToReopen._id);
      setClosingToReopen(null);
      setNotice(res.message || 'Periode dibuka kembali.');
      await load();
    } catch (err) {
      if (handleAuthError(err)) return;
      setClosingReopenError(err);
    } finally {
      setClosingReopening(false);
    }
  };

  if (!allowed) {
    return (
      <AdminShell title="Keuangan" description="Laporan laba rugi, arus kas, PPN, margin, perbandingan, rekonsiliasi, audit, dan tutup buku.">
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
      description="Laporan dari order terbayar dan refund per periode. PPN inklusif mengikuti konfigurasi toko."
      actions={
        <>
          <Button variant="outline" className="h-11" onClick={load} disabled={loading || invalidRange}>
            <RefreshCw className="size-4" /> Muat ulang
          </Button>
          {DOWNLOADABLE_TABS.includes(tab) && (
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
                <DropdownMenuItem className="min-h-11 gap-2 px-3" onClick={() => download('pdf')}>
                  <FileDown className="size-4" /> PDF (.pdf)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </>
      }
    >
      <div className="grid gap-4">
        <div className="rounded-2xl border border-border bg-surface p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Jenis laporan">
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
            {tab === 'margin' && (
              <div className="grid gap-1.5 sm:ml-auto">
                <Label>Kelompokkan</Label>
                <Select items={GROUPS} value={groupBy} onValueChange={setGroupBy}>
                  <SelectTrigger className="h-11 w-[140px] data-[size=default]:h-11"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {GROUPS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-x-4 gap-y-3 border-t border-border pt-3">
            <div className="flex flex-wrap items-end gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="fin-from">{tab === 'audit' ? 'Log dari tanggal' : 'Dari tanggal'}</Label>
                <Input id="fin-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="h-11 w-[170px]" />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="fin-to">Sampai tanggal</Label>
                <Input id="fin-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} className="h-11 w-[170px]" />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:border-s sm:border-border sm:ps-4">
              <span className="text-[0.78rem] font-semibold text-secondary">Periode cepat</span>
              {PERIOD_PRESETS.map((preset) => (
                <Button
                  key={preset.key}
                  type="button"
                  variant="outline"
                  className="h-11"
                  onClick={() => {
                    const next = presetPeriod(preset.key);
                    setFrom(next.from);
                    setTo(next.to);
                  }}
                >
                  {preset.label}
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
              <Stat
                label="Pendapatan bersih"
                value={formatIDR(data.revenue_net_after_refunds ?? data.revenue_net)}
                note={`${data.orders_count || 0} order, ${data.refunds_count || 0} refund`}
              />
              <Stat
                label="HPP"
                value={formatIDR(data.cogs_after_refunds ?? data.cogs)}
                note={Number(data.missing_hpp_lines) > 0 ? `${data.missing_hpp_lines} baris tanpa HPP` : 'Semua baris punya HPP'}
              />
              <Stat label="Laba kotor" value={formatIDR(data.profit)} note={`Margin ${percent(data.profit_margin_percent)}`} tone={Number(data.profit) >= 0 ? 'good' : 'bad'} />
              <Stat label="Biaya operasional" value={formatIDR(data.operating_expenses)} note={`${data.operating_expenses_count || 0} catatan`} />
              <Stat
                label="Laba bersih"
                value={formatIDR(data.net_profit_after_tax ?? data.net_profit)}
                note={`Setelah PPh ${percent(data.tax_rate_percent)} · Margin ${percent(data.net_profit_after_tax_margin_percent ?? data.net_profit_margin_percent)}`}
                tone={Number(data.net_profit_after_tax ?? data.net_profit) >= 0 ? 'good' : 'bad'}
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
                  <TableRow><TableCell>Pendapatan bersih penjualan</TableCell><TableCell className="text-end font-semibold tabular-nums">{formatIDR(data.revenue_net)}</TableCell></TableRow>
                  <TableRow>
                    <TableCell>Refund (nilai item, {data.refunds_count || 0} order)</TableCell>
                    <TableCell className="text-end tabular-nums">-{formatIDR(data.refunds_amount)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>Pendapatan bersih setelah refund</TableCell>
                    <TableCell className="text-end font-semibold tabular-nums">{formatIDR(data.revenue_net_after_refunds ?? data.revenue_net)}</TableCell>
                  </TableRow>
                  <TableRow><TableCell>HPP penjualan (COGS)</TableCell><TableCell className="text-end tabular-nums">{formatIDR(data.cogs)}</TableCell></TableRow>
                  <TableRow>
                    <TableCell>HPP refund (pengembalian)</TableCell>
                    <TableCell className="text-end tabular-nums">-{formatIDR(data.refunds_cogs)}</TableCell>
                  </TableRow>
                  <TableRow><TableCell>HPP bersih</TableCell><TableCell className="text-end tabular-nums">{formatIDR(data.cogs_after_refunds ?? data.cogs)}</TableCell></TableRow>
                  <TableRow><TableCell>Laba kotor</TableCell><TableCell className="text-end font-semibold tabular-nums">{formatIDR(data.profit)}</TableCell></TableRow>
                  <TableRow><TableCell>Biaya operasional</TableCell><TableCell className="text-end tabular-nums">-{formatIDR(data.operating_expenses)}</TableCell></TableRow>
                  <TableRow><TableCell>Laba sebelum pajak (EBT)</TableCell><TableCell className="text-end font-semibold tabular-nums">{formatIDR(data.net_profit)}</TableCell></TableRow>
                  <TableRow>
                    <TableCell>
                      PPh estimasi ({percent(data.tax_rate_percent)})
                      {Number(data.tax_rate_percent) === 0 && (
                        <span className="ms-2 text-[0.72rem] text-muted">Atur tarif PPh di Pengaturan</span>
                      )}
                    </TableCell>
                    <TableCell className="text-end tabular-nums">-{formatIDR(data.income_tax)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-semibold text-ink">Laba bersih setelah pajak</TableCell>
                    <TableCell className="text-end font-extrabold tabular-nums">{formatIDR(data.net_profit_after_tax ?? data.net_profit)}</TableCell>
                  </TableRow>
                  <TableRow><TableCell>Margin kotor</TableCell><TableCell className="text-end tabular-nums">{percent(data.profit_margin_percent)}</TableCell></TableRow>
                  <TableRow><TableCell>Margin bersih sebelum pajak</TableCell><TableCell className="text-end tabular-nums">{percent(data.net_profit_margin_percent)}</TableCell></TableRow>
                  <TableRow><TableCell>Margin bersih setelah pajak</TableCell><TableCell className="text-end tabular-nums">{percent(data.net_profit_after_tax_margin_percent ?? data.net_profit_margin_percent)}</TableCell></TableRow>
                </TableBody>
              </Table>
            </div>

            {Number(data.refunds_count) > 0 && (
              <Alert variant="info">
                <Info />
                <AlertTitle>Ada refund pada periode ini</AlertTitle>
                <AlertDescription>
                  Refund {data.refunds_count} order senilai {formatIDR(data.refunds_amount)} dikurangkan di periode refund diproses.
                  Pendapatan periode penjualan sebelumnya tidak berubah.
                </AlertDescription>
              </Alert>
            )}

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

        {!loading && !error && data && tab === 'tax' && (() => {
          const taxRows = [
            ...(data.orders || []).map((row) => ({ ...row, kind: 'Penjualan', sign: 1 })),
            ...(data.refunds || []).map((row) => ({ ...row, kind: 'Refund', sign: -1 })),
          ];
          return (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <Stat
                  label="Penjualan"
                  value={formatIDR(data.gross_amount)}
                  note={`${data.orders_count || 0} order · DPP ${formatIDR(data.dpp)} · Tarif ${percent(data.tax_rate_percent)}`}
                />
                <Stat label="PPN keluaran" value={formatIDR(data.ppn)} note="PPN inklusif dalam harga" />
                <Stat
                  label="Refund"
                  value={formatIDR(data.refund_gross_amount)}
                  note={`${data.refunds_count || 0} refund · PPN ${formatIDR(data.refund_ppn)}`}
                />
                <Stat
                  label="PPN neto keluaran"
                  value={formatIDR(data.net_ppn)}
                  note="PPN keluaran - PPN refund"
                  tone={Number(data.net_ppn) >= 0 ? 'good' : 'bad'}
                />
                <Stat
                  label="PPN masukan"
                  value={formatIDR(data.input_ppn)}
                  note={`${data.input_purchases_count || 0} pembelian · DPP ${formatIDR(data.input_dpp)}`}
                />
                <Stat
                  label="PPN kurang bayar"
                  value={formatIDR(data.tax_payable)}
                  note={Number(data.tax_payable) < 0 ? 'Lebih bayar (PPN masukan lebih besar)' : 'PPN neto keluaran - PPN masukan'}
                  tone={Number(data.tax_payable) < 0 ? 'good' : 'ink'}
                />
              </div>

              <div className="overflow-hidden rounded-2xl border border-border bg-surface">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Jenis</TableHead>
                        <TableHead>No. Order</TableHead>
                        <TableHead>Tanggal</TableHead>
                        <TableHead className="text-end">Total</TableHead>
                        <TableHead className="text-end">DPP</TableHead>
                        <TableHead className="text-end">PPN</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {taxRows.length === 0 && <EmptyRows colSpan={6} text="Belum ada order terbayar pada periode ini." />}
                      {taxRows.map((row, index) => (
                        <TableRow key={`${row.kind}-${row.order_id}-${index}`}>
                          <TableCell>
                            <Badge variant={row.kind === 'Refund' ? 'destructive' : 'secondary'}>{row.kind}</Badge>
                          </TableCell>
                          <TableCell className="font-semibold text-ink">{row.order_number}</TableCell>
                          <TableCell className="text-secondary">{row.date || '—'}</TableCell>
                          <TableCell className="text-end tabular-nums">{formatIDR(row.sign * row.gross_amount)}</TableCell>
                          <TableCell className="text-end tabular-nums">{formatIDR(row.sign * row.dpp)}</TableCell>
                          <TableCell className="text-end tabular-nums">{formatIDR(row.sign * row.ppn)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              {Number(data.refunds_count) > 0 && (
                <Alert variant="info">
                  <Info />
                  <AlertTitle>Refund mengurangi PPN periode ini</AlertTitle>
                  <AlertDescription>
                    PPN keluaran {formatIDR(data.ppn)} dikurangi PPN refund {formatIDR(data.refund_ppn)} menjadi {formatIDR(data.net_ppn)}.
                    Penjualan pada periode sebelumnya tetap tercatat.
                  </AlertDescription>
                </Alert>
              )}

              <div className="overflow-hidden rounded-2xl border border-border bg-surface">
                <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
                  <p className="m-0 text-[0.9rem] font-bold text-ink">PPN Masukan (Pembelian)</p>
                  <Separator orientation="vertical" className="h-4" />
                  <p className="m-0 text-[0.78rem] text-muted">
                    {data.input_purchases_count || 0} pembelian dengan PPN masukan · total {formatIDR(data.input_ppn)}
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>No. Faktur</TableHead>
                        <TableHead>Supplier</TableHead>
                        <TableHead>Tanggal</TableHead>
                        <TableHead className="text-end">DPP</TableHead>
                        <TableHead className="text-end">PPN Masukan</TableHead>
                        <TableHead className="text-end">Total Bayar</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(data.input_taxes || []).length === 0 && (
                        <EmptyRows colSpan={6} text="Belum ada pembelian dengan PPN masukan pada periode ini." />
                      )}
                      {(data.input_taxes || []).map((row) => (
                        <TableRow key={row.purchase_id}>
                          <TableCell className="font-semibold text-ink">{row.invoice_number || '—'}</TableCell>
                          <TableCell className="text-secondary">{row.supplier}</TableCell>
                          <TableCell className="text-secondary">{row.date || '—'}</TableCell>
                          <TableCell className="text-end tabular-nums">{formatIDR(row.dpp)}</TableCell>
                          <TableCell className="text-end font-semibold tabular-nums">{formatIDR(row.ppn)}</TableCell>
                          <TableCell className="text-end tabular-nums">{formatIDR(row.total)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </>
          );
        })()}

        {!loading && !error && data && tab === 'cash-flow' && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <Stat label="Kas masuk" value={formatIDR(data.cash_in)} note={`${data.sales_payments_count || 0} pembayaran`} tone="good" />
              <Stat label="Refund pelanggan" value={formatIDR(data.refunds)} note={`${data.refunds_count || 0} refund`} />
              <Stat label="Pembelian stok" value={formatIDR(data.purchases)} note={`${data.purchases_count || 0} pembelian`} />
              <Stat label="Biaya operasional" value={formatIDR(data.operating_expenses)} note={`${data.operating_expenses_count || 0} catatan`} />
              <Stat
                label="Arus kas bersih"
                value={formatIDR(data.net_cash_flow)}
                note="Kas masuk - kas keluar"
                tone={Number(data.net_cash_flow) >= 0 ? 'good' : 'bad'}
              />
            </div>

            <div className="overflow-hidden rounded-2xl border border-border bg-surface">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Kategori</TableHead>
                      <TableHead>Keterangan</TableHead>
                      <TableHead>Arus</TableHead>
                      <TableHead className="text-end">Jumlah</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(data.rows || []).map((row) => (
                      <TableRow key={row.label}>
                        <TableCell className="text-secondary">{row.category}</TableCell>
                        <TableCell className="font-semibold text-ink">
                          {row.label}
                          <span className="ms-2 text-[0.78rem] font-normal text-muted">{row.count || 0} transaksi</span>
                        </TableCell>
                        <TableCell>
                          <Badge variant={row.direction === 'in' ? 'success' : 'destructive'}>
                            {row.direction === 'in' ? 'Masuk' : 'Keluar'}
                          </Badge>
                        </TableCell>
                        <TableCell className={`text-end font-semibold tabular-nums ${Number(row.signed_amount) < 0 ? 'text-danger' : 'text-success'}`}>
                          {formatIDR(row.signed_amount)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </>
        )}

        {!loading && !error && data && tab === 'comparison' && (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="Periode ini" value={`${data.period?.from || from} – ${data.period?.to || to}`} note={`${data.days || 0} hari`} />
              <Stat
                label="Periode sebelumnya"
                value={`${data.previous_period?.from || '—'} – ${data.previous_period?.to || '—'}`}
                note={`${data.days || 0} hari, tepat sebelum periode ini`}
              />
              <Stat label="Tarif PPh estimasi" value={percent(data.tax_rate_percent)} note="Dipakai di laba bersih setelah pajak" />
            </div>

            <div className="overflow-hidden rounded-2xl border border-border bg-surface">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Metrik</TableHead>
                      <TableHead className="text-end">Periode ini</TableHead>
                      <TableHead className="text-end">Periode sebelumnya</TableHead>
                      <TableHead className="text-end">Selisih</TableHead>
                      <TableHead className="text-end">% Perubahan</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(data.rows || []).length === 0 && <EmptyRows colSpan={5} text="Belum ada data perbandingan." />}
                    {(data.rows || []).map((row) => {
                      const formatValue = row.unit === 'integer'
                        ? (value) => Number(value || 0).toLocaleString('id-ID')
                        : formatIDR;
                      const change = Number(row.change || 0);
                      const highlight = row.key === 'net_profit_after_tax' || row.key === 'net_cash_flow';

                      return (
                        <TableRow key={row.key}>
                          <TableCell className={highlight ? 'font-semibold text-ink' : ''}>{row.label}</TableCell>
                          <TableCell className="text-end font-semibold tabular-nums">{formatValue(row.current)}</TableCell>
                          <TableCell className="text-end tabular-nums">{formatValue(row.previous)}</TableCell>
                          <TableCell className={`text-end font-semibold tabular-nums ${change > 0 ? 'text-success' : change < 0 ? 'text-danger' : ''}`}>
                            {formatSigned(row.change, row.unit)}
                          </TableCell>
                          <TableCell className="text-end tabular-nums">
                            {row.change_percent === null || row.change_percent === undefined ? (
                              <span className="text-muted">—</span>
                            ) : (
                              <Badge variant={change > 0 ? 'success' : change < 0 ? 'destructive' : 'secondary'}>
                                {change > 0 ? '+' : ''}{percent(row.change_percent)}
                              </Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          </>
        )}

        {!loading && !error && data && tab === 'reconciliation' && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <Stat label="Pembayaran diperiksa" value={String(data.payments_count || 0)} note={formatIDR(data.payments_total)} />
              <Stat label="Cocok" value={String(data.matched_count || 0)} note="Nominal dan status sesuai" tone="good" />
              <Stat
                label="Perlu ditinjau"
                value={String(data.issue_count || 0)}
                note="Selisih, status, atau order hilang"
                tone={Number(data.issue_count) > 0 ? 'bad' : 'good'}
              />
              <Stat
                label="Selisih nominal"
                value={formatIDR(data.mismatch_total)}
                note={`${data.amount_mismatch_count || 0} transaksi`}
                tone={Number(data.mismatch_total) > 0 ? 'bad' : 'good'}
              />
              <Stat
                label="Biaya gateway"
                value={formatIDR(data.gateway_fee_total)}
                note="Aktual bila tercatat, sisanya estimasi pengaturan"
              />
              <Stat
                label="Diterima bersih"
                value={formatIDR(data.net_received_total)}
                note={`Nominal bayar - biaya gateway · ${data.refunds_count || 0} refund`}
              />
            </div>

            {Number(data.issue_count) > 0 && (
              <Alert variant="warning">
                <AlertTriangle />
                <AlertTitle>Ada transaksi yang perlu ditinjau</AlertTitle>
                <AlertDescription>
                  {data.issue_count} pembayaran memiliki selisih nominal, status yang belum sinkron, atau order yang tidak ditemukan.
                  Baris bermasalah ditampilkan paling atas.
                </AlertDescription>
              </Alert>
            )}

            <div className="overflow-hidden rounded-2xl border border-border bg-surface">
              <div className="overflow-x-auto">
                <Table className="[&_th]:px-2 [&_td]:px-2">
                  <TableHeader>
                    <TableRow>
                      <TableHead>No. Order</TableHead>
                      <TableHead>Status bayar</TableHead>
                      <TableHead>Status order</TableHead>
                      <TableHead>Metode</TableHead>
                      <TableHead className="text-end">Nominal bayar</TableHead>
                      <TableHead className="text-end">Total order</TableHead>
                      <TableHead className="text-end">Selisih</TableHead>
                      <TableHead className="text-end">Biaya gateway</TableHead>
                      <TableHead className="text-end">Diterima bersih</TableHead>
                      <TableHead>Keterangan</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(data.rows || []).length === 0 && <EmptyRows colSpan={10} text="Belum ada pembayaran pada periode ini." />}
                    {(data.rows || []).map((row) => (
                      <TableRow key={`${row.order_id}-${row.paid_at || row.refunded_at || ''}`}>
                        <TableCell className="font-semibold text-ink">
                          {row.order_number}
                          {row.refunded_at && (
                            <span className="block text-[0.72rem] font-normal text-muted">Refund {formatDateTime(row.refunded_at)}</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={row.payment_status === 'refunded' ? 'destructive' : 'secondary'}>
                            {PAYMENT_STATUS_LABELS[row.payment_status] || row.payment_status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-secondary">
                          {row.order_status ? (ORDER_STATUS_LABELS[row.order_status] || row.order_status) : '—'}
                        </TableCell>
                        <TableCell className="text-secondary">
                          {PAYMENT_METHOD_LABELS[row.payment_method] || row.payment_method || '—'}
                        </TableCell>
                        <TableCell className="text-end tabular-nums">{formatIDR(row.payment_amount)}</TableCell>
                        <TableCell className="text-end tabular-nums">
                          {row.order_total !== null && row.order_total !== undefined ? formatIDR(row.order_total) : '—'}
                        </TableCell>
                        <TableCell className={`text-end tabular-nums ${Number(row.difference) !== 0 ? 'font-semibold text-danger' : ''}`}>
                          {row.difference !== null && row.difference !== undefined ? formatIDR(row.difference) : '—'}
                        </TableCell>
                        <TableCell className="text-end tabular-nums">
                          {formatIDR(row.gateway_fee || 0)}
                          {row.gateway_fee_estimated && (
                            <span className="block text-[0.7rem] text-muted">estimasi</span>
                          )}
                        </TableCell>
                        <TableCell className="text-end font-semibold tabular-nums">
                          {formatIDR(row.net_received ?? row.payment_amount)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={row.is_match ? 'success' : 'destructive'}>{row.issue_label}</Badge>
                        </TableCell>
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

        {!loading && !error && data && tab === 'audit' && (
          <>
            <div className="overflow-hidden rounded-2xl border border-border bg-surface">
              <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
                <Lock className="size-4 text-primary" />
                <p className="m-0 text-[0.9rem] font-bold text-ink">Tutup Buku Periode</p>
                <Separator orientation="vertical" className="h-4" />
                <p className="m-0 text-[0.78rem] text-muted">
                  Kunci periode agar biaya operasional dan pembelian bertanggal di dalamnya tidak bisa ditambah, diubah, atau dihapus.
                </p>
              </div>

              <form onSubmit={submitClosing} className="grid gap-3 p-4">
                {closingError && (
                  <Alert variant="destructive">
                    <AlertTriangle />
                    <AlertTitle>Periode belum bisa ditutup</AlertTitle>
                    <AlertDescription>{closingError.message}</AlertDescription>
                  </Alert>
                )}
                <div className="flex flex-wrap items-end gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="closing-period">Periode (bulan)</Label>
                    <Input
                      id="closing-period"
                      type="month"
                      className="h-11 w-[190px]"
                      value={closingPeriod}
                      onChange={(event) => {
                        setClosingPeriod(event.target.value);
                        setClosingError(null);
                      }}
                    />
                  </div>
                  <div className="grid min-w-[220px] flex-1 gap-1.5">
                    <Label htmlFor="closing-notes">Catatan (opsional)</Label>
                    <Input
                      id="closing-notes"
                      className="h-11"
                      maxLength={500}
                      value={closingNotes}
                      onChange={(event) => setClosingNotes(event.target.value)}
                      placeholder="cth. Tutup buku akhir bulan"
                    />
                  </div>
                  <Button type="submit" className="h-11" isLoading={closingSaving}>
                    <Lock className="size-4" /> Tutup Periode
                  </Button>
                </div>
              </form>

              <div className="overflow-x-auto border-t border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Periode</TableHead>
                      <TableHead className="text-end">Laba bersih saat tutup</TableHead>
                      <TableHead className="text-end">Arus kas bersih</TableHead>
                      <TableHead className="text-end">PPN kurang bayar</TableHead>
                      <TableHead>Ditutup oleh</TableHead>
                      <TableHead>Waktu</TableHead>
                      <TableHead className="text-end">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(data.closings || []).length === 0 && <EmptyRows colSpan={7} text="Belum ada periode yang ditutup." />}
                    {(data.closings || []).map((row) => (
                      <TableRow key={row.id || row._id}>
                        <TableCell className="font-semibold text-ink">{row.period}</TableCell>
                        <TableCell className="text-end font-semibold tabular-nums">{formatIDR(row.summary?.net_profit_after_tax || 0)}</TableCell>
                        <TableCell className="text-end tabular-nums">{formatIDR(row.summary?.net_cash_flow || 0)}</TableCell>
                        <TableCell className="text-end tabular-nums">{formatIDR(row.summary?.tax_payable || 0)}</TableCell>
                        <TableCell className="text-secondary">{row.closed_by_name || '—'}</TableCell>
                        <TableCell className="whitespace-nowrap text-secondary">{formatDateTime(row.closed_at)}</TableCell>
                        <TableCell className="text-end">
                          <Button
                            variant="outline"
                            className="h-11"
                            onClick={() => {
                              setClosingToReopen(row);
                              setClosingReopenError(null);
                            }}
                            aria-label={`Buka kembali periode ${row.period}`}
                          >
                            <LockOpen className="size-4" /> Buka Kembali
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-border bg-surface">
              <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
                <History className="size-4 text-primary" />
                <p className="m-0 text-[0.9rem] font-bold text-ink">Jejak Audit</p>
                <Separator orientation="vertical" className="h-4" />
                <p className="m-0 text-[0.78rem] text-muted">
                  {data.meta?.total ?? (data.logs || []).length} aktivitas pada rentang tanggal terpilih
                </p>
              </div>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Waktu</TableHead>
                      <TableHead>Pengguna</TableHead>
                      <TableHead>Aksi</TableHead>
                      <TableHead>Keterangan</TableHead>
                      <TableHead className="text-end">Nominal</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(data.logs || []).length === 0 && <EmptyRows colSpan={5} text="Belum ada aktivitas keuangan pada rentang tanggal ini." />}
                    {(data.logs || []).map((row) => (
                      <TableRow key={row.id || row._id}>
                        <TableCell className="whitespace-nowrap text-secondary">{formatDateTime(row.created_at)}</TableCell>
                        <TableCell>
                          <p className="m-0 font-semibold text-ink">{row.user_name || 'Sistem'}</p>
                          <p className="m-0 text-[0.72rem] text-muted">{ROLE_LABELS[row.user_role] || row.user_role || '—'}</p>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{AUDIT_ACTIONS[row.action] || row.action}</Badge>
                        </TableCell>
                        <TableCell className="max-w-[420px] min-w-[220px] whitespace-normal text-ink">{row.description}</TableCell>
                        <TableCell className="text-end font-semibold tabular-nums">
                          {row.amount === null || row.amount === undefined ? '—' : formatIDR(row.amount)}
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

      <Dialog open={!!closingToReopen} onOpenChange={(open) => (!open && !closingReopening ? setClosingToReopen(null) : null)}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Buka kembali periode {closingToReopen?.period}?</DialogTitle>
            <DialogDescription>
              Setelah dibuka, biaya operasional dan pembelian bertanggal di periode ini bisa ditambah, diubah, atau dihapus lagi.
              Snapshot tutup buku periode ini akan dihapus dan aktivitasnya tercatat di jejak audit.
            </DialogDescription>
          </DialogHeader>
          {closingReopenError && (
            <Alert variant="destructive">
              <AlertTriangle />
              <AlertTitle>Periode tidak bisa dibuka</AlertTitle>
              <AlertDescription>{closingReopenError.message}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button variant="outline" className="h-11" onClick={() => setClosingToReopen(null)} disabled={closingReopening}>Batal</Button>
            <Button variant="destructive" className="h-11" onClick={confirmReopen} isLoading={closingReopening}>Buka Kembali Periode</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
