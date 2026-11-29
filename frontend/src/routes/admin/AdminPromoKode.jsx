import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Check, Pencil, Plus, RefreshCw, Search, Ticket, Trash2 } from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  createPromoCode,
  deletePromoCode,
  entityId,
  formatIDR,
  listBrands,
  listPromoCodes,
  logoutAdmin,
  updatePromoCode,
} from '@/lib/admin.js';

function dateOnly(value) {
  return value ? String(value).slice(0, 10) : '';
}

function statusOf(code) {
  if (code.is_active === false) return { label: 'Nonaktif', variant: 'secondary' };
  const now = Date.now();
  const start = code.start_date ? new Date(code.start_date).getTime() : null;
  const end = code.end_date ? new Date(code.end_date).getTime() : null;
  if (start && now < start) return { label: 'Terjadwal', variant: 'info' };
  if (end && now > end) return { label: 'Kedaluwarsa', variant: 'warning' };
  return { label: 'Aktif', variant: 'success' };
}

const EMPTY_FORM = {
  code: '',
  discount_percentage: '',
  min_subtotal: '',
  brands: [],
  start_date: '',
  end_date: '',
  is_active: true,
};

export default function AdminPromoKode() {
  const navigate = useNavigate();

  const [rows, setRows] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [query, setQuery] = useState('');

  const [form, setForm] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [brands, setBrands] = useState([]);
  const [brandSearch, setBrandSearch] = useState('');

  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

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
      const res = await listPromoCodes();
      setRows(res.data || []);
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err);
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [handleAuthError]);

  useEffect(() => {
    load();
  }, [load]);

  const loadBrands = async () => {
    if (brands.length > 0) return;
    try {
      const res = await listBrands();
      setBrands(res.data || []);
    } catch (err) {
      if (!handleAuthError(err)) setFormError(err);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows || [];
    if (!q) return list;
    return list.filter((code) =>
      [code.code, ...(code.brands || [])]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q)),
    );
  }, [rows, query]);

  const visibleBrands = useMemo(() => {
    const q = brandSearch.trim().toLowerCase();
    if (!q) return brands;
    return brands.filter((brand) => String(brand.name || '').toLowerCase().includes(q));
  }, [brands, brandSearch]);

  const openCreate = () => {
    const now = new Date();
    const end = new Date(now);
    end.setDate(end.getDate() + 30);
    setForm({
      mode: 'create',
      values: {
        ...EMPTY_FORM,
        start_date: now.toISOString().slice(0, 10),
        end_date: end.toISOString().slice(0, 10),
      },
    });
    setFieldErrors({});
    setFormError(null);
    setBrandSearch('');
    loadBrands();
  };

  const openEdit = (code) => {
    setForm({
      mode: 'edit',
      id: entityId(code),
      values: {
        code: code.code || '',
        discount_percentage: code.discount_percentage ?? '',
        min_subtotal: code.min_subtotal ?? '',
        brands: code.brands || [],
        start_date: dateOnly(code.start_date),
        end_date: dateOnly(code.end_date),
        is_active: code.is_active !== false,
      },
    });
    setFieldErrors({});
    setFormError(null);
    setBrandSearch('');
    loadBrands();
  };

  const setField = (key, value) => {
    setForm((current) => (current ? { ...current, values: { ...current.values, [key]: value } } : current));
    setFieldErrors((current) => ({ ...current, [key]: null }));
  };

  const toggleBrand = (name) => {
    const current = form?.values.brands || [];
    setField('brands', current.includes(name) ? current.filter((b) => b !== name) : [...current, name]);
  };

  const submit = async (event) => {
    event?.preventDefault?.();
    if (!form || saving) return;

    const errors = {};
    if (!String(form.values.code || '').trim()) errors.code = 'Kode wajib diisi.';
    const pct = Number(form.values.discount_percentage);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) errors.discount_percentage = 'Diskon harus 0–100%.';
    if (!form.values.start_date) errors.start_date = 'Tanggal mulai wajib diisi.';
    if (!form.values.end_date) errors.end_date = 'Tanggal berakhir wajib diisi.';
    if (form.values.start_date && form.values.end_date && form.values.end_date < form.values.start_date) {
      errors.end_date = 'Tanggal berakhir harus setelah tanggal mulai.';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        code: form.values.code.trim().toUpperCase(),
        discount_percentage: Number(form.values.discount_percentage),
        min_subtotal: form.values.min_subtotal === '' ? null : Number(form.values.min_subtotal),
        brands: form.values.brands.length > 0 ? form.values.brands : null,
        start_date: form.values.start_date,
        end_date: form.values.end_date,
        is_active: form.values.is_active,
      };
      const res = form.mode === 'create'
        ? await createPromoCode(payload)
        : await updatePromoCode(form.id, payload);
      setForm(null);
      setNotice(res.message || 'Kode promo berhasil disimpan.');
      await load();
    } catch (err) {
      if (handleAuthError(err)) return;
      if (err.fields) setFieldErrors(err.fields);
      setFormError(err);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (code) => {
    const id = entityId(code);
    const next = code.is_active === false;
    setRows((current) => (current || []).map((row) => (entityId(row) === id ? { ...row, is_active: next } : row)));
    try {
      await updatePromoCode(id, { is_active: next });
    } catch (err) {
      if (handleAuthError(err)) return;
      setRows((current) => (current || []).map((row) => (entityId(row) === id ? { ...row, is_active: !next } : row)));
      setError(err);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deletePromoCode(entityId(toDelete));
      setToDelete(null);
      setNotice(`Kode ${toDelete.code} dihapus.`);
      await load();
    } catch (err) {
      if (handleAuthError(err)) return;
      setDeleteError(err);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AdminShell
      title="Kode Promo"
      description="Kode persentase dengan batas brand dan minimum belanja. Pembeli memakainya di checkout."
      actions={
        <>
          <Button variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className="size-4" /> Muat ulang
          </Button>
          <Button onClick={openCreate}>
            <Plus className="size-4" /> Tambah Kode
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        {notice && (
          <Alert variant="success">
            <Check />
            <AlertTitle>Berhasil</AlertTitle>
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}

        <div className="rounded-2xl border border-border bg-surface p-3">
          <div className="relative max-w-[380px]">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari kode atau brand..."
              className="ps-9"
              aria-label="Cari kode promo"
            />
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>Gagal memuat kode promo</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}

        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[150px]">Kode</TableHead>
                  <TableHead className="text-end">Diskon</TableHead>
                  <TableHead>Brand</TableHead>
                  <TableHead className="text-end">Min. belanja</TableHead>
                  <TableHead>Periode</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[100px] text-end">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={`skeleton-${i}`}>
                    <TableCell colSpan={7}><Skeleton className="h-7 w-full" /></TableCell>
                  </TableRow>
                ))}

                {!loading && filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7}>
                      <div className="flex flex-col items-center gap-2 py-10 text-center">
                        <Ticket className="size-8 text-muted" />
                        <p className="m-0 font-semibold text-ink">Belum ada kode promo</p>
                        <p className="m-0 text-[0.85rem] text-secondary">Buat kode pertama atau ubah kata kunci.</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}

                {!loading && filtered.map((code) => {
                  const status = statusOf(code);
                  return (
                    <TableRow key={entityId(code)}>
                      <TableCell>
                        <code className="rounded-md border border-border bg-subtle px-2 py-1 text-[0.82rem] font-bold tracking-wide text-ink">
                          {code.code}
                        </code>
                      </TableCell>
                      <TableCell className="text-end font-semibold tabular-nums">{Number(code.discount_percentage || 0)}%</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {(code.brands || []).length === 0 ? (
                            <span className="text-[0.78rem] text-muted">Semua brand</span>
                          ) : (
                            code.brands.map((brand) => <Badge key={brand} variant="secondary">{brand}</Badge>)
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-end tabular-nums">
                        {Number(code.min_subtotal) > 0 ? formatIDR(code.min_subtotal) : '—'}
                      </TableCell>
                      <TableCell className="text-[0.78rem] text-secondary">
                        {dateOnly(code.start_date) || '—'} → {dateOnly(code.end_date) || '—'}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={code.is_active !== false}
                            onCheckedChange={() => toggleActive(code)}
                            aria-label={`${code.is_active === false ? 'Aktifkan' : 'Nonaktifkan'} ${code.code}`}
                          />
                          <Badge variant={status.variant}>{status.label}</Badge>
                        </div>
                      </TableCell>
                      <TableCell className="text-end">
                        <div className="inline-flex gap-1">
                          <Button variant="ghost" size="icon-sm" onClick={() => openEdit(code)} aria-label={`Ubah ${code.code}`}>
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-destructive"
                            onClick={() => { setToDelete(code); setDeleteError(null); }}
                            aria-label={`Hapus ${code.code}`}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>

      <Dialog open={!!form} onOpenChange={(open) => (!open && !saving ? setForm(null) : null)}>
        <DialogContent size="lg" className="flex max-h-[92vh] flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b border-border px-4 py-3">
            <DialogTitle>{form?.mode === 'edit' ? 'Ubah Kode Promo' : 'Tambah Kode Promo'}</DialogTitle>
            <DialogDescription>Kode disimpan dalam huruf kapital. Kosongkan brand agar berlaku untuk semua produk.</DialogDescription>
          </DialogHeader>

          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
              {formError && (
                <Alert variant="destructive">
                  <AlertTriangle />
                  <AlertTitle>Kode belum bisa disimpan</AlertTitle>
                  <AlertDescription>{formError.message}</AlertDescription>
                </Alert>
              )}

              <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
                <div className="grid gap-1.5">
                  <Label htmlFor="promo-code">Kode</Label>
                  <Input
                    id="promo-code"
                    value={form?.values.code || ''}
                    onChange={(event) => setField('code', event.target.value.toUpperCase())}
                    placeholder="GAMING10"
                    className="font-mono uppercase tracking-wide"
                  />
                  {fieldErrors.code && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.code}</p>}
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="promo-code-pct">Diskon (%)</Label>
                  <Input
                    id="promo-code-pct"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={form?.values.discount_percentage ?? ''}
                    onChange={(event) => setField('discount_percentage', event.target.value)}
                  />
                  {fieldErrors.discount_percentage && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.discount_percentage}</p>}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="promo-code-min">Minimum belanja (Rp)</Label>
                  <Input
                    id="promo-code-min"
                    type="number"
                    min="0"
                    step="1000"
                    value={form?.values.min_subtotal ?? ''}
                    onChange={(event) => setField('min_subtotal', event.target.value)}
                    placeholder="0 = tanpa minimum"
                  />
                  {fieldErrors.min_subtotal && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.min_subtotal}</p>}
                </div>
                <div className="grid gap-1.5">
                  <Label>Status</Label>
                  <label className="flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-[0.85rem]">
                    <Switch checked={!!form?.values.is_active} onCheckedChange={(value) => setField('is_active', value)} />
                    {form?.values.is_active ? 'Aktif' : 'Nonaktif'}
                  </label>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="promo-code-start">Mulai</Label>
                  <Input id="promo-code-start" type="date" value={form?.values.start_date || ''} onChange={(event) => setField('start_date', event.target.value)} />
                  {fieldErrors.start_date && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.start_date}</p>}
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="promo-code-end">Berakhir</Label>
                  <Input id="promo-code-end" type="date" value={form?.values.end_date || ''} onChange={(event) => setField('end_date', event.target.value)} />
                  {fieldErrors.end_date && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.end_date}</p>}
                </div>
              </div>

              <div className="grid gap-2">
                <div className="flex items-center justify-between gap-2">
                  <Label>Brand yang memenuhi syarat (opsional)</Label>
                  <Input
                    value={brandSearch}
                    onChange={(event) => setBrandSearch(event.target.value)}
                    placeholder="Cari brand..."
                    className="w-[190px]"
                    aria-label="Cari brand kode promo"
                  />
                </div>
                {fieldErrors.brands && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.brands}</p>}
                <div className="grid max-h-44 grid-cols-2 gap-1 overflow-y-auto rounded-xl border border-border p-2 sm:grid-cols-3">
                  {visibleBrands.map((brand) => {
                    const name = brand.name;
                    const checked = (form?.values.brands || []).includes(name);
                    return (
                      <label key={entityId(brand) || name} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-[0.82rem] hover:bg-subtle">
                        <input type="checkbox" checked={checked} onChange={() => toggleBrand(name)} className="size-4 accent-primary" />
                        <span className="truncate">{name}</span>
                      </label>
                    );
                  })}
                  {visibleBrands.length === 0 && (
                    <p className="col-span-full m-0 py-3 text-center text-[0.8rem] text-muted">Brand tidak ditemukan.</p>
                  )}
                </div>
              </div>

              <p className="m-0 text-[0.75rem] text-muted">
                Diskon dihitung proporsional hanya dari item dengan brand yang memenuhi syarat. Kode berlaku sampai checkout.
              </p>
            </div>

            <DialogFooter className="mx-0 mb-0 rounded-b-xl border-t border-border bg-subtle/50 p-4">
              <Button type="button" variant="outline" onClick={() => setForm(null)} disabled={saving}>Batal</Button>
              <Button type="submit" isLoading={saving}>
                {form?.mode === 'edit' ? 'Simpan Perubahan' : 'Buat Kode'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!toDelete} onOpenChange={(open) => (!open && !deleting ? setToDelete(null) : null)}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Hapus kode promo?</DialogTitle>
            <DialogDescription>Kode {toDelete?.code} tidak bisa dipakai lagi oleh pembeli.</DialogDescription>
          </DialogHeader>
          {deleteError && (
            <Alert variant="destructive">
              <AlertTriangle />
              <AlertTitle>Gagal menghapus</AlertTitle>
              <AlertDescription>{deleteError.message}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)} disabled={deleting}>Batal</Button>
            <Button variant="destructive" onClick={confirmDelete} isLoading={deleting}>Hapus Kode</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
