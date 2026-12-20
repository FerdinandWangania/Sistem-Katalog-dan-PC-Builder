import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarDays,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Tag,
  Trash2,
} from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { ImageDropzone } from '@/components/admin/ImageDropzone';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  createPromotion,
  deletePromotion,
  entityId,
  formatIDR,
  listBrands,
  listProducts,
  listPromotions,
  logoutAdmin,
  updatePromotion,
} from '@/lib/admin.js';
import { promoLink } from '../../lib/catalog.js';

const CLICK_TYPES = [
  { value: '', label: 'Tanpa aksi klik' },
  { value: 'brand', label: 'Brand' },
  { value: 'category', label: 'Kategori' },
  { value: 'product', label: 'Produk' },
  { value: 'package', label: 'Paket' },
  { value: 'promo', label: 'Halaman promo' },
  { value: 'url', label: 'URL eksternal' },
];

const STATUS_ITEMS = [
  { value: '', label: 'Semua status' },
  { value: '1', label: 'Aktif' },
  { value: '0', label: 'Nonaktif' },
];

const EMPTY_FORM = {
  title: '',
  banner_image: '',
  click_target_type: '',
  click_target_value: '',
  brands: [],
  product_ids: [],
  discount_percentage: '',
  start_date: '',
  end_date: '',
  is_active: true,
};

function dateOnly(value) {
  if (!value) return '';
  return String(value).slice(0, 10);
}

function statusOf(promo) {
  if (promo.is_active === false) return { label: 'Nonaktif', variant: 'secondary' };
  const now = Date.now();
  const start = promo.start_date ? new Date(promo.start_date).getTime() : null;
  const end = promo.end_date ? new Date(promo.end_date).getTime() : null;
  if (start && now < start) return { label: 'Terjadwal', variant: 'info' };
  if (end && now > end) return { label: 'Berakhir', variant: 'warning' };
  return { label: 'Aktif', variant: 'success' };
}

function idOf(item) {
  return entityId(item);
}

