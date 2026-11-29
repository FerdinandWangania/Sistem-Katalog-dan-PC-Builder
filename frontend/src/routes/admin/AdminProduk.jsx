import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Copy,
  MoreHorizontal,
  PackageSearch,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { ImageDropzone } from '@/components/admin/ImageDropzone';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  canEdit,
  createProduct,
  deleteProduct,
  formatIDR,
  listBrands,
  listCategories,
  listProducts,
  logoutAdmin,
  updateProduct,
} from '@/lib/admin.js';
import { normalizeSpecs, templateFor } from '@/lib/productSpecs.js';

const PER_PAGE = 15;

const EMPTY_FORM = {
  category: 'cpu',
  brand: '',
  name: '',
  sku: '',
  price: '',
  discount_price: '',
  stock: '0',
  hpp: '',
  images: [],
  badge: '',
};

function productId(product) {
  return product?._id || product?.id;
}

const ACRONYMS = {
  cpu: 'CPU',
  gpu: 'GPU',
  ssd: 'SSD',
  hdd: 'HDD',
  psu: 'PSU',
  ram: 'RAM',
  os: 'OS',
  usb: 'USB',
  rgb: 'RGB',
};

function humanizeCategory(value) {
  return String(value || '')
    .split('_')
    .map((part) => ACRONYMS[part] || part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function specsToCustom(specs, template) {
  const templateKeys = new Set(template.map((field) => field.key));
  return Object.entries(specs || {})
    .filter(([key]) => !templateKeys.has(key))
    .map(([key, value]) => ({ key, value: value === null || value === undefined ? '' : String(value) }));
}

export default function AdminProduk() {
  const editable = canEdit();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const handleAuthError = (err) => {
    if (err?.status !== 401) return false;
    logoutAdmin();
    navigate('/login-admin', { replace: true });
    return true;
  };

  const [rows, setRows] = useState(null);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [q, setQ] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);

  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);

  const [form, setForm] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const [toDelete, setToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(q.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [q]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await listProducts({
        q: query || undefined,
        category: category || undefined,
        page,
        per_page: PER_PAGE,
      });
      setRows(res.data || []);
      setMeta(res.meta || null);
    } catch (err) {
      if (handleAuthError(err)) return;
      setLoadError(err);
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [query, category, page]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let active = true;
    Promise.all([listCategories(), listBrands()])
      .then(([catRes, brandRes]) => {
        if (!active) return;
        setCategories(catRes.data || []);
        setBrands(brandRes.data || []);
      })
      .catch(() => {
        // Filter tetap bisa dipakai tanpa daftar master.
      });
    return () => {
      active = false;
    };
  }, []);

  const categoryItems = useMemo(
    () => [{ value: '', label: 'Semua kategori' }, ...categories.map((c) => ({ value: c.slug, label: c.name }))],
    [categories],
  );

  const formCategoryItems = useMemo(
    () => categories.map((c) => ({ value: c.slug, label: c.name })),
    [categories],
  );

  const openCreate = () => {
    setFieldErrors({});
    setFormError(null);
    setForm({
      mode: 'create',
      id: null,
      values: { ...EMPTY_FORM, category: categories[0]?.slug || 'cpu' },
      specs: {},
      custom: [],
    });
  };

  const openEdit = (product) => {
    setFieldErrors({});
    setFormError(null);
    const template = templateFor(product.category);
    setForm({
      mode: 'edit',
      id: productId(product),
      values: {
        category: product.category,
        brand: product.brand || '',
        name: product.name || '',
        sku: product.sku || '',
        price: String(product.price ?? ''),
        discount_price: product.discount_price ? String(product.discount_price) : '',
        stock: String(product.stock ?? 0),
        hpp: product.hpp === null || product.hpp === undefined ? '' : String(product.hpp),
        images: Array.isArray(product.images) && product.images.length > 0
          ? product.images
          : product.image
            ? [product.image]
            : [],
        badge: product.badge || '',
      },
      specs: { ...(product.specs || {}) },
      custom: specsToCustom(product.specs, template),
    });
  };

  const openDuplicate = (product) => {
    openEdit(product);
    setForm((current) =>
      current
        ? {
            ...current,
            mode: 'create',
            id: null,
            values: {
              ...current.values,
              name: `${current.values.name} (Copy)`.slice(0, 255),
              sku: '',
            },
          }
        : current,
    );
  };

  const setValue = (key, value) => {
    setForm((current) => (current ? { ...current, values: { ...current.values, [key]: value } } : current));
  };

  const setSpec = (key, value) => {
    setForm((current) => (current ? { ...current, specs: { ...current.specs, [key]: value } } : current));
  };

  const setCustom = (index, patch) => {
    setForm((current) => {
      if (!current) return current;
      const custom = current.custom.map((row, i) => (i === index ? { ...row, ...patch } : row));
      return { ...current, custom };
    });
  };

  const addCustom = () => {
    setForm((current) => (current ? { ...current, custom: [...current.custom, { key: '', value: '' }] } : current));
  };

  const removeCustom = (index) => {
    setForm((current) =>
      current ? { ...current, custom: current.custom.filter((_, i) => i !== index) } : current,
    );
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!form || saving) return;

    const errors = {};
    if (!form.values.name.trim()) errors.name = ['Nama produk wajib diisi.'];
    if (!form.values.brand.trim()) errors.brand = ['Merek wajib diisi dan harus terdaftar.'];
    if (!form.values.category) errors.category = ['Kategori wajib dipilih.'];
    if (form.values.price === '' || Number(form.values.price) < 0) errors.price = ['Harga wajib diisi.'];

    const template = templateFor(form.values.category);
    for (const field of template.filter((item) => item.required)) {
      const value = form.specs[field.key];
      if (value === undefined || value === null || String(value).trim() === '') {
        errors[`specs.${field.key}`] = [`${field.label} wajib diisi.`];
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError('Periksa kembali field yang ditandai.');
      return;
    }

    const customSpecs = {};
    for (const row of form.custom) {
      const key = row.key.trim();
      if (!key) continue;
      customSpecs[key] = row.value;
    }

    const mergedSpecs = normalizeSpecs({ ...form.specs, ...customSpecs }, template);

    const payload = {
      category: form.values.category,
      brand: form.values.brand.trim(),
      name: form.values.name.trim(),
      sku: form.values.sku.trim() || null,
      price: Number(form.values.price),
      discount_price: form.values.discount_price === '' ? null : Number(form.values.discount_price),
      stock: Number(form.values.stock || 0),
      images: form.values.images,
      badge: form.values.badge.trim() || null,
      specs: mergedSpecs,
    };

    if (editable && form.values.hpp !== '') payload.hpp = Number(form.values.hpp);

    setSaving(true);
    setFieldErrors({});
    setFormError(null);

    try {
      if (form.mode === 'edit') {
        await updateProduct(form.id, payload);
        setNotice(`Produk “${payload.name}” diperbarui.`);
      } else {
        await createProduct(payload);
        setNotice(`Produk “${payload.name}” ditambahkan.`);
      }
      setForm(null);
      await load();
    } catch (err) {
      if (handleAuthError(err)) return;
      if (err.fields) setFieldErrors(err.fields);
      setFormError(err.payload?.message || err.message || 'Gagal menyimpan produk.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteProduct(productId(toDelete));
      setNotice(`Produk “${toDelete.name}” dihapus.`);
      setToDelete(null);
      await load();
    } catch (err) {
      if (handleAuthError(err)) return;
      setDeleteError(err.message || 'Gagal menghapus produk.');
    } finally {
      setDeleting(false);
    }
  };

  const total = meta?.total ?? rows?.length ?? 0;
  const lastPage = meta?.last_page ?? 1;
  const start = total === 0 ? 0 : (page - 1) * PER_PAGE + 1;
  const end = Math.min(page * PER_PAGE, total);

  const template = form ? templateFor(form.values.category) : [];

  return (
    <AdminShell
      title="Produk"
      description="Kelola katalog komponen: tambah, ubah, duplikat, dan hapus."
      actions={
        <>
          <Button variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className="size-4" /> Muat ulang
          </Button>
          {editable && (
            <Button onClick={openCreate}>
              <Plus className="size-4" /> Tambah Produk
            </Button>
          )}
        </>
      }
    >
      <div className="grid gap-4">
        {notice && (
          <Alert className="border-border bg-surface">
            <AlertTitle className="text-[0.9rem]">{notice}</AlertTitle>
            <AlertDescription>
              <button className="underline" onClick={() => setNotice(null)}>
                Tutup
              </button>
            </AlertDescription>
          </Alert>
        )}

        <div className="rounded-2xl border border-border bg-surface p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input
                value={q}
                onChange={(event) => setQ(event.target.value)}
                placeholder="Cari nama produk..."
                className="ps-9"
                aria-label="Cari produk"
              />
            </div>

            <div className="w-[230px] max-sm:w-full">
              <Select
                items={categoryItems}
                value={category}
                onValueChange={(value) => {
                  setCategory(value);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categoryItems.map((item) => (
                    <SelectItem key={item.value || 'all'} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {loadError && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>Gagal memuat produk</AlertTitle>
            <AlertDescription>{loadError.message}</AlertDescription>
          </Alert>
        )}

        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[260px]">Produk</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead>Merek</TableHead>
                  <TableHead className="text-end">Harga</TableHead>
                  <TableHead className="text-end">Stok</TableHead>
                  {editable && <TableHead className="text-end">HPP</TableHead>}
                  <TableHead className="w-[60px] text-end">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading &&
                  Array.from({ length: 6 }).map((_, index) => (
                    <TableRow key={`skeleton-${index}`}>
                      <TableCell colSpan={editable ? 7 : 6}>
                        <Skeleton className="h-6 w-full" />
                      </TableCell>
                    </TableRow>
                  ))}

                {!loading && rows?.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={editable ? 7 : 6}>
                      <div className="flex flex-col items-center gap-2 py-10 text-center">
                        <PackageSearch className="size-8 text-muted" />
                        <p className="m-0 font-semibold text-ink">Tidak ada produk</p>
                        <p className="m-0 text-[0.85rem] text-secondary">
                          Ubah kata kunci/filter, atau tambahkan produk baru.
                        </p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}

                {!loading &&
                  rows?.map((product) => {
                    const stock = Number(product.stock) || 0;
                    return (
                      <TableRow key={productId(product)}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            {product.image ? (
                              <img
                                src={product.image}
                                alt=""
                                className="size-10 shrink-0 rounded-lg border border-border object-cover"
                                loading="lazy"
                              />
                            ) : (
                              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-subtle text-[0.62rem] font-bold text-muted">
                                N/A
                              </span>
                            )}
                            <div className="flex min-w-0 flex-col">
                              <span className="max-w-[380px] truncate font-semibold text-ink" title={product.name}>
                                {product.name}
                              </span>
                              <span className="text-[0.75rem] text-muted">
                                {product.sku ? `SKU ${product.sku}` : 'Tanpa SKU'}
                              </span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="capitalize text-secondary">
                          {humanizeCategory(product.category)}
                        </TableCell>
                        <TableCell className="text-secondary">{product.brand}</TableCell>
                        <TableCell className="text-end font-semibold tabular-nums">
                          {formatIDR(product.discount_price > 0 ? product.discount_price : product.price)}
                        </TableCell>
                        <TableCell className="text-end">
                          <Badge variant={stock < 5 ? 'destructive' : 'secondary'} className="tabular-nums">
                            {stock < 5 ? `Kritis · ${stock}` : stock}
                          </Badge>
                        </TableCell>
                        {editable && (
                          <TableCell className="text-end text-secondary tabular-nums">
                            {product.hpp === null || product.hpp === undefined ? '—' : formatIDR(product.hpp)}
                          </TableCell>
                        )}
                        <TableCell className="text-end">
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button variant="ghost" size="icon-sm" aria-label={`Aksi untuk ${product.name}`}>
                                  <MoreHorizontal className="size-4" />
                                </Button>
                              }
                            />
                            <DropdownMenuContent align="end">
                              {editable && (
                                <DropdownMenuItem onClick={() => openEdit(product)}>
                                  <Pencil className="size-4" /> Ubah
                                </DropdownMenuItem>
                              )}
                              {editable && (
                                <DropdownMenuItem onClick={() => openDuplicate(product)}>
                                  <Copy className="size-4" /> Duplikat
                                </DropdownMenuItem>
                              )}
                              {editable && <DropdownMenuSeparator />}
                              {editable && (
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => {
                                    setDeleteError(null);
                                    setToDelete(product);
                                  }}
                                >
                                  <Trash2 className="size-4" /> Hapus
                                </DropdownMenuItem>
                              )}
                              {!editable && (
                                <DropdownMenuItem disabled>Tidak ada aksi</DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
              </TableBody>
            </Table>
          </div>

          <Separator />

          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
            <p className="m-0 text-[0.8rem] text-secondary">
              Menampilkan {start}–{end} dari {total} produk
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Sebelumnya
              </Button>
              <span className="text-[0.8rem] text-secondary">
                {page} / {lastPage}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= lastPage || loading}
                onClick={() => setPage((p) => p + 1)}
              >
                Berikutnya
              </Button>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={!!form} onOpenChange={(open) => (!open ? setForm(null) : null)}>
        <DialogContent size="2xl" className="flex h-[min(92vh,880px)] flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b border-border px-4 py-3">
            <DialogTitle>
              {form?.mode === 'edit' ? 'Ubah Produk' : 'Tambah Produk'}
            </DialogTitle>
            <DialogDescription>
              ID dibuat otomatis. Template spesifikasi mengikuti kategori.
            </DialogDescription>
          </DialogHeader>

          {formError && (
            <Alert variant="destructive" className="mx-4 mt-3">
              <AlertTriangle />
              <AlertTitle>Gagal menyimpan</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="product-id">ID Produk</Label>
                <Input
                  id="product-id"
                  disabled
                  value={form?.id || ''}
                  placeholder="dibuat otomatis"
                />
              </div>

              <div className="grid gap-1.5">
                <Label>Kategori</Label>
                <Select
                  items={formCategoryItems}
                  value={form?.values.category || ''}
                  onValueChange={(value) => setValue('category', value)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {formCategoryItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldErrors.category?.[0] && (
                  <p className="m-0 text-[0.75rem] text-danger">{fieldErrors.category[0]}</p>
                )}
              </div>

              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="product-name">Nama Produk</Label>
                <Input
                  id="product-name"
                  value={form?.values.name || ''}
                  onChange={(event) => setValue('name', event.target.value)}
                  placeholder="Contoh: Intel Core i5-14400F"
                />
                {fieldErrors.name?.[0] && <p className="m-0 text-[0.75rem] text-danger">{fieldErrors.name[0]}</p>}
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="product-brand">Merek</Label>
                <Input
                  id="product-brand"
                  list="brand-options"
                  value={form?.values.brand || ''}
                  onChange={(event) => setValue('brand', event.target.value)}
                  placeholder="Harus terdaftar di master brand"
                />
                <datalist id="brand-options">
                  {brands.map((brand) => (
                    <option key={brand._id || brand.name} value={brand.name} />
                  ))}
                </datalist>
                {fieldErrors.brand?.[0] && <p className="m-0 text-[0.75rem] text-danger">{fieldErrors.brand[0]}</p>}
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="product-sku">SKU</Label>
                <Input
                  id="product-sku"
                  value={form?.values.sku || ''}
                  onChange={(event) => setValue('sku', event.target.value)}
                  placeholder="Opsional"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="product-price">Harga</Label>
                <Input
                  id="product-price"
                  type="number"
                  min="0"
                  step="1000"
                  value={form?.values.price ?? ''}
                  onChange={(event) => setValue('price', event.target.value)}
                />
                {fieldErrors.price?.[0] && <p className="m-0 text-[0.75rem] text-danger">{fieldErrors.price[0]}</p>}
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="product-discount">Harga Diskon</Label>
                <Input
                  id="product-discount"
                  type="number"
                  min="0"
                  step="1000"
                  value={form?.values.discount_price ?? ''}
                  onChange={(event) => setValue('discount_price', event.target.value)}
                  placeholder="Kosongkan bila tidak ada"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="product-stock">Stok</Label>
                <Input
                  id="product-stock"
                  type="number"
                  min="0"
                  value={form?.values.stock ?? '0'}
                  onChange={(event) => setValue('stock', event.target.value)}
                />
              </div>

              {editable && (
                <div className="grid gap-1.5">
                  <Label htmlFor="product-hpp">Harga Pokok (HPP)</Label>
                  <Input
                    id="product-hpp"
                    type="number"
                    min="0"
                    step="1000"
                    value={form?.values.hpp ?? ''}
                    onChange={(event) => setValue('hpp', event.target.value)}
                    placeholder="Kosongkan bila belum diisi"
                  />
                </div>
              )}

              <div className="grid gap-1.5 sm:col-span-2">
                <Label>Foto Produk</Label>
                <ImageDropzone
                  value={form?.values.images || []}
                  onChange={(images) => setValue('images', images)}
                  max={4}
                  maxSizeMb={5}
                  disabled={saving}
                  onUnauthorized={() => {
                    logoutAdmin();
                    navigate('/login-admin', { replace: true });
                  }}
                />
                <p className="m-0 text-[0.72rem] text-muted">
                  Foto pertama dipakai sebagai gambar utama di katalog dan detail produk.
                </p>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="product-badge">Badge</Label>
                <Input
                  id="product-badge"
                  value={form?.values.badge || ''}
                  onChange={(event) => setValue('badge', event.target.value)}
                  placeholder="Contoh: Terlaris"
                />
              </div>
            </div>

            <Separator />

            <div className="grid gap-3">
              <div>
                <h2 className="m-0 text-[1rem] font-extrabold text-ink">Spesifikasi</h2>
                <p className="mt-1 text-[0.8rem] text-secondary">
                  Baris template terkunci. Socket dan TDP wajib diisi untuk kategori yang membutuhkannya.
                </p>
              </div>

              {template.length === 0 && (
                <p className="m-0 text-[0.82rem] text-secondary">
                  Kategori ini belum punya template; tambahkan spesifikasi custom di bawah.
                </p>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                {template.map((field) => {
                  const error = fieldErrors[`specs.${field.key}`]?.[0]
                    || fieldErrors.specs?.[0];

                  return (
                    <div key={field.key} className="grid gap-1.5">
                      <Label className="flex items-center gap-2">
                        {field.label}
                        {field.unit ? <span className="text-[0.72rem] text-muted">({field.unit})</span> : null}
                        {field.required ? <Badge variant="secondary">Wajib</Badge> : null}
                      </Label>

                      {field.type === 'select' ? (
                        <Select
                          items={(field.options || []).map((option) => ({ value: option, label: option }))}
                          value={form?.specs[field.key] ? String(form.specs[field.key]) : ''}
                          onValueChange={(value) => setSpec(field.key, value)}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(field.options || []).map((option) => (
                              <SelectItem key={option} value={option}>
                                {option}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          type={field.type === 'number' ? 'number' : 'text'}
                          min={field.type === 'number' ? '0' : undefined}
                          value={form?.specs[field.key] ?? ''}
                          onChange={(event) => setSpec(field.key, event.target.value)}
                        />
                      )}

                      {error && <p className="m-0 text-[0.75rem] text-danger">{error}</p>}
                    </div>
                  );
                })}
              </div>

              <div className="grid gap-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="m-0 text-[0.82rem] font-bold text-ink">Spesifikasi custom</p>
                  <Button type="button" variant="outline" size="sm" onClick={addCustom}>
                    <Plus className="size-3.5" /> Tambah baris
                  </Button>
                </div>

                {form?.custom.length === 0 && (
                  <p className="m-0 text-[0.8rem] text-secondary">
                    Belum ada baris custom. Tambahkan field yang tidak ada di template.
                  </p>
                )}

                {form?.custom.map((row, index) => (
                  <div key={`custom-${index}`} className="grid grid-cols-[1fr_1fr_auto] gap-2 max-sm:grid-cols-1">
                    <Input
                      value={row.key}
                      onChange={(event) => setCustom(index, { key: event.target.value })}
                      placeholder="Nama field (mis. vram)"
                      aria-label={`Nama field custom ${index + 1}`}
                    />
                    <Input
                      value={row.value}
                      onChange={(event) => setCustom(index, { value: event.target.value })}
                      placeholder="Nilai"
                      aria-label={`Nilai field custom ${index + 1}`}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => removeCustom(index)}
                      aria-label="Hapus baris custom"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            </div>

            <DialogFooter className="mx-0 mb-0 rounded-b-xl border-t border-border bg-subtle/50 p-4">
              <Button type="button" variant="outline" onClick={() => setForm(null)} disabled={saving}>
                Batal
              </Button>
              <Button type="submit" isLoading={saving}>
                {form?.mode === 'edit' ? 'Simpan Perubahan' : 'Simpan Produk'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!toDelete} onOpenChange={(open) => (!open ? setToDelete(null) : null)}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Hapus produk?</DialogTitle>
            <DialogDescription>
              “{toDelete?.name}” akan dihapus permanen. Produk yang masih dipakai paket, keranjang, atau pesanan
              aktif akan ditolak server.
            </DialogDescription>
          </DialogHeader>

          {deleteError && (
            <Alert variant="destructive">
              <AlertTriangle />
              <AlertTitle>Tidak bisa menghapus</AlertTitle>
              <AlertDescription>{deleteError}</AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)} disabled={deleting}>
              Batal
            </Button>
            <Button variant="destructive" onClick={confirmDelete} isLoading={deleting}>
              Hapus Produk
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
