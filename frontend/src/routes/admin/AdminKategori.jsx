import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Check, Layers, Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  createCategory,
  deleteCategory,
  entityId,
  listAdminCategories,
  logoutAdmin,
  updateCategory,
} from '@/lib/admin.js';

// Slug baku backend (Category::SLUGS). Label hanya untuk tampilan.
const SLUGS = [
  'cpu', 'motherboard', 'ram', 'ssd', 'ssd_external', 'gpu', 'case', 'psu',
  'cooler', 'harddisk', 'case_fan', 'thermal_paste', 'operating_system',
  'sound_card', 'network_card', 'capture_card', 'mouse', 'mousepad',
  'keyboard', 'monitor', 'audio', 'bracket_screen', 'cable',
  'camera_streaming', 'cctv_security', 'converter_adapter', 'drawing_tablet',
  'enclosure', 'flashdisk', 'furniture', 'gaming_device', 'home_living',
  'laptop_accessory', 'memory_card', 'networking_tools', 'paper', 'printer',
  'printer_supply', 'projector', 'scanner', 'smartphone_accessory', 'software',
  'speaker', 'ups', 'usb_hub_card_reader',
].map((slug) => ({
  value: slug,
  label: slug.split('_').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' '),
}));

const TYPE_ITEMS = [
  { value: 'component', label: 'Komponen' },
  { value: 'package', label: 'Paket' },
  { value: 'accessory', label: 'Aksesori' },
];

const TYPE_BADGE = {
  component: { label: 'Komponen', variant: 'info' },
  package: { label: 'Paket', variant: 'default' },
  accessory: { label: 'Aksesori', variant: 'secondary' },
};

const EMPTY_FORM = { name: '', slug: 'cpu', type: 'component', icon: '', is_active: true };

