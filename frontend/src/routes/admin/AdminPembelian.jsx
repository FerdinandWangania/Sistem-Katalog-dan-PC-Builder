import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  Eye,
  PackagePlus,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  createPurchase,
  entityId,
  formatDate,
  formatIDR,
  getAdmin,
  listProducts,
  listPurchases,
  logoutAdmin,
} from '@/lib/admin.js';

function isoDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function defaultPeriod() {
  const now = new Date();
  return { from: isoDate(new Date(now.getFullYear(), now.getMonth(), 1)), to: isoDate(now) };
}

function purchasePreview(purchase) {
  const items = purchase.items || [];
  if (items.length === 0) return '—';
  const first = items[0]?.name || 'Produk';
  return items.length > 1 ? `${first} +${items.length - 1} lainnya` : first;
}

function formatHppChange(before, after) {
  const next = formatIDR(after || 0);
  if (before === null || before === undefined) return next;
  return `${formatIDR(before)} → ${next}`;
}

export default function AdminPembelian() {
  const navigate = useNavigate();
  const admin = getAdmin();
  const allowed = !!admin && ['keuangan', 'superadmin'].includes(admin.role);

  const [from, setFrom] = useState(defaultPeriod().from);
  const [to, setTo] = useState(defaultPeriod().to);
  const [search, setSearch] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [detail, setDetail] = useState(null);

  const [purchaseForm, setPurchaseForm] = useState(null);
  const [purchaseSaving, setPurchaseSaving] = useState(false);
  const [purchaseFormError, setPurchaseFormError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const [productQuery, setProductQuery] = useState('');
  const [productResults, setProductResults] = useState([]);
  const [productSearching, setProductSearching] = useState(false);
  const [productAddError, setProductAddError] = useState(null);

  const handleAuthError = useCallback(
    (err) => {
      if (err?.status !== 401) return false;
      logoutAdmin();
      navigate('/login-admin', { replace: true });
      return true;
    },
    [navigate],
  );

  const query = useMemo(() => ({ from, to }), [from, to]);

  const load = useCallback(async () => {
    if (!allowed) return;
    if (from && to && to < from) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listPurchases(query);
      setData(res.data || null);
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [allowed, from, to, query, handleAuthError]);

  useEffect(() => {
    load();
  }, [load]);

  const purchaseOpen = !!purchaseForm;

  useEffect(() => {
    if (!purchaseOpen) {
      setProductResults([]);
      setProductSearching(false);
      return;
    }

    const keyword = productQuery.trim();
    if (keyword.length < 2) {
      setProductResults([]);
      setProductSearching(false);
      return;
    }

    let cancelled = false;
    setProductSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await listProducts({ q: keyword, per_page: 8 });
        if (!cancelled) setProductResults(res.data || []);
      } catch (err) {
        if (!cancelled) {
          setProductResults([]);
          if (err?.status === 401) handleAuthError(err);
        }
      } finally {
        if (!cancelled) setProductSearching(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [productQuery, purchaseOpen, handleAuthError]);

  const invalidRange = from && to && to < from;

  const filtered = useMemo(() => {
    const list = data?.purchases || [];
    const keyword = search.trim().toLowerCase();
    if (!keyword) return list;
    return list.filter((purchase) => {
      const haystack = [
        purchase.supplier,
        purchase.invoice_number,
        purchase.notes,
        ...(purchase.items || []).map((item) => item.name),
      ];
      return haystack.filter(Boolean).some((value) => String(value).toLowerCase().includes(keyword));
    });
  }, [data, search]);

  const filteredSummary = useMemo(() => filtered.reduce((acc, purchase) => {
    acc.qty += Number(purchase.total_qty || 0);
    acc.amount += Number(purchase.grand_total ?? purchase.total_amount ?? 0);
    return acc;
  }, { qty: 0, amount: 0 }), [filtered]);

  const purchaseTotal = useMemo(() => {
    if (!purchaseForm) return 0;
    return purchaseForm.items.reduce((sum, item) => {
      const qty = Number(item.qty);
      const cost = Number(item.unit_cost);
      if (!Number.isFinite(qty) || !Number.isFinite(cost)) return sum;
      return sum + Math.max(0, qty) * Math.max(0, cost);
    }, 0);
  }, [purchaseForm]);

  const purchaseQty = useMemo(() => {
    if (!purchaseForm) return 0;
    return purchaseForm.items.reduce((sum, item) => {
      const qty = Number(item.qty);
      return sum + (Number.isFinite(qty) && qty > 0 ? qty : 0);
    }, 0);
  }, [purchaseForm]);

  const purchaseTaxPreview = useMemo(() => {
    const rate = Number(purchaseForm?.tax_rate);
    const included = !!purchaseForm?.tax_included;
    const safeRate = Number.isFinite(rate) && rate > 0 ? rate : 0;
    let tax = 0;
    let dpp = purchaseTotal;
    let grandTotal = purchaseTotal;

    if (safeRate > 0) {
      if (included) {
        tax = (purchaseTotal * safeRate) / (100 + safeRate);
        dpp = purchaseTotal - tax;
      } else {
        tax = (purchaseTotal * safeRate) / 100;
        grandTotal = purchaseTotal + tax;
      }
    }

    return {
      rate: safeRate,
      included,
      tax: Math.round(tax * 100) / 100,
      dpp: Math.round(dpp * 100) / 100,
      grandTotal: Math.round(grandTotal * 100) / 100,
    };
  }, [purchaseForm, purchaseTotal]);

  const openCreate = () => {
    setPurchaseForm({
      supplier: '',
      invoice_number: '',
      purchase_date: isoDate(new Date()),
      notes: '',
      tax_rate: '',
      tax_included: false,
      items: [],
    });
    setFieldErrors({});
    setPurchaseFormError(null);
    setProductQuery('');
    setProductResults([]);
    setProductAddError(null);
  };

  const closeCreate = () => {
    if (purchaseSaving) return;
    setPurchaseForm(null);
    setFieldErrors({});
    setPurchaseFormError(null);
    setProductQuery('');
    setProductResults([]);
    setProductAddError(null);
  };

  const setField = (key, value) => {
    setPurchaseForm((current) => (current ? { ...current, [key]: value } : current));
    setFieldErrors((current) => ({ ...current, [key]: null }));
  };

  const addProduct = (product) => {
    const id = entityId(product);
    if (!id || !purchaseForm) return;

    if (purchaseForm.items.some((item) => item.product_id === id)) {
      setProductAddError('Produk sudah ada dalam daftar pembelian.');
      return;
    }

    const hpp = product.hpp !== null && product.hpp !== undefined ? Number(product.hpp) : null;
    const nextItem = {
      product_id: id,
      name: product.name || 'Produk',
      sku: product.sku || '',
      stock: Number(product.stock || 0),
      hpp,
      qty: '1',
      unit_cost: hpp !== null && Number.isFinite(hpp) ? String(Math.round(hpp)) : '',
    };

    setPurchaseForm((current) => (current ? { ...current, items: [...current.items, nextItem] } : current));
    setProductQuery('');
    setProductResults([]);
    setProductAddError(null);
    setFieldErrors((current) => ({ ...current, items: null }));
  };

  const setLine = (index, key, value) => {
    setPurchaseForm((current) => (current
      ? {
        ...current,
        items: current.items.map((item, i) => (i === index ? { ...item, [key]: value } : item)),
      }
      : current));
    setFieldErrors((current) => ({
      ...current,
      [`item_${index}_${key === 'unit_cost' ? 'cost' : 'qty'}`]: null,
    }));
  };

  const removeLine = (index) => {
    setPurchaseForm((current) => (current
      ? { ...current, items: current.items.filter((_, i) => i !== index) }
      : current));
    setFieldErrors({});
  };

  const submitPurchase = async (event) => {
    event?.preventDefault?.();
    if (!purchaseForm || purchaseSaving) return;

    const errors = {};
    if (!purchaseForm.supplier.trim()) errors.supplier = 'Supplier wajib diisi.';
    if (!purchaseForm.purchase_date) errors.purchase_date = 'Tanggal pembelian wajib diisi.';
    if (purchaseForm.items.length === 0) errors.items = 'Tambahkan minimal satu produk.';
    const taxRate = purchaseForm.tax_rate === '' ? 0 : Number(purchaseForm.tax_rate);
    if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 30) {
      errors.tax_rate = 'Tarif PPN masukan harus 0 sampai 30%.';
    }

    purchaseForm.items.forEach((item, index) => {
      const qty = Number(item.qty);
      const cost = Number(item.unit_cost);
      if (!Number.isFinite(qty) || !Number.isInteger(qty) || qty < 1) {
        errors[`item_${index}_qty`] = 'Qty minimal 1.';
      }
      if (!Number.isFinite(cost) || cost < 1) {
        errors[`item_${index}_cost`] = 'Harga beli minimal Rp1.';
      }
    });

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setPurchaseSaving(true);
    setPurchaseFormError(null);
    try {
      const invoice = purchaseForm.invoice_number.trim();
      const notes = purchaseForm.notes.trim();
      const res = await createPurchase({
        supplier: purchaseForm.supplier.trim(),
        invoice_number: invoice !== '' ? invoice : null,
        purchase_date: purchaseForm.purchase_date,
        notes: notes !== '' ? notes : null,
        tax_rate: taxRate,
        tax_included: !!purchaseForm.tax_included,
        items: purchaseForm.items.map((item) => ({
          product_id: item.product_id,
          qty: Number(item.qty),
          unit_cost: Number(item.unit_cost),
        })),
      });
      setPurchaseForm(null);
      setProductQuery('');
      setProductResults([]);
      setNotice(res.message || 'Pembelian berhasil dicatat.');
      await load();
    } catch (err) {
      if (handleAuthError(err)) return;
      if (err.fields) setFieldErrors(err.fields);
      setPurchaseFormError(err);
    } finally {
      setPurchaseSaving(false);
    }
  };

  if (!allowed) {
    return (
      <AdminShell title="Pembelian" description="Catat pembelian stok dan HPP aktual dari supplier.">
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
      title="Pembelian"
      description="Catat pembelian stok dari supplier. Stok bertambah dan HPP produk diperbarui memakai rata-rata bergerak."
      actions={
        <>
          <Button variant="outline" className="h-11" onClick={load} disabled={loading || invalidRange}>
            <RefreshCw className="size-4" /> Muat ulang
          </Button>
          <Button className="h-11" onClick={openCreate}>
            <Plus className="size-4" /> Catat Pembelian
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <div className="rounded-2xl border border-border bg-surface p-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="buy-from">Dari tanggal</Label>
              <Input id="buy-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="h-11 w-[170px]" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="buy-to">Sampai tanggal</Label>
              <Input id="buy-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} className="h-11 w-[170px]" />
            </div>
            <div className="grid min-w-[220px] flex-1 gap-1.5">
              <Label htmlFor="buy-search">Cari</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <Input
                  id="buy-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Cari supplier, no. faktur, atau produk..."
                  className="h-11 ps-9"
                />
              </div>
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
            <AlertTitle>Gagal memuat pembelian</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}

        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
            <p className="m-0 text-[0.9rem] font-bold text-ink">Riwayat Pembelian</p>
            <Separator orientation="vertical" className="h-4" />
            <p className="m-0 text-[0.78rem] text-muted">
              {filtered.length} pembelian · {filteredSummary.qty} unit · {formatIDR(filteredSummary.amount)}
            </p>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead>No. Faktur</TableHead>
                  <TableHead>Produk</TableHead>
                  <TableHead className="text-end">Total</TableHead>
                  <TableHead className="text-end">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={`skeleton-${i}`}>
                    <TableCell colSpan={6}><Skeleton className="h-7 w-full" /></TableCell>
                  </TableRow>
                ))}

                {!loading && filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <div className="flex flex-col items-center gap-1 py-8 text-center">
                        <ShoppingCart className="size-7 text-muted" />
                        <p className="m-0 font-semibold text-ink">
                          {search.trim() ? 'Tidak ada pembelian yang cocok' : 'Belum ada pembelian pada periode ini'}
                        </p>
                        <p className="m-0 text-[0.85rem] text-secondary">
                          Klik Catat Pembelian untuk menambah stok dan memperbarui HPP produk.
                        </p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}

                {!loading && filtered.map((purchase) => (
                  <TableRow key={purchase.id || purchase._id}>
                    <TableCell className="whitespace-nowrap text-secondary">{formatDate(purchase.date)}</TableCell>
                    <TableCell className="max-w-[220px] whitespace-normal font-semibold text-ink">{purchase.supplier}</TableCell>
                    <TableCell className="text-secondary">{purchase.invoice_number || '—'}</TableCell>
                    <TableCell className="min-w-[220px] max-w-[340px] whitespace-normal">
                      <p className="m-0 font-semibold text-ink">{purchasePreview(purchase)}</p>
                      <p className="m-0 text-[0.75rem] text-muted">
                        {(purchase.items || []).length} produk · {purchase.total_qty || 0} unit
                      </p>
                    </TableCell>
                    <TableCell className="text-end">
                      <p className="m-0 font-semibold tabular-nums">{formatIDR(purchase.grand_total ?? purchase.total_amount)}</p>
                      {Number(purchase.tax_amount) > 0 && (
                        <p className="m-0 text-[0.72rem] text-muted">PPN masukan {formatIDR(purchase.tax_amount)}</p>
                      )}
                    </TableCell>
                    <TableCell className="text-end">
                      <Button variant="outline" className="h-11" onClick={() => setDetail(purchase)}>
                        <Eye className="size-4" /> Detail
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
        <DialogContent size="4xl" className="flex max-h-[92vh] flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b border-border px-4 py-3">
            <DialogTitle>Detail Pembelian</DialogTitle>
            <DialogDescription>
              {detail?.supplier} · {formatDate(detail?.date)}
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-subtle/40 px-3 py-2">
                <p className="m-0 text-[0.72rem] font-semibold text-secondary">No. Faktur</p>
                <p className="m-0 mt-0.5 text-[0.85rem] font-semibold text-ink">{detail?.invoice_number || '—'}</p>
              </div>
              <div className="rounded-xl border border-border bg-subtle/40 px-3 py-2">
                <p className="m-0 text-[0.72rem] font-semibold text-secondary">Dicatat oleh</p>
                <p className="m-0 mt-0.5 text-[0.85rem] font-semibold text-ink">{detail?.created_by_name || '—'}</p>
              </div>
              <div className="rounded-xl border border-border bg-subtle/40 px-3 py-2">
                <p className="m-0 text-[0.72rem] font-semibold text-secondary">Total qty</p>
                <p className="m-0 mt-0.5 text-[0.85rem] font-semibold tabular-nums text-ink">{detail?.total_qty || 0} unit</p>
              </div>
              <div className="rounded-xl border border-border bg-subtle/40 px-3 py-2">
                <p className="m-0 text-[0.72rem] font-semibold text-secondary">Subtotal harga beli</p>
                <p className="m-0 mt-0.5 text-[0.85rem] font-extrabold tabular-nums text-ink">{formatIDR(detail?.total_amount || 0)}</p>
              </div>
              {Number(detail?.tax_amount) > 0 && (
                <>
                  <div className="rounded-xl border border-border bg-subtle/40 px-3 py-2">
                    <p className="m-0 text-[0.72rem] font-semibold text-secondary">
                      PPN masukan ({Number(detail?.tax_rate || 0).toLocaleString('id-ID')}%{detail?.tax_included ? ', termasuk' : ', di luar harga'})
                    </p>
                    <p className="m-0 mt-0.5 text-[0.85rem] font-extrabold tabular-nums text-ink">{formatIDR(detail?.tax_amount || 0)}</p>
                    <p className="m-0 mt-0.5 text-[0.72rem] text-muted">DPP {formatIDR(detail?.dpp_amount || 0)}</p>
                  </div>
                  <div className="rounded-xl border border-border bg-subtle/40 px-3 py-2">
                    <p className="m-0 text-[0.72rem] font-semibold text-secondary">Total bayar termasuk PPN</p>
                    <p className="m-0 mt-0.5 text-[0.85rem] font-extrabold tabular-nums text-ink">{formatIDR(detail?.grand_total || 0)}</p>
                  </div>
                </>
              )}
            </div>

            {detail?.notes && (
              <div className="rounded-xl border border-border bg-subtle/40 px-3 py-2">
                <p className="m-0 text-[0.72rem] font-semibold text-secondary">Catatan</p>
                <p className="m-0 mt-0.5 text-[0.85rem] text-ink">{detail.notes}</p>
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[200px]">Produk</TableHead>
                    <TableHead className="text-end">Qty</TableHead>
                    <TableHead className="text-end">Harga Beli</TableHead>
                    <TableHead className="text-end">Subtotal</TableHead>
                    <TableHead>Stok</TableHead>
                    <TableHead>HPP Rata-rata</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(detail?.items || []).map((item) => (
                    <TableRow key={item.product_id}>
                      <TableCell className="whitespace-normal">
                        <p className="m-0 font-semibold text-ink">{item.name}</p>
                        <p className="m-0 text-[0.72rem] text-muted">SKU {item.sku || '—'}</p>
                      </TableCell>
                      <TableCell className="text-end tabular-nums">{item.qty}</TableCell>
                      <TableCell className="text-end tabular-nums">{formatIDR(item.unit_cost)}</TableCell>
                      <TableCell className="text-end font-semibold tabular-nums">{formatIDR(item.subtotal)}</TableCell>
                      <TableCell className="whitespace-nowrap text-secondary tabular-nums">
                        {item.stock_before} → {item.stock_after}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-secondary tabular-nums">
                        {formatHppChange(item.hpp_before, item.hpp_after)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          <DialogFooter className="mx-0 mb-0 rounded-b-xl border-t border-border bg-subtle/50 p-4">
            <Button variant="outline" className="h-11" onClick={() => setDetail(null)}>Tutup</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!purchaseForm} onOpenChange={(open) => (!open ? closeCreate() : null)}>
        <DialogContent size="4xl" className="flex max-h-[92vh] flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b border-border px-4 py-3">
            <DialogTitle>Catat Pembelian</DialogTitle>
            <DialogDescription>
              Stok produk bertambah dan HPP diperbarui memakai rata-rata bergerak dari harga beli.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={submitPurchase} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
              {purchaseFormError && (
                <Alert variant="destructive">
                  <AlertTriangle />
                  <AlertTitle>Pembelian belum bisa disimpan</AlertTitle>
                  <AlertDescription>{purchaseFormError.message}</AlertDescription>
                </Alert>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="purchase-supplier">Supplier</Label>
                  <Input
                    id="purchase-supplier"
                    className="h-11"
                    value={purchaseForm?.supplier || ''}
                    onChange={(event) => setField('supplier', event.target.value)}
                    placeholder="cth. PT Distributor Komputer"
                  />
                  {fieldErrors.supplier && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.supplier}</p>}
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="purchase-invoice">No. Faktur (opsional)</Label>
                  <Input
                    id="purchase-invoice"
                    className="h-11"
                    value={purchaseForm?.invoice_number || ''}
                    onChange={(event) => setField('invoice_number', event.target.value)}
                    placeholder="cth. INV-2026-001"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="purchase-date">Tanggal pembelian</Label>
                  <Input
                    id="purchase-date"
                    type="date"
                    className="h-11"
                    value={purchaseForm?.purchase_date || ''}
                    onChange={(event) => setField('purchase_date', event.target.value)}
                  />
                  {fieldErrors.purchase_date && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.purchase_date}</p>}
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="purchase-notes">Catatan (opsional)</Label>
                  <Input
                    id="purchase-notes"
                    className="h-11"
                    value={purchaseForm?.notes || ''}
                    onChange={(event) => setField('notes', event.target.value)}
                    placeholder="cth. Pengiriman batch pertama"
                  />
                </div>
              </div>

              <div className="grid items-start gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="purchase-tax-rate">PPN masukan (%)</Label>
                  <Input
                    id="purchase-tax-rate"
                    type="number"
                    min="0"
                    max="30"
                    step="any"
                    inputMode="decimal"
                    className="h-11"
                    value={purchaseForm?.tax_rate ?? ''}
                    onChange={(event) => setField('tax_rate', event.target.value)}
                    placeholder="0 = tanpa PPN masukan"
                  />
                  {fieldErrors.tax_rate && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.tax_rate}</p>}
                  <p className="m-0 text-[0.72rem] text-muted">
                    Dicatat sebagai PPN masukan di laporan PPN. HPP tetap memakai harga beli item di bawah.
                  </p>
                </div>
                <div className="grid gap-1.5">
                  <Label>Perlakuan PPN</Label>
                  <label
                    htmlFor="purchase-tax-included"
                    className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-subtle/40 px-3 text-[0.82rem] font-semibold text-ink"
                  >
                    <Checkbox
                      id="purchase-tax-included"
                      checked={!!purchaseForm?.tax_included}
                      onCheckedChange={(checked) => setField('tax_included', !!checked)}
                    />
                    Harga beli sudah termasuk PPN
                  </label>
                  <p className="m-0 text-[0.72rem] text-muted">
                    {purchaseForm?.tax_included
                      ? 'PPN dihitung dari dalam subtotal, total bayar sama dengan subtotal.'
                      : 'PPN dihitung dari luar subtotal dan ditambahkan ke total bayar.'}
                  </p>
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="purchase-product-search">Tambah produk</Label>
                <div className="relative">
                  <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                  <Input
                    id="purchase-product-search"
                    className="h-11 ps-9"
                    value={productQuery}
                    onChange={(event) => {
                      setProductQuery(event.target.value);
                      setProductAddError(null);
                    }}
                    placeholder="Cari nama produk (min. 2 karakter)..."
                    autoComplete="off"
                  />
                </div>
                {productAddError && <p className="m-0 text-[0.78rem] font-semibold text-danger">{productAddError}</p>}
                {productSearching && <p className="m-0 text-[0.78rem] text-muted">Mencari produk...</p>}
                {!productSearching && productQuery.trim().length >= 2 && productResults.length === 0 && (
                  <p className="m-0 text-[0.78rem] text-muted">Produk tidak ditemukan.</p>
                )}
                {productResults.length > 0 && (
                  <div className="overflow-hidden rounded-xl border border-border">
                    {productResults.map((product) => (
                      <button
                        key={entityId(product)}
                        type="button"
                        onClick={() => addProduct(product)}
                        className="flex min-h-11 w-full items-center justify-between gap-3 border-b border-border px-3 py-2 text-start last:border-b-0 hover:bg-subtle focus-visible:bg-subtle focus-visible:outline-none"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-[0.82rem] font-semibold text-ink">{product.name}</span>
                          <span className="block text-[0.72rem] text-muted">
                            SKU {product.sku || '—'} · Stok {product.stock ?? 0} · HPP {formatIDR(product.hpp || 0)}
                          </span>
                        </span>
                        <Plus className="size-4 shrink-0 text-primary" />
                      </button>
                    ))}
                  </div>
                )}
                {fieldErrors.items && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.items}</p>}
              </div>

              <div className="grid gap-2">
                <div className="flex items-center justify-between gap-2">
                  <Label>Item pembelian</Label>
                  <span className="text-[0.78rem] text-muted">{purchaseForm?.items.length || 0} produk</span>
                </div>

                {(!purchaseForm?.items || purchaseForm.items.length === 0) ? (
                  <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center">
                    <PackagePlus className="mx-auto size-7 text-muted" />
                    <p className="m-0 mt-1 text-[0.85rem] text-secondary">
                      Belum ada produk. Cari produk di atas lalu klik untuk menambah.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="min-w-[240px]">Produk</TableHead>
                          <TableHead className="w-[100px]">Qty</TableHead>
                          <TableHead className="w-[150px]">Harga Beli</TableHead>
                          <TableHead className="text-end">Subtotal</TableHead>
                          <TableHead className="w-[60px] text-end">Aksi</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {purchaseForm.items.map((item, index) => {
                          const qty = Number(item.qty);
                          const cost = Number(item.unit_cost);
                          const subtotal = Number.isFinite(qty) && Number.isFinite(cost) ? Math.max(0, qty) * Math.max(0, cost) : 0;

                          return (
                            <TableRow key={item.product_id}>
                              <TableCell className="whitespace-normal">
                                <p className="m-0 font-semibold text-ink">{item.name}</p>
                                <p className="m-0 text-[0.72rem] text-muted">
                                  SKU {item.sku || '—'} · Stok {item.stock} · HPP saat ini {formatIDR(item.hpp || 0)}
                                </p>
                              </TableCell>
                              <TableCell>
                                <Input
                                  type="number"
                                  min="1"
                                  step="1"
                                  inputMode="numeric"
                                  className="h-11 w-[80px]"
                                  value={item.qty}
                                  onChange={(event) => setLine(index, 'qty', event.target.value)}
                                  aria-label={`Qty ${item.name}`}
                                />
                                {fieldErrors[`item_${index}_qty`] && (
                                  <p className="m-0 mt-1 text-[0.72rem] font-semibold text-danger">{fieldErrors[`item_${index}_qty`]}</p>
                                )}
                              </TableCell>
                              <TableCell>
                                <Input
                                  type="number"
                                  min="1"
                                  step="1"
                                  inputMode="numeric"
                                  className="h-11 w-[120px]"
                                  value={item.unit_cost}
                                  onChange={(event) => setLine(index, 'unit_cost', event.target.value)}
                                  aria-label={`Harga beli ${item.name}`}
                                />
                                {fieldErrors[`item_${index}_cost`] && (
                                  <p className="m-0 mt-1 text-[0.72rem] font-semibold text-danger">{fieldErrors[`item_${index}_cost`]}</p>
                                )}
                              </TableCell>
                              <TableCell className="text-end font-semibold tabular-nums">{formatIDR(subtotal)}</TableCell>
                              <TableCell className="text-end">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="size-11 text-destructive"
                                  onClick={() => removeLine(index)}
                                  aria-label={`Hapus ${item.name}`}
                                >
                                  <Trash2 className="size-4" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>

              <div className="grid gap-1.5 rounded-xl border border-border bg-subtle/40 px-3 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="m-0 text-[0.78rem] text-secondary">{purchaseQty} unit dari {purchaseForm?.items.length || 0} produk</p>
                  <p className="m-0 text-[0.82rem] tabular-nums text-secondary">
                    Subtotal <span className="font-semibold text-ink">{formatIDR(purchaseTotal)}</span>
                  </p>
                </div>
                {purchaseTaxPreview.rate > 0 ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[0.8rem] text-secondary">
                      <span>
                        PPN masukan {purchaseTaxPreview.rate.toLocaleString('id-ID')}% ({purchaseTaxPreview.included ? 'termasuk' : 'di luar harga'})
                      </span>
                      <span className="font-semibold tabular-nums text-ink">{formatIDR(purchaseTaxPreview.tax)}</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-1.5">
                      <span className="text-[0.82rem] font-semibold text-ink">Total bayar</span>
                      <p className="m-0 text-[0.95rem] font-extrabold tabular-nums text-ink">{formatIDR(purchaseTaxPreview.grandTotal)}</p>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-1.5">
                    <span className="text-[0.82rem] font-semibold text-ink">Total bayar</span>
                    <p className="m-0 text-[0.95rem] font-extrabold tabular-nums text-ink">{formatIDR(purchaseTotal)}</p>
                  </div>
                )}
              </div>
            </div>

            <DialogFooter className="mx-0 mb-0 rounded-b-xl border-t border-border bg-subtle/50 p-4">
              <Button type="button" variant="outline" className="h-11" onClick={closeCreate} disabled={purchaseSaving}>Batal</Button>
              <Button type="submit" className="h-11" isLoading={purchaseSaving}>Simpan Pembelian</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