export default function AdminPromo() {
  const navigate = useNavigate();

  const [rows, setRows] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [form, setForm] = useState(null); // { mode: 'create'|'edit', id?, values }
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [conflicts, setConflicts] = useState([]);
  const [decisions, setDecisions] = useState({});

  const [detail, setDetail] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const [brands, setBrands] = useState([]);
  const [products, setProducts] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [brandSearch, setBrandSearch] = useState('');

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
      const res = await listPromotions(statusFilter === '' ? undefined : { is_active: statusFilter === '1' });
      setRows(res.data || []);
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err);
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, handleAuthError]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows || [];
    if (!q) return list;
    return list.filter((promo) =>
      [promo.title, ...(promo.brands || []), promo.click_target_value]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q)),
    );
  }, [rows, query]);

  const loadCatalog = async () => {
    if (products.length > 0 && brands.length > 0) return;
    setCatalogLoading(true);
    try {
      const [productRes, brandRes] = await Promise.all([
        listProducts({ per_page: 100 }),
        listBrands(),
      ]);
      setProducts(productRes.data || []);
      setBrands(brandRes.data || []);
    } catch (err) {
      if (!handleAuthError(err)) setFormError(err);
    } finally {
      setCatalogLoading(false);
    }
  };

  const openCreate = () => {
    setForm({ mode: 'create', values: { ...EMPTY_FORM, start_date: new Date().toISOString().slice(0, 10) } });
    setFieldErrors({});
    setFormError(null);
    setConflicts([]);
    setDecisions({});
    setProductSearch('');
    setBrandSearch('');
    loadCatalog();
  };

  const openEdit = (promo) => {
    setForm({
      mode: 'edit',
      id: idOf(promo),
      values: {
        title: promo.title || '',
        banner_image: promo.banner_image || '',
        click_target_type: promo.click_target_type || '',
        click_target_value: promo.click_target_value || '',
        brands: promo.brands || [],
        product_ids: (promo.product_ids || []).map(String),
        discount_percentage: promo.discount_percentage ?? '',
        start_date: dateOnly(promo.start_date),
        end_date: dateOnly(promo.end_date),
        is_active: promo.is_active !== false,
      },
    });
    setFieldErrors({});
    setFormError(null);
    setConflicts([]);
    setDecisions({});
    setProductSearch('');
    setBrandSearch('');
    loadCatalog();
  };

  const setField = (key, value) => {
    setForm((current) => (current ? { ...current, values: { ...current.values, [key]: value } } : current));
    setFieldErrors((current) => ({ ...current, [key]: null }));
  };

  const toggleBrand = (name) => {
    const current = form?.values.brands || [];
    setField('brands', current.includes(name) ? current.filter((b) => b !== name) : [...current, name]);
  };

  const toggleProduct = (id) => {
    const current = form?.values.product_ids || [];
    setField('product_ids', current.includes(id) ? current.filter((p) => p !== id) : [...current, id]);
  };

  const productById = useMemo(() => {
    const map = new Map();
    for (const product of products) map.set(String(idOf(product)), product);
    return map;
  }, [products]);

  const selectedProducts = useMemo(
    () => (form?.values.product_ids || []).map((id) => productById.get(String(id))).filter(Boolean),
    [form?.values.product_ids, productById],
  );

  const autoBrands = useMemo(() => {
    const set = new Set(form?.values.brands || []);
    for (const product of selectedProducts) if (product.brand) set.add(product.brand);
    return [...set];
  }, [form?.values.brands, selectedProducts]);

  const visibleProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const list = [...products].sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    if (!q) return list;
    return list.filter((product) =>
      [product.name, product.sku, product.brand, product.category]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q)),
    );
  }, [products, productSearch]);

  const visibleBrands = useMemo(() => {
    const q = brandSearch.trim().toLowerCase();
    if (!q) return brands;
    return brands.filter((brand) => String(brand.name || '').toLowerCase().includes(q));
  }, [brands, brandSearch]);

  const validate = () => {
    const values = form?.values || {};
    const errors = {};
    if (!String(values.title || '').trim()) errors.title = 'Judul promo wajib diisi.';
    if (!String(values.banner_image || '').trim()) errors.banner_image = 'Banner promo wajib diunggah.';
    const pct = Number(values.discount_percentage);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) errors.discount_percentage = 'Diskon harus 0–100%.';
    if (!values.start_date) errors.start_date = 'Tanggal mulai wajib diisi.';
    if (!values.end_date) errors.end_date = 'Tanggal berakhir wajib diisi.';
    if (values.start_date && values.end_date && values.end_date < values.start_date) {
      errors.end_date = 'Tanggal berakhir harus setelah tanggal mulai.';
    }
    if ((values.brands || []).length === 0 && (values.product_ids || []).length === 0) {
      errors.brands = 'Pilih minimal satu brand atau produk.';
    }
    if (values.click_target_type && !String(values.click_target_value || '').trim()) {
      errors.click_target_value = 'Isi target klik atau pilih "Tanpa aksi klik".';
    }
    if (values.click_target_type === 'url' && values.click_target_value && !/^https?:\/\//i.test(values.click_target_value)) {
      errors.click_target_value = 'URL harus diawali http:// atau https://';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const submit = async (event) => {
    event?.preventDefault?.();
    if (!form || saving) return;
    if (!validate()) return;

    if (conflicts.length > 0) {
      const undecided = conflicts.filter((conflict) => !decisions[conflict.product_id]);
      if (undecided.length > 0) {
        setFormError(new Error(`Tentukan Timpa atau Lewati untuk ${undecided.length} produk berdiskon manual.`));
        return;
      }
    }

    setSaving(true);
    setFormError(null);
    try {
      const values = form.values;
      const payload = {
        title: values.title.trim(),
        banner_image: values.banner_image,
        click_target_type: values.click_target_type || null,
        click_target_value: values.click_target_type ? values.click_target_value.trim() : null,
        brands: values.brands,
        product_ids: values.product_ids,
        discount_percentage: Number(values.discount_percentage),
        start_date: values.start_date,
        end_date: values.end_date,
        is_active: values.is_active,
      };

      if (conflicts.length > 0) {
        payload.manual_discount_action = 'override';
        payload.manual_discount_product_ids = conflicts
          .filter((conflict) => decisions[conflict.product_id] === 'override')
          .map((conflict) => conflict.product_id);
      }

      const res = form.mode === 'create'
        ? await createPromotion(payload)
        : await updatePromotion(form.id, payload);

      setForm(null);
      setNotice(res.message || 'Promo berhasil disimpan.');
      await load();
    } catch (err) {
      if (handleAuthError(err)) return;

      const found = err.payload?.data?.manual_discount_conflicts;
      if (Array.isArray(found) && found.length > 0) {
        setConflicts(found);
        setDecisions((current) => {
          const next = {};
          for (const conflict of found) next[conflict.product_id] = current[conflict.product_id] || null;
          return next;
        });
        setFormError(new Error('Sebagian produk masih punya diskon manual. Pilih Timpa atau Lewati.'));
      } else {
        if (err.fields) setFieldErrors(err.fields);
        setFormError(err);
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (promo) => {
    const id = idOf(promo);
    const next = promo.is_active === false;
    setRows((current) => (current || []).map((row) => (idOf(row) === id ? { ...row, is_active: next } : row)));
    setNotice(null);
    try {
      await updatePromotion(id, { is_active: next });
    } catch (err) {
      if (handleAuthError(err)) return;
      setRows((current) => (current || []).map((row) => (idOf(row) === id ? { ...row, is_active: !next } : row)));
      setError(err);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deletePromotion(idOf(toDelete));
      setToDelete(null);
      setNotice(`Promo "${toDelete.title}" dihapus.`);
      await load();
    } catch (err) {
      if (handleAuthError(err)) return;
      setDeleteError(err);
    } finally {
      setDeleting(false);
    }
  };

  const applyAllConflicts = (action) => {
    const next = {};
    for (const conflict of conflicts) next[conflict.product_id] = action;
    setDecisions(next);
    setFormError(null);
  };

  return (
    <AdminShell
      title="Promo"
      description="Banner promo dengan diskon brand atau produk. Produk berdiskon manual perlu keputusan Timpa/Lewati."
      actions={
        <>
          <Button variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className="size-4" /> Muat ulang
          </Button>
          <Button onClick={openCreate}>
            <Plus className="size-4" /> Tambah Promo
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        {notice && (
          <Alert variant="success">
            <Tag />
            <AlertTitle>Berhasil</AlertTitle>
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}

        <div className="rounded-2xl border border-border bg-surface p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cari judul, brand, atau target klik..."
                className="ps-9"
                aria-label="Cari promo"
              />
            </div>
            <div className="w-[190px] max-sm:w-full">
              <Select items={STATUS_ITEMS} value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUS_ITEMS.map((item) => (
                    <SelectItem key={item.value || 'all'} value={item.value}>{item.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>Gagal memuat promo</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}

        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[260px]">Promo</TableHead>
                  <TableHead>Brand / Produk</TableHead>
                  <TableHead className="text-end">Diskon</TableHead>
                  <TableHead>Periode</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[120px] text-end">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={`skeleton-${i}`}>
                    <TableCell colSpan={6}><Skeleton className="h-8 w-full" /></TableCell>
                  </TableRow>
                ))}

                {!loading && filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <div className="flex flex-col items-center gap-2 py-10 text-center">
                        <Tag className="size-8 text-muted" />
                        <p className="m-0 font-semibold text-ink">Belum ada promo</p>
                        <p className="m-0 text-[0.85rem] text-secondary">Buat promo pertama atau ubah filter.</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}

                {!loading && filtered.map((promo) => {
                  const status = statusOf(promo);
                  const brandList = promo.brands || [];
                  return (
                    <TableRow key={idOf(promo)}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          {promo.banner_image ? (
                            <img src={promo.banner_image} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                          ) : (
                            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-subtle text-muted">
                              <Tag className="size-4" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <span className="block truncate font-semibold text-ink">{promo.title}</span>
                            <span className="block truncate text-[0.72rem] text-muted">
                              {promo.click_target_type ? `Klik: ${promo.click_target_type}` : 'Tanpa aksi klik'}
                            </span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {brandList.slice(0, 2).map((brand) => (
                            <Badge key={brand} variant="secondary">{brand}</Badge>
                          ))}
                          {brandList.length > 2 && <Badge variant="outline">+{brandList.length - 2}</Badge>}
                          {(promo.product_ids || []).length > 0 && (
                            <Badge variant="info">{promo.product_ids.length} produk</Badge>
                          )}
                          {brandList.length === 0 && (promo.product_ids || []).length === 0 && (
                            <span className="text-[0.78rem] text-muted">—</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-end font-semibold tabular-nums">
                        s.d. {Number(promo.discount_percentage || 0)}%
                      </TableCell>
                      <TableCell className="text-[0.78rem] text-secondary">
                        {dateOnly(promo.start_date) || '—'} → {dateOnly(promo.end_date) || '—'}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={promo.is_active !== false}
                            onCheckedChange={() => toggleActive(promo)}
                            aria-label={`${promo.is_active === false ? 'Aktifkan' : 'Nonaktifkan'} ${promo.title}`}
                          />
                          <Badge variant={status.variant}>{status.label}</Badge>
                        </div>
                      </TableCell>
                      <TableCell className="text-end">
                        <div className="inline-flex gap-1">
                          <Button variant="ghost" size="icon-sm" onClick={() => setDetail(promo)} aria-label={`Detail ${promo.title}`}>
                            <Eye className="size-4" />
                          </Button>
                          <Button variant="ghost" size="icon-sm" onClick={() => openEdit(promo)} aria-label={`Ubah ${promo.title}`}>
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-destructive"
                            onClick={() => { setToDelete(promo); setDeleteError(null); }}
                            aria-label={`Hapus ${promo.title}`}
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

      {/* Detail promo */}
      <Dialog open={!!detail} onOpenChange={(open) => (!open ? setDetail(null) : null)}>
        <DialogContent size="lg" className="flex max-h-[92vh] flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b border-border px-4 py-3">
            <DialogTitle>Detail Promo</DialogTitle>
            <DialogDescription>{detail?.title}</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {detail?.banner_image && (
              <img src={detail.banner_image} alt="" className="aspect-square w-full max-w-[300px] rounded-xl object-cover" />
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={statusOf(detail || {}).variant}>{statusOf(detail || {}).label}</Badge>
              <span className="text-[0.85rem] font-semibold text-ink">Diskon s.d. {Number(detail?.discount_percentage || 0)}%</span>
            </div>
            <dl className="m-0 grid grid-cols-[130px_1fr] gap-x-3 gap-y-2 text-[0.85rem]">
              <dt className="m-0 font-semibold text-secondary">Periode</dt>
              <dd className="m-0 text-ink">{dateOnly(detail?.start_date) || '—'} → {dateOnly(detail?.end_date) || '—'}</dd>
              <dt className="m-0 font-semibold text-secondary">Brand</dt>
              <dd className="m-0 flex flex-wrap gap-1">
                {(detail?.brands || []).length === 0 ? '—' : detail.brands.map((brand) => <Badge key={brand} variant="secondary">{brand}</Badge>)}
              </dd>
              <dt className="m-0 font-semibold text-secondary">Produk terpilih</dt>
              <dd className="m-0 text-ink">{(detail?.product_ids || []).length} produk</dd>
              <dt className="m-0 font-semibold text-secondary">Aksi klik</dt>
              <dd className="m-0 break-all text-ink">
                {detail?.click_target_type ? `${detail.click_target_type}: ${detail.click_target_value || '—'}` : 'Tidak ada'}
              </dd>
              <dt className="m-0 font-semibold text-secondary">Tautan</dt>
              <dd className="m-0 break-all text-ink">{promoLink(detail)}</dd>
            </dl>
          </div>
          <DialogFooter className="mx-0 mb-0 rounded-b-xl border-t border-border bg-subtle/50 p-4">
            <Button variant="outline" onClick={() => setDetail(null)}>Tutup</Button>
            <Button onClick={() => { const promo = detail; setDetail(null); openEdit(promo); }}>
              <Pencil className="size-4" /> Ubah
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Form promo */}
      <Dialog open={!!form} onOpenChange={(open) => (!open && !saving ? setForm(null) : null)}>
        <DialogContent size="3xl" className="flex h-[min(94vh,900px)] flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b border-border px-4 py-3">
            <DialogTitle>{form?.mode === 'edit' ? 'Ubah Promo' : 'Tambah Promo'}</DialogTitle>
            <DialogDescription>
              Satu persentase diskon untuk semua produk/brand terpilih. Banner tampil di Home.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4">
              {formError && (
                <Alert variant="destructive">
                  <AlertTriangle />
                  <AlertTitle>Promo belum bisa disimpan</AlertTitle>
                  <AlertDescription>{formError.message}</AlertDescription>
                </Alert>
              )}

              <div className="grid gap-1.5">
                <Label>Banner promo</Label>
                <p className="m-0 text-[0.78rem] leading-relaxed text-secondary">
                  Ukuran disarankan <strong className="font-semibold text-ink">1000 × 1000 px</strong> (rasio 1:1, persegi) agar tampil pas di beranda dan daftar promo. Format JPG, PNG, atau WEBP, maksimal 5 MB.
                </p>
                <ImageDropzone
                  value={form?.values.banner_image ? [form.values.banner_image] : []}
                  onChange={(urls) => setField('banner_image', urls[0] || '')}
                  max={1}
                  maxSizeMb={5}
                  disabled={saving}
                  onUnauthorized={() => {
                    logoutAdmin();
                    navigate('/login-admin', { replace: true });
                  }}
                />
                <Input
                  value={form?.values.banner_image || ''}
                  onChange={(event) => setField('banner_image', event.target.value)}
                  placeholder="atau tempel URL banner..."
                  aria-label="URL banner"
                />
                {fieldErrors.banner_image && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.banner_image}</p>}
                {form?.values.banner_image && (
                  <img src={form.values.banner_image} alt="Pratinjau banner" className="mt-1 aspect-square w-full max-w-[240px] rounded-xl border border-border object-cover" />
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5 sm:col-span-2">
                  <Label htmlFor="promo-title">Judul promo</Label>
                  <Input id="promo-title" value={form?.values.title || ''} onChange={(event) => setField('title', event.target.value)} placeholder="cth. Gaming Week" />
                  {fieldErrors.title && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.title}</p>}
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="promo-pct">Diskon (%)</Label>
                  <Input id="promo-pct" type="number" min="0" max="100" step="0.01" value={form?.values.discount_percentage ?? ''} onChange={(event) => setField('discount_percentage', event.target.value)} />
                  {fieldErrors.discount_percentage && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.discount_percentage}</p>}
                </div>
                <div className="grid gap-1.5">
                  <Label>Status</Label>
                  <label className="flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-[0.85rem]">
                    <Switch checked={!!form?.values.is_active} onCheckedChange={(value) => setField('is_active', value)} />
                    {form?.values.is_active ? 'Aktif' : 'Nonaktif'}
                  </label>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="promo-start">Mulai</Label>
                  <Input id="promo-start" type="date" value={form?.values.start_date || ''} onChange={(event) => setField('start_date', event.target.value)} />
                  {fieldErrors.start_date && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.start_date}</p>}
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="promo-end">Berakhir</Label>
                  <Input id="promo-end" type="date" value={form?.values.end_date || ''} onChange={(event) => setField('end_date', event.target.value)} />
                  {fieldErrors.end_date && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.end_date}</p>}
                </div>
              </div>

              <Separator />

              <div className="grid gap-3">
                <div>
                  <p className="m-0 text-[0.9rem] font-bold text-ink">Target klik banner</p>
                  <p className="m-0 text-[0.78rem] text-muted">Kosongkan bila banner tidak perlu mengarah ke mana pun.</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-[200px_1fr]">
                  <Select
                    items={CLICK_TYPES}
                    value={form?.values.click_target_type || 'none'}
                    onValueChange={(value) => setField('click_target_type', value === 'none' ? '' : value)}
                  >
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {CLICK_TYPES.map((item) => (
                        <SelectItem key={item.value || 'none'} value={item.value || 'none'}>{item.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    value={form?.values.click_target_value || ''}
                    onChange={(event) => setField('click_target_value', event.target.value)}
                    placeholder={form?.values.click_target_type === 'url' ? 'https://...' : 'ID / slug target'}
                    disabled={!form?.values.click_target_type}
                  />
                </div>
                {fieldErrors.click_target_value && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.click_target_value}</p>}
              </div>

              <Separator />

              <div className="grid gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="m-0 text-[0.9rem] font-bold text-ink">Brand yang ikut promo</p>
                    <p className="m-0 text-[0.78rem] text-muted">Semua produk dari brand terpilih otomatis kena diskon.</p>
                  </div>
                  <Input
                    value={brandSearch}
                    onChange={(event) => setBrandSearch(event.target.value)}
                    placeholder="Cari brand..."
                    className="w-[200px]"
                    aria-label="Cari brand"
                  />
                </div>
                {fieldErrors.brands && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.brands}</p>}
                {catalogLoading && <Skeleton className="h-16 w-full" />}
                <div className="grid max-h-44 grid-cols-2 gap-1 overflow-y-auto rounded-xl border border-border p-2 sm:grid-cols-3">
                  {visibleBrands.map((brand) => {
                    const name = brand.name;
                    const checked = (form?.values.brands || []).includes(name);
                    return (
                      <label key={idOf(brand) || name} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-[0.82rem] hover:bg-subtle">
                        <input type="checkbox" checked={checked} onChange={() => toggleBrand(name)} className="size-4 accent-primary" />
                        <span className="truncate">{name}</span>
                      </label>
                    );
                  })}
                  {!catalogLoading && visibleBrands.length === 0 && (
                    <p className="col-span-full m-0 py-3 text-center text-[0.8rem] text-muted">Brand tidak ditemukan.</p>
                  )}
                </div>
              </div>

              <div className="grid gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="m-0 text-[0.9rem] font-bold text-ink">Produk spesifik (opsional)</p>
                    <p className="m-0 text-[0.78rem] text-muted">Bila dipilih, promo hanya berlaku untuk produk ini (bukan seluruh brand).</p>
                  </div>
                  <Input
                    value={productSearch}
                    onChange={(event) => setProductSearch(event.target.value)}
                    placeholder="Cari nama, SKU, brand..."
                    className="w-[220px]"
                    aria-label="Cari produk promo"
                  />
                </div>

                {autoBrands.length > 0 && (
                  <p className="m-0 text-[0.78rem] text-secondary">
                    Grup brand terpilih: <strong className="text-ink">{autoBrands.join(', ')}</strong>
                  </p>
                )}

                {(form?.values.product_ids || []).length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {selectedProducts.map((product) => (
                      <button
                        key={idOf(product)}
                        type="button"
                        onClick={() => toggleProduct(String(idOf(product)))}
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-subtle px-2 py-0.5 text-[0.75rem] font-semibold text-ink"
                        title="Hapus dari pilihan"
                      >
                        {product.name}
                        <span aria-hidden>×</span>
                      </button>
                    ))}
                  </div>
                )}

                {catalogLoading && <Skeleton className="h-40 w-full" />}
                <div className="max-h-64 overflow-y-auto rounded-xl border border-border">
                  {!catalogLoading && visibleProducts.length === 0 && (
                    <p className="m-0 py-6 text-center text-[0.8rem] text-muted">Produk tidak ditemukan.</p>
                  )}
                  {visibleProducts.map((product) => {
                    const id = String(idOf(product));
                    const checked = (form?.values.product_ids || []).includes(id);
                    const hasManual = Number(product.discount_price) > 0;
                    return (
                      <label
                        key={id}
                        className={`flex cursor-pointer items-center gap-3 border-b border-border px-3 py-2 last:border-0 ${checked ? 'bg-primary/5' : 'hover:bg-subtle'}`}
                      >
                        <input type="checkbox" checked={checked} onChange={() => toggleProduct(id)} className="size-4 accent-primary" />
                        {product.image ? (
                          <img src={product.image} alt="" className="size-9 shrink-0 rounded-md object-cover" />
                        ) : (
                          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-subtle text-[0.55rem] font-bold text-muted">
                            {product.category}
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[0.83rem] font-semibold text-ink">{product.name}</span>
                          <span className="block truncate text-[0.7rem] text-muted">
                            {product.sku || 'tanpa SKU'} · {product.brand || '—'}
                          </span>
                        </span>
                        <span className="shrink-0 text-end">
                          <span className="block text-[0.78rem] font-semibold tabular-nums">{formatIDR(product.price)}</span>
                          {hasManual && <Badge variant="warning" className="mt-0.5">Diskon manual</Badge>}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {conflicts.length > 0 && (
                <Alert variant="warning">
                  <AlertTriangle />
                  <AlertTitle>Produk dengan diskon manual ({conflicts.length})</AlertTitle>
                  <AlertDescription>
                    <p className="m-0">
                      Pilih <strong>Timpa</strong> agar diskon promo menggantikan diskon manual, atau <strong>Lewati</strong> agar produk tersebut tidak ikut promo.
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button type="button" size="sm" variant="secondary" onClick={() => applyAllConflicts('override')}>Timpa semua</Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => applyAllConflicts('skip')}>Lewati semua</Button>
                    </div>
                    <div className="mt-3 grid gap-2">
                      {conflicts.map((conflict) => (
                        <div key={conflict.product_id} className={`rounded-lg border border-border bg-surface px-3 py-2 ${decisions[conflict.product_id] === 'skip' ? 'opacity-50' : ''}`}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="m-0 truncate text-[0.83rem] font-semibold text-ink">{conflict.name}</p>
                              <p className="m-0 text-[0.72rem] text-muted">
                                {conflict.sku} · manual {formatIDR(conflict.manual_discount_price)} → promo {formatIDR(conflict.promo_price)}
                              </p>
                            </div>
                            <div className="flex gap-1">
                              <Button
                                type="button"
                                size="sm"
                                variant={decisions[conflict.product_id] === 'override' ? 'default' : 'outline'}
                                onClick={() => setDecisions((current) => ({ ...current, [conflict.product_id]: 'override' }))}
                              >
                                Timpa
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant={decisions[conflict.product_id] === 'skip' ? 'destructive' : 'outline'}
                                onClick={() => setDecisions((current) => ({ ...current, [conflict.product_id]: 'skip' }))}
                              >
                                Lewati
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </AlertDescription>
                </Alert>
              )}
            </div>

            <DialogFooter className="mx-0 mb-0 rounded-b-xl border-t border-border bg-subtle/50 p-4">
              <Button type="button" variant="outline" onClick={() => setForm(null)} disabled={saving}>Batal</Button>
              <Button type="submit" isLoading={saving}>
                {form?.mode === 'edit' ? 'Simpan Perubahan' : 'Buat Promo'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Hapus promo */}
      <Dialog open={!!toDelete} onOpenChange={(open) => (!open && !deleting ? setToDelete(null) : null)}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Hapus promo?</DialogTitle>
            <DialogDescription>
              "{toDelete?.title}" akan dihapus. Harga produk kembali ke harga normal (atau diskon manual).
            </DialogDescription>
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
            <Button variant="destructive" onClick={confirmDelete} isLoading={deleting}>Hapus Promo</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