export default function AdminKategori() {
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
      const res = await listAdminCategories();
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
    return list.filter((category) =>
      [category.name, category.slug, category.type]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q)),
    );
  }, [rows, query]);

  const openCreate = () => {
    setForm({ mode: 'create', values: { ...EMPTY_FORM } });
    setFieldErrors({});
    setFormError(null);
  };

  const openEdit = (category) => {
    setForm({
      mode: 'edit',
      id: entityId(category),
      values: {
        name: category.name || '',
        slug: category.slug || 'cpu',
        type: category.type || 'component',
        icon: category.icon || '',
        is_active: category.is_active !== false,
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
    if (!String(form.values.name || '').trim()) errors.name = 'Nama kategori wajib diisi.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        name: form.values.name.trim(),
        slug: form.values.slug,
        type: form.values.type,
        icon: form.values.icon.trim() || null,
        is_active: form.values.is_active,
      };
      const res = form.mode === 'create'
        ? await createCategory(payload)
        : await updateCategory(form.id, payload);
      setForm(null);
      setNotice(res.message || 'Kategori berhasil disimpan.');
      await load();
    } catch (err) {
      if (handleAuthError(err)) return;
      if (err.fields) setFieldErrors(err.fields);
      setFormError(err);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (category) => {
    const id = entityId(category);
    const next = category.is_active === false;
    setRows((current) => (current || []).map((row) => (entityId(row) === id ? { ...row, is_active: next } : row)));
    try {
      await updateCategory(id, { is_active: next });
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
      await deleteCategory(entityId(toDelete));
      setToDelete(null);
      setNotice(`Kategori "${toDelete.name}" dihapus.`);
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
      title="Kategori"
      description="Kategori katalog memakai slug baku. Kategori yang masih dipakai produk tidak bisa diubah slug-nya atau dihapus."
      actions={
        <>
          <Button variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className="size-4" /> Muat ulang
          </Button>
          <Button onClick={openCreate}>
            <Plus className="size-4" /> Tambah Kategori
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
              placeholder="Cari nama, slug, atau tipe..."
              className="ps-9"
              aria-label="Cari kategori"
            />
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>Gagal memuat kategori</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}

        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[200px]">Nama</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>Tipe</TableHead>
                  <TableHead className="text-end">Produk</TableHead>
                  <TableHead>Aktif</TableHead>
                  <TableHead className="w-[100px] text-end">Aksi</TableHead>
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
                      <div className="flex flex-col items-center gap-2 py-10 text-center">
                        <Layers className="size-8 text-muted" />
                        <p className="m-0 font-semibold text-ink">Tidak ada kategori</p>
                        <p className="m-0 text-[0.85rem] text-secondary">Ubah kata kunci atau tambah kategori baru.</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}

                {!loading && filtered.map((category) => {
                  const typeBadge = TYPE_BADGE[category.type] || { label: category.type, variant: 'secondary' };
                  return (
                    <TableRow key={entityId(category)}>
                      <TableCell className="font-semibold text-ink">{category.name}</TableCell>
                      <TableCell><code className="text-[0.78rem] text-secondary">{category.slug}</code></TableCell>
                      <TableCell><Badge variant={typeBadge.variant}>{typeBadge.label}</Badge></TableCell>
                      <TableCell className="text-end tabular-nums">{category.product_count ?? 0}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={category.is_active !== false}
                            onCheckedChange={() => toggleActive(category)}
                            aria-label={`${category.is_active === false ? 'Aktifkan' : 'Nonaktifkan'} ${category.name}`}
                          />
                          <span className="text-[0.75rem] text-secondary">
                            {category.is_active === false ? 'Nonaktif' : 'Aktif'}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-end">
                        <div className="inline-flex gap-1">
                          <Button variant="ghost" size="icon-sm" onClick={() => openEdit(category)} aria-label={`Ubah ${category.name}`}>
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-destructive"
                            onClick={() => { setToDelete(category); setDeleteError(null); }}
                            aria-label={`Hapus ${category.name}`}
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
            <DialogTitle>{form?.mode === 'edit' ? 'Ubah Kategori' : 'Tambah Kategori'}</DialogTitle>
            <DialogDescription>Slug harus salah satu slug baku backend.</DialogDescription>
          </DialogHeader>

          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {formError && (
                <Alert variant="destructive">
                  <AlertTriangle />
                  <AlertTitle>Kategori belum bisa disimpan</AlertTitle>
                  <AlertDescription>{formError.message}</AlertDescription>
                </Alert>
              )}

              <div className="grid gap-1.5">
                <Label htmlFor="kategori-name">Nama</Label>
                <Input id="kategori-name" value={form?.values.name || ''} onChange={(event) => setField('name', event.target.value)} />
                {fieldErrors.name && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.name}</p>}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label>Slug</Label>
                  <Select
                    items={SLUGS}
                    value={form?.values.slug || 'cpu'}
                    onValueChange={(value) => setField('slug', value)}
                  >
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {SLUGS.map((item) => (
                        <SelectItem key={item.value} value={item.value}>{item.label} ({item.value})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldErrors.slug && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.slug}</p>}
                </div>
                <div className="grid gap-1.5">
                  <Label>Tipe</Label>
                  <Select items={TYPE_ITEMS} value={form?.values.type} onValueChange={(value) => setField('type', value)}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {TYPE_ITEMS.map((item) => (
                        <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldErrors.type && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.type}</p>}
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="kategori-icon">Ikon (opsional)</Label>
                <Input
                  id="kategori-icon"
                  value={form?.values.icon || ''}
                  onChange={(event) => setField('icon', event.target.value)}
                  placeholder="cth. cpu"
                />
                {fieldErrors.icon && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.icon}</p>}
              </div>

              <label className="flex items-center gap-2 text-[0.85rem] font-semibold">
                <Switch checked={!!form?.values.is_active} onCheckedChange={(value) => setField('is_active', value)} />
                Kategori aktif (tampil di katalog)
              </label>
            </div>

            <DialogFooter className="mx-0 mb-0 rounded-b-xl border-t border-border bg-subtle/50 p-4">
              <Button type="button" variant="outline" onClick={() => setForm(null)} disabled={saving}>Batal</Button>
              <Button type="submit" isLoading={saving}>
                {form?.mode === 'edit' ? 'Simpan Perubahan' : 'Buat Kategori'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!toDelete} onOpenChange={(open) => (!open && !deleting ? setToDelete(null) : null)}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Hapus kategori?</DialogTitle>
            <DialogDescription>Kategori "{toDelete?.name}" akan dihapus permanen.</DialogDescription>
          </DialogHeader>
          {deleteError && (
            <Alert variant="destructive">
              <AlertTriangle />
              <AlertTitle>Kategori tidak bisa dihapus</AlertTitle>
              <AlertDescription>{deleteError.message}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)} disabled={deleting}>Batal</Button>
            <Button variant="destructive" onClick={confirmDelete} isLoading={deleting}>Hapus Kategori</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
