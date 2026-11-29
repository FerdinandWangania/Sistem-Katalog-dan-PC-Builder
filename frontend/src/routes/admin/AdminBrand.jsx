import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, BadgeCheck, Check, Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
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
  createBrand,
  deleteBrand,
  entityId,
  listAdminBrands,
  logoutAdmin,
  updateBrand,
} from '@/lib/admin.js';

const EMPTY_FORM = { name: '', logo: '', is_active: true };

export default function AdminBrand() {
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
      const res = await listAdminBrands();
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows || [];
    if (!q) return list;
    return list.filter((brand) => String(brand.name || '').toLowerCase().includes(q));
  }, [rows, query]);

  const openCreate = () => {
    setForm({ mode: 'create', values: { ...EMPTY_FORM } });
    setFieldErrors({});
    setFormError(null);
  };

  const openEdit = (brand) => {
    setForm({
      mode: 'edit',
      id: entityId(brand),
      values: {
        name: brand.name || '',
        logo: brand.logo || '',
        is_active: brand.is_active !== false,
      },
    });
    setFieldErrors({});
    setFormError(null);
  };

  const setField = (key, value) => {
    setForm((current) => (current ? { ...current, values: { ...current.values, [key]: value } } : current));
    setFieldErrors((current) => ({ ...current, [key]: null }));
  };

  const submit = async (event) => {
    event?.preventDefault?.();
    if (!form || saving) return;

    const errors = {};
    if (!String(form.values.name || '').trim()) errors.name = 'Nama brand wajib diisi.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        name: form.values.name.trim(),
        logo: form.values.logo.trim() || null,
        is_active: form.values.is_active,
      };
      const res = form.mode === 'create'
        ? await createBrand(payload)
        : await updateBrand(form.id, payload);
      setForm(null);
      setNotice(res.message || 'Brand berhasil disimpan.');
      await load();
    } catch (err) {
      if (handleAuthError(err)) return;
      if (err.fields) setFieldErrors(err.fields);
      setFormError(err);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (brand) => {
    const id = entityId(brand);
    const next = brand.is_active === false;
    setRows((current) => (current || []).map((row) => (entityId(row) === id ? { ...row, is_active: next } : row)));
    try {
      await updateBrand(id, { is_active: next });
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
      await deleteBrand(entityId(toDelete));
      setToDelete(null);
      setNotice(`Brand "${toDelete.name}" dihapus.`);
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
      title="Brand"
      description="Brand dipakai filter katalog dan promo. Brand yang masih dipakai produk tidak bisa diubah namanya atau dihapus."
      actions={
        <>
          <Button variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className="size-4" /> Muat ulang
          </Button>
          <Button onClick={openCreate}>
            <Plus className="size-4" /> Tambah Brand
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
              placeholder="Cari brand..."
              className="ps-9"
              aria-label="Cari brand"
            />
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>Gagal memuat brand</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}

        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[220px]">Brand</TableHead>
                  <TableHead className="text-end">Produk</TableHead>
                  <TableHead>Aktif</TableHead>
                  <TableHead className="w-[100px] text-end">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={`skeleton-${i}`}>
                    <TableCell colSpan={4}><Skeleton className="h-7 w-full" /></TableCell>
                  </TableRow>
                ))}

                {!loading && filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4}>
                      <div className="flex flex-col items-center gap-2 py-10 text-center">
                        <BadgeCheck className="size-8 text-muted" />
                        <p className="m-0 font-semibold text-ink">Tidak ada brand</p>
                        <p className="m-0 text-[0.85rem] text-secondary">Ubah kata kunci atau tambah brand baru.</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}

                {!loading && filtered.map((brand) => (
                  <TableRow key={entityId(brand)}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        {brand.logo ? (
                          <img src={brand.logo} alt="" className="h-8 w-16 rounded-md border border-border bg-surface object-contain p-1" />
                        ) : (
                          <span className="inline-flex h-8 w-16 items-center justify-center rounded-md bg-subtle text-[0.68rem] font-bold text-muted">
                            {String(brand.name || '?').slice(0, 3).toUpperCase()}
                          </span>
                        )}
                        <span className="font-semibold text-ink">{brand.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-end tabular-nums">{brand.product_count ?? 0}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={brand.is_active !== false}
                          onCheckedChange={() => toggleActive(brand)}
                          aria-label={`${brand.is_active === false ? 'Aktifkan' : 'Nonaktifkan'} ${brand.name}`}
                        />
                        <Badge variant={brand.is_active === false ? 'secondary' : 'success'}>
                          {brand.is_active === false ? 'Nonaktif' : 'Aktif'}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="text-end">
                      <div className="inline-flex gap-1">
                        <Button variant="ghost" size="icon-sm" onClick={() => openEdit(brand)} aria-label={`Ubah ${brand.name}`}>
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive"
                          onClick={() => { setToDelete(brand); setDeleteError(null); }}
                          aria-label={`Hapus ${brand.name}`}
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
      </div>

      <Dialog open={!!form} onOpenChange={(open) => (!open && !saving ? setForm(null) : null)}>
        <DialogContent size="md" className="flex max-h-[92vh] flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b border-border px-4 py-3">
            <DialogTitle>{form?.mode === 'edit' ? 'Ubah Brand' : 'Tambah Brand'}</DialogTitle>
            <DialogDescription>Logo memakai URL; unggah logo menyusul di BE-55.</DialogDescription>
          </DialogHeader>

          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {formError && (
                <Alert variant="destructive">
                  <AlertTriangle />
                  <AlertTitle>Brand belum bisa disimpan</AlertTitle>
                  <AlertDescription>{formError.message}</AlertDescription>
                </Alert>
              )}

              <div className="grid gap-1.5">
                <Label htmlFor="brand-name">Nama brand</Label>
                <Input id="brand-name" value={form?.values.name || ''} onChange={(event) => setField('name', event.target.value)} />
                {fieldErrors.name && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.name}</p>}
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="brand-logo">URL logo (opsional)</Label>
                <Input
                  id="brand-logo"
                  value={form?.values.logo || ''}
                  onChange={(event) => setField('logo', event.target.value)}
                  placeholder="https://..."
                />
                {fieldErrors.logo && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.logo}</p>}
                {form?.values.logo && (
                  <img src={form.values.logo} alt="Pratinjau logo" className="mt-1 h-12 w-24 rounded-lg border border-border bg-surface object-contain p-1" />
                )}
              </div>

              <label className="flex items-center gap-2 text-[0.85rem] font-semibold">
                <Switch checked={!!form?.values.is_active} onCheckedChange={(value) => setField('is_active', value)} />
                Brand aktif (tampil di filter katalog)
              </label>
            </div>

            <DialogFooter className="mx-0 mb-0 rounded-b-xl border-t border-border bg-subtle/50 p-4">
              <Button type="button" variant="outline" onClick={() => setForm(null)} disabled={saving}>Batal</Button>
              <Button type="submit" isLoading={saving}>
                {form?.mode === 'edit' ? 'Simpan Perubahan' : 'Buat Brand'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!toDelete} onOpenChange={(open) => (!open && !deleting ? setToDelete(null) : null)}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Hapus brand?</DialogTitle>
            <DialogDescription>Brand "{toDelete?.name}" akan dihapus permanen.</DialogDescription>
          </DialogHeader>
          {deleteError && (
            <Alert variant="destructive">
              <AlertTriangle />
              <AlertTitle>Brand tidak bisa dihapus</AlertTitle>
              <AlertDescription>{deleteError.message}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)} disabled={deleting}>Batal</Button>
            <Button variant="destructive" onClick={confirmDelete} isLoading={deleting}>Hapus Brand</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
