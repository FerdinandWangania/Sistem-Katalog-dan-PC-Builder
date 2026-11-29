import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Boxes,
  Minus,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trash2,
  X,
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
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  canEdit,
  createPackage,
  deletePackage,
  formatIDR,
  listCategories,
  listPackages,
  listProducts,
  logoutAdmin,
  updatePackage,
} from '@/lib/admin.js';

const TAG_ITEMS = [
  { value: 'gaming', label: 'Gaming' },
  { value: 'workstation', label: 'Workstation' },
];

const TAG_LABEL = { gaming: 'Gaming', workstation: 'Workstation' };

function packageId(pkg) {
  return pkg?._id || pkg?.id;
}

function packageProducts(pkg) {
  return (pkg?.items || []).map((item) => item.product).filter(Boolean);
}

function priceOf(product) {
  const price = Number(product?.price) || 0;
  const discount = Number(product?.discount_price) || 0;
  return discount > 0 ? discount : price;
}

function totalOf(products, quantities = {}) {
  return products.reduce((sum, product) => {
    const id = product?._id || product?.id;
    const qty = Math.max(1, Number(quantities[id]) || 1);
    return sum + priceOf(product) * qty;
  }, 0);
}

function stockOf(products, quantities = {}) {
  const values = products
    .map((product) => {
      const id = product?._id || product?.id;
      const qty = Math.max(1, Number(quantities[id]) || 1);
      const stock = Number(product?.stock);
      return Number.isFinite(stock) ? Math.floor(stock / qty) : null;
    })
    .filter((value) => value !== null);

  return values.length === 0 ? 0 : Math.min(...values);
}

function quantitiesOfItems(pkg) {
  const map = {};
  for (const item of pkg?.items || []) {
    const id = item.product_id || item.product?._id || item.product?.id;
    if (id) map[String(id)] = Math.max(1, Number(item.qty) || 1);
  }
  return map;
}

function normalizeCategory(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
}

// Sama dengan batas qty PC Builder (slot wajar + stok).
const SLOT_MAX_BY_CATEGORY = {
  cpu: 1,
  motherboard: 1,
  ram: 4,
  case: 1,
  ssd: 4,
  harddisk: 4,
  gpu: 2,
  psu: 1,
  case_fan: 6,
  thermal_paste: 3,
  operating_system: 1,
  sound_card: 2,
  network_card: 2,
  capture_card: 2,
  mouse: 2,
  mousepad: 2,
  keyboard: 2,
  monitor: 4,
};

function maxQtyFor(product, products = []) {
  const category = normalizeCategory(product?.category);
  let max = SLOT_MAX_BY_CATEGORY[category] ?? 1;

  if (category === 'ram') {
    const board = products.find((item) => normalizeCategory(item?.category) === 'motherboard');
    const formFactor = String(board?.specs?.form_factor || '').toUpperCase().replace(/[^A-Z]/g, '');
    if (formFactor === 'ITX' || formFactor === 'MINIITX') max = Math.min(max, 2);
  }

  const stock = Number(product?.stock);
  if (Number.isFinite(stock) && stock > 0) max = Math.min(max, stock);

  return Math.max(1, max);
}

export default function AdminPaket() {
  const editable = canEdit();
  const navigate = useNavigate();

  const [rows, setRows] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [form, setForm] = useState(null);
  const [formError, setFormError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerCategory, setPickerCategory] = useState('');
  const [pickerResults, setPickerResults] = useState([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [categories, setCategories] = useState([]);

  const [toDelete, setToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState(null);
  const [deleting, setDeleting] = useState(false);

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
      const res = await listPackages();
      setRows(res.data || []);
    } catch (err) {
      if (handleAuthError(err)) return;
      setLoadError(err);
      setRows([]);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    listCategories()
      .then((res) => setCategories(res.data || []))
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    if (!form) return undefined;
    let alive = true;
    const timer = setTimeout(async () => {
      setPickerLoading(true);
      try {
        const res = await listProducts({
          q: pickerQuery.trim() || undefined,
          category: pickerCategory || undefined,
          per_page: 6,
        });
        if (alive) setPickerResults(res.data || []);
      } catch {
        if (alive) setPickerResults([]);
      } finally {
        if (alive) setPickerLoading(false);
      }
    }, 350);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [form, pickerQuery, pickerCategory]);

  const categoryItems = useMemo(
    () => [{ value: '', label: 'Semua kategori' }, ...categories.map((c) => ({ value: c.slug, label: c.name }))],
    [categories],
  );

  const selected = form?.products || [];
  const selectedIds = useMemo(() => new Set(selected.map((product) => product._id || product.id)), [selected]);
  const previewQuantities = Object.fromEntries(
    selected.map((product) => {
      const id = product._id || product.id;
      const raw = Math.max(1, Number(form?.quantities?.[id]) || 1);
      return [id, Math.min(raw, maxQtyFor(product, selected))];
    }),
  );
  const previewTotal = totalOf(selected, previewQuantities);
  const previewStock = stockOf(selected, previewQuantities);

  const openCreate = () => {
    setForm({
      mode: 'create',
      id: null,
      name: '',
      tag: 'gaming',
      image: '',
      is_active: true,
      highlights: [],
      quantities: {},
      products: [],
    });
    setFormError(null);
    setFieldErrors({});
    setPickerQuery('');
    setPickerCategory('');
  };

  const openEdit = (pkg) => {
    setForm({
      mode: 'edit',
      id: packageId(pkg),
      name: pkg.name || '',
      tag: pkg.tag || 'gaming',
      image: pkg.image || '',
      is_active: pkg.is_active !== false,
      highlights: Array.isArray(pkg.highlights) ? pkg.highlights : [],
      quantities: quantitiesOfItems(pkg),
      products: packageProducts(pkg),
    });
    setFormError(null);
    setFieldErrors({});
    setPickerQuery('');
    setPickerCategory('');
  };

  const quickToggle = async (pkg) => {
    if (!editable) return;

    const id = packageId(pkg);
    const next = pkg.is_active === false;

    // Optimistic: switch langsung berubah tanpa memuat ulang tabel.
    setRows((current) =>
      (current || []).map((row) => (packageId(row) === id ? { ...row, is_active: next } : row)),
    );
    setNotice(null);

    try {
      await updatePackage(id, { is_active: next });
    } catch (err) {
      setRows((current) =>
        (current || []).map((row) => (packageId(row) === id ? pkg : row)),
      );
      if (handleAuthError(err)) return;
      setNotice(err.message || 'Gagal mengubah status paket.');
    }
  };

  const addProduct = (product) => {
    setForm((current) => {
      if (!current) return current;
      const id = product._id || product.id;
      if (current.products.some((item) => (item._id || item.id) === id)) return current;
      return {
        ...current,
        products: [...current.products, product],
        quantities: { ...(current.quantities || {}), [id]: 1 },
      };
    });
  };

  const removeProduct = (id) => {
    setForm((current) => {
      if (!current) return current;
      const quantities = { ...(current.quantities || {}) };
      delete quantities[id];

      return {
        ...current,
        products: current.products.filter((item) => (item._id || item.id) !== id),
        highlights: (current.highlights || []).filter((highlightId) => highlightId !== id),
        quantities,
      };
    });
  };

  const qtyFor = (product) => {
    const id = product._id || product.id;
    const qty = Math.max(1, Number(form?.quantities?.[id]) || 1);
    return Math.min(qty, maxQtyFor(product, selected));
  };

  const setQty = (product, next) => {
    const id = product._id || product.id;
    const maxQty = maxQtyFor(product, selected);
    const value = Math.min(Math.max(1, next), maxQty);

    setForm((current) =>
      current ? { ...current, quantities: { ...(current.quantities || {}), [id]: value } } : current,
    );
  };

  const toggleHighlight = (id) => {
    setForm((current) => {
      if (!current) return current;
      const highlights = current.highlights || [];

      if (highlights.includes(id)) {
        return { ...current, highlights: highlights.filter((value) => value !== id) };
      }

      if (highlights.length >= 3) return current;

      return { ...current, highlights: [...highlights, id] };
    });
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!form || saving) return;

    const errors = {};
    if (!form.name.trim()) errors.name = ['Nama paket wajib diisi.'];
    if (form.products.length === 0) errors.product_ids = ['Pilih minimal satu komponen.'];

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError('Periksa kembali field yang ditandai.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      tag: form.tag || null,
      image: form.image || null,
      highlights: form.highlights || [],
      quantities: Object.fromEntries(
        form.products.map((product) => {
          const id = product._id || product.id;
          const raw = Math.max(1, Number(form.quantities?.[id]) || 1);
          return [id, Math.min(raw, maxQtyFor(product, form.products))];
        }),
      ),
      product_ids: form.products.map((product) => product._id || product.id),
    };

    if (form.mode === 'create') {
      payload.is_active = form.is_active !== false;
    }

    setSaving(true);
    setFieldErrors({});
    setFormError(null);

    try {
      if (form.mode === 'edit') {
        await updatePackage(form.id, payload);
        setNotice(`Paket "${payload.name}" diperbarui.`);
      } else {
        await createPackage(payload);
        setNotice(`Paket "${payload.name}" ditambahkan.`);
      }
      setForm(null);
      await load();
    } catch (err) {
      if (handleAuthError(err)) return;
      if (err.fields) setFieldErrors(err.fields);
      setFormError(err.payload?.message || err.message || 'Gagal menyimpan paket.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deletePackage(packageId(toDelete));
      setNotice(`Paket "${toDelete.name}" dihapus.`);
      setToDelete(null);
      await load();
    } catch (err) {
      if (handleAuthError(err)) return;
      setDeleteError(err.message || 'Gagal menghapus paket.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AdminShell
      title="Paket Rakitan"
      description="Susun paket dari komponen katalog; total dan stok dihitung dari komponen."
      actions={
        <>
          <Button variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className="size-4" /> Muat ulang
          </Button>
          {editable && (
            <Button onClick={openCreate}>
              <Plus className="size-4" /> Tambah Paket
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
              <button className="underline" onClick={() => setNotice(null)}>Tutup</button>
            </AlertDescription>
          </Alert>
        )}

        {loadError && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>Gagal memuat paket</AlertTitle>
            <AlertDescription>{loadError.message}</AlertDescription>
          </Alert>
        )}

        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[240px]">Paket</TableHead>
                  <TableHead>Komponen</TableHead>
                  <TableHead className="text-end">Total</TableHead>
                  <TableHead className="text-end">Stok</TableHead>
                  <TableHead className="w-[140px]">Status</TableHead>
                  <TableHead className="w-[60px] text-end">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading &&
                  Array.from({ length: 4 }).map((_, i) => (
                    <TableRow key={`skeleton-${i}`}>
                      <TableCell colSpan={6}><Skeleton className="h-6 w-full" /></TableCell>
                    </TableRow>
                  ))}

                {!loading && rows?.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <div className="flex flex-col items-center gap-2 py-10 text-center">
                        <Boxes className="size-8 text-secondary" />
                        <p className="m-0 font-semibold text-ink">Belum ada paket</p>
                        <p className="m-0 text-[0.85rem] text-secondary">Tambahkan paket dari komponen katalog.</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}

                {!loading &&
                  rows?.map((pkg) => {
                    const products = packageProducts(pkg);
                    const stock = stockOf(products, quantitiesOfItems(pkg));
                    return (
                      <TableRow key={packageId(pkg)}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            {pkg.image ? (
                              <img
                                src={pkg.image}
                                alt=""
                                className="size-10 shrink-0 rounded-lg border border-border object-cover"
                                loading="lazy"
                              />
                            ) : (
                              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-subtle text-[0.55rem] font-bold text-secondary">
                                N/A
                              </span>
                            )}
                            <div className="flex flex-col">
                              <span className="font-semibold text-ink">{pkg.name}</span>
                              {pkg.tag && (
                                <span className="mt-1">
                                  <Badge variant="secondary">{TAG_LABEL[pkg.tag] || pkg.tag}</Badge>
                                </span>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-secondary">
                          {products.length} item
                          <span className="block max-w-[360px] truncate text-[0.75rem] text-secondary">
                            {products.map((product) => product.name).join(' · ')}
                          </span>
                        </TableCell>
                        <TableCell className="text-end font-semibold tabular-nums">
                          {formatIDR(pkg.total_price)}
                        </TableCell>
                        <TableCell className="text-end">
                          <Badge variant={stock < 5 ? 'destructive' : 'secondary'} className="tabular-nums">
                            {stock}
                          </Badge>
                        </TableCell>
                        <TableCell className="w-[140px]">
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={pkg.is_active !== false}
                              onCheckedChange={() => quickToggle(pkg)}
                              disabled={!editable}
                              aria-label={`${pkg.is_active === false ? 'Aktifkan' : 'Nonaktifkan'} ${pkg.name}`}
                            />
                            <span className="w-[64px] text-[0.78rem] text-secondary">
                              {pkg.is_active === false ? 'Nonaktif' : 'Aktif'}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-end">
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button variant="ghost" size="icon-sm" aria-label={`Aksi untuk ${pkg.name}`}>
                                  <MoreHorizontal className="size-4" />
                                </Button>
                              }
                            />
                            <DropdownMenuContent align="end">
                              {editable && (
                                <DropdownMenuItem onClick={() => openEdit(pkg)}>
                                  <Pencil className="size-4" /> Ubah
                                </DropdownMenuItem>
                              )}
                              {editable && <DropdownMenuSeparator />}
                              {editable ? (
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => {
                                    setDeleteError(null);
                                    setToDelete(pkg);
                                  }}
                                >
                                  <Trash2 className="size-4" /> Hapus
                                </DropdownMenuItem>
                              ) : (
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
        </div>
      </div>

      <Dialog open={!!form} onOpenChange={(open) => (!open ? setForm(null) : null)}>
        <DialogContent size="2xl" className="flex h-[min(92vh,880px)] flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b border-border px-4 py-3">
            <DialogTitle>{form?.mode === 'edit' ? 'Ubah Paket' : 'Tambah Paket'}</DialogTitle>
            <DialogDescription>
              Total dan stok dihitung server dari komponen terpilih.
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
            <div className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-4 py-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="package-name">Nama Paket</Label>
                  <Input
                    id="package-name"
                    value={form?.name || ''}
                    onChange={(event) => setForm((current) => (current ? { ...current, name: event.target.value } : current))}
                    placeholder="Gaming Beast — Intel + NVIDIA"
                  />
                  {fieldErrors.name?.[0] && <p className="m-0 text-[0.75rem] text-danger">{fieldErrors.name[0]}</p>}
                </div>

                <div className="grid gap-1.5">
                  <Label>Tag</Label>
                  <Select
                    items={TAG_ITEMS}
                    value={form?.tag || 'gaming'}
                    onValueChange={(value) => setForm((current) => (current ? { ...current, tag: value } : current))}
                  >
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {TAG_ITEMS.map((item) => (
                        <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label>Foto Paket</Label>
                <ImageDropzone
                  value={form?.image ? [form.image] : []}
                  onChange={(urls) => setForm((current) => (current ? { ...current, image: urls[0] || '' } : current))}
                  max={1}
                  maxSizeMb={5}
                  disabled={saving}
                  onUnauthorized={() => {
                    logoutAdmin();
                    navigate('/login-admin', { replace: true });
                  }}
                />
                <p className="m-0 text-[0.72rem] text-secondary">
                  Maksimal 1 foto, 5 MB. Dipakai di kartu paket pembeli.
                </p>
              </div>

              <Separator />

              <div className="grid gap-3">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 className="m-0 text-[1rem] font-extrabold text-ink">Komponen</h2>
                    <p className="m-0 text-[0.8rem] text-secondary">
                      {selected.length} dipilih · total {formatIDR(previewTotal)} · stok terkecil {previewStock}
                    </p>
                    <p className="m-0 mt-0.5 text-[0.75rem] text-secondary">
                      Tandai maksimal 3 komponen dengan ikon bintang untuk ditampilkan di kartu paket.
                    </p>
                  </div>
                </div>

                {fieldErrors.product_ids?.[0] && (
                  <p className="m-0 text-[0.75rem] text-danger">{fieldErrors.product_ids[0]}</p>
                )}

                {selected.length > 0 && (
                  <>
                    <div className="hidden items-center gap-3 px-3 text-[0.68rem] font-bold uppercase tracking-[0.06em] text-secondary sm:flex">
                      <span className="min-w-0 flex-1 basis-[240px]">Komponen</span>
                      <span className="w-[96px] shrink-0 text-end">Harga</span>
                      <span className="w-[92px] shrink-0 text-center">Jumlah</span>
                      <span className="w-[104px] shrink-0 text-end">Subtotal</span>
                      <span className="w-[64px] shrink-0" />
                    </div>

                    <ul className="m-0 grid min-w-0 list-none gap-1.5 p-0">
                      {selected.map((product) => {
                        const id = product._id || product.id;
                        const qty = qtyFor(product);
                        const maxQty = maxQtyFor(product, selected);
                        const highlighted = (form?.highlights || []).includes(id);
                        const highlightLimitReached = (form?.highlights || []).length >= 3;

                        return (
                          <li
                            key={id}
                            className="flex min-w-0 flex-wrap items-center gap-3 overflow-hidden rounded-xl border border-border bg-subtle/60 px-3 py-2"
                          >
                            <div className="flex min-w-0 flex-1 basis-[240px] items-center gap-2">
                              {product.image ? (
                                <img
                                  src={product.image}
                                  alt=""
                                  className="size-10 shrink-0 rounded-lg border border-border object-cover"
                                  loading="lazy"
                                />
                              ) : (
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-[0.58rem] font-bold text-secondary">
                                  N/A
                                </span>
                              )}
                              <div className="min-w-0 flex-1">
                                <span className="block truncate text-[0.85rem] font-semibold text-ink">{product.name}</span>
                                <span className="text-[0.72rem] text-secondary">
                                  {String(product.category || '').replace(/_/g, ' ')} · stok {product.stock} · maks {maxQty}
                                </span>
                              </div>
                            </div>

                            <div className="w-[96px] shrink-0 text-end">
                              <span className="block text-[0.68rem] text-secondary sm:hidden">Harga</span>
                              <span className="text-[0.82rem] tabular-nums">{formatIDR(priceOf(product))}</span>
                            </div>

                            <div className="flex w-[92px] shrink-0 items-center justify-center gap-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-xs"
                                onClick={() => setQty(product, qty - 1)}
                                disabled={qty <= 1}
                                aria-label={`Kurangi jumlah ${product.name}`}
                              >
                                <Minus className="size-3" />
                              </Button>
                              <span className="w-6 text-center text-[0.82rem] font-semibold tabular-nums">{qty}</span>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-xs"
                                onClick={() => setQty(product, qty + 1)}
                                disabled={qty >= maxQty}
                                aria-label={`Tambah jumlah ${product.name}`}
                              >
                                <Plus className="size-3" />
                              </Button>
                            </div>

                            <div className="w-[104px] shrink-0 text-end">
                              <span className="block text-[0.68rem] text-secondary sm:hidden">Subtotal</span>
                              <span className="text-[0.85rem] font-bold tabular-nums">
                                {formatIDR(priceOf(product) * qty)}
                              </span>
                            </div>

                            <div className="flex w-[64px] shrink-0 items-center justify-end gap-1">
                              <Button
                                type="button"
                                variant={highlighted ? 'primary' : 'ghost'}
                                size="icon-sm"
                                disabled={!highlighted && highlightLimitReached}
                                onClick={() => toggleHighlight(id)}
                                title={highlighted ? 'Hapus dari highlight' : 'Jadikan highlight kartu'}
                                aria-label={highlighted ? `Hapus ${product.name} dari highlight` : `Tandai ${product.name} sebagai highlight`}
                              >
                                <Star className={highlighted ? 'size-4 fill-current' : 'size-4'} />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => removeProduct(id)}
                                aria-label={`Hapus ${product.name}`}
                              >
                                <X className="size-4" />
                              </Button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}

                <div className="grid gap-2 rounded-xl border border-border p-3">
                  <div className="flex flex-wrap gap-2">
                    <div className="relative min-w-[200px] flex-1">
                      <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-secondary" />
                      <Input
                        value={pickerQuery}
                        onChange={(event) => setPickerQuery(event.target.value)}
                        placeholder="Cari komponen..."
                        className="ps-9"
                      />
                    </div>
                    <div className="w-[210px] max-sm:w-full">
                      <Select items={categoryItems} value={pickerCategory} onValueChange={setPickerCategory}>
                        <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {categoryItems.map((item) => (
                            <SelectItem key={item.value || 'all'} value={item.value}>{item.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid min-w-0 gap-1">
                    {pickerLoading && <Skeleton className="h-9 w-full" />}
                    {!pickerLoading && pickerResults.length === 0 && (
                      <p className="m-0 py-2 text-[0.8rem] text-secondary">Tidak ada komponen cocok.</p>
                    )}
                    {!pickerLoading &&
                      pickerResults.map((product) => {
                        const id = product._id || product.id;
                        const already = selectedIds.has(id);
                        return (
                          <div key={id} className="flex min-w-0 items-center justify-between gap-2 py-1">
                            <div className="flex min-w-0 items-center gap-2">
                              {product.image ? (
                                <img
                                  src={product.image}
                                  alt=""
                                  className="size-9 shrink-0 rounded-lg border border-border object-cover"
                                  loading="lazy"
                                />
                              ) : (
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-subtle text-[0.55rem] font-bold text-secondary">
                                  N/A
                                </span>
                              )}
                              <div className="min-w-0 flex-1">
                                <span className="block truncate text-[0.82rem] text-ink">{product.name}</span>
                                <span className="text-[0.72rem] text-secondary">
                                  {formatIDR(priceOf(product))} · stok {product.stock}
                                </span>
                              </div>
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="shrink-0"
                              disabled={already}
                              onClick={() => addProduct(product)}
                            >
                              <Plus className="size-3.5" /> {already ? 'Dipilih' : 'Tambah'}
                            </Button>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter className="mx-0 mb-0 rounded-b-xl border-t border-border bg-subtle/50 p-4">
              <Button type="button" variant="outline" onClick={() => setForm(null)} disabled={saving}>
                Batal
              </Button>
              <Button type="submit" isLoading={saving}>
                {form?.mode === 'edit' ? 'Simpan Perubahan' : 'Simpan Paket'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!toDelete} onOpenChange={(open) => (!open ? setToDelete(null) : null)}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Hapus paket?</DialogTitle>
            <DialogDescription>
              "{toDelete?.name}" dan seluruh item paketnya akan dihapus. Produk di katalog tidak ikut terhapus.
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
            <Button variant="outline" onClick={() => setToDelete(null)} disabled={deleting}>Batal</Button>
            <Button variant="destructive" onClick={confirmDelete} isLoading={deleting}>Hapus Paket</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
