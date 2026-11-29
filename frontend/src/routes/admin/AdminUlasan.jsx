import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Check, Eye, MessageSquare, RefreshCw, Search, ShieldCheck, Star, Trash2 } from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { canEdit, entityId, formatDateTime, listProducts, logoutAdmin } from '@/lib/admin.js';
import { deleteReview, listReviews } from '@/lib/reviews.js';

const RATING_ITEMS = [
  { value: '', label: 'Semua rating' },
  ...[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} bintang` })),
];

function Stars({ rating, size = 'size-4' }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${rating} dari 5 bintang`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${size} ${n <= Number(rating) ? 'fill-current text-warning' : 'text-border'}`}
        />
      ))}
    </span>
  );
}

export default function AdminUlasan() {
  const navigate = useNavigate();
  const editable = canEdit();

  const [rows, setRows] = useState(null);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [query, setQuery] = useState('');
  const [productFilter, setProductFilter] = useState('');
  const [ratingFilter, setRatingFilter] = useState('');
  const [page, setPage] = useState(1);
  const [products, setProducts] = useState([]);

  const [detail, setDetail] = useState(null);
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

  useEffect(() => {
    listProducts({ per_page: 100 })
      .then((res) => setProducts(res.data || []))
      .catch(() => setProducts([]));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listReviews({
        product_id: productFilter || undefined,
        rating: ratingFilter || undefined,
        page,
        per_page: 20,
      });
      setRows(res.data || []);
      setMeta(res.meta || null);
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err);
      setRows([]);
      setMeta(null);
    } finally {
      setLoading(false);
    }
  }, [productFilter, ratingFilter, page, handleAuthError]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows || [];
    if (!q) return list;
    return list.filter((review) =>
      [review.user_name, review.comment, review.product_name]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q)),
    );
  }, [rows, query]);

  const confirmDelete = async () => {
    if (!toDelete || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteReview(entityId(toDelete));
      setNotice(`Ulasan dari ${toDelete.user_name} dihapus.`);
      setToDelete(null);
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
      title="Ulasan Pelanggan"
      description="Moderasi ulasan produk. Menghapus ulasan ikut memperbarui rating produk."
      actions={
        <Button variant="outline" onClick={load} disabled={loading}>
          <RefreshCw className="size-4" /> Muat ulang
        </Button>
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

        {!editable && (
          <Alert variant="warning">
            <ShieldCheck />
            <AlertTitle>Hanya baca</AlertTitle>
            <AlertDescription>Hapus ulasan hanya bisa dilakukan admin atau superadmin.</AlertDescription>
          </Alert>
        )}

        <div className="rounded-2xl border border-border bg-surface p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cari nama, komentar, produk..."
                className="ps-9"
                aria-label="Cari ulasan"
              />
            </div>
            <div className="w-[230px] max-sm:w-full">
              <Select items={[{ value: '', label: 'Semua produk' }, ...products.map((product) => ({ value: String(entityId(product)), label: product.name }))]} value={productFilter} onValueChange={(value) => { setProductFilter(value); setPage(1); }}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Semua produk</SelectItem>
                  {products.map((product) => (
                    <SelectItem key={entityId(product)} value={String(entityId(product))}>{product.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-[160px] max-sm:w-full">
              <Select items={RATING_ITEMS} value={ratingFilter} onValueChange={(value) => { setRatingFilter(value); setPage(1); }}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {RATING_ITEMS.map((item) => (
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
            <AlertTitle>Gagal memuat ulasan</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}

        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[180px]">Pengguna</TableHead>
                  <TableHead className="min-w-[200px]">Produk</TableHead>
                  <TableHead>Rating</TableHead>
                  <TableHead className="min-w-[260px]">Komentar</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead className="w-[90px] text-end">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={`skeleton-${i}`}>
                    <TableCell colSpan={6}><Skeleton className="h-7 w-full" /></TableCell>
                  </TableRow>
                ))}

                {!loading && filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <div className="flex flex-col items-center gap-2 py-10 text-center">
                        <MessageSquare className="size-8 text-muted" />
                        <p className="m-0 font-semibold text-ink">Belum ada ulasan</p>
                        <p className="m-0 text-[0.85rem] text-secondary">Ubah filter produk/rating atau kata kunci.</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}

                {!loading && filtered.map((review) => (
                  <TableRow key={entityId(review)}>
                    <TableCell className="font-semibold text-ink">{review.user_name || 'Pengguna'}</TableCell>
                    <TableCell className="text-secondary">{review.product_name || review.product_id}</TableCell>
                    <TableCell><Stars rating={review.rating} /></TableCell>
                    <TableCell className="max-w-[360px] truncate text-secondary" title={review.comment}>
                      {review.comment}
                    </TableCell>
                    <TableCell className="text-[0.78rem] text-secondary">{formatDateTime(review.created_at)}</TableCell>
                    <TableCell className="text-end">
                      <div className="inline-flex gap-1">
                        <Button variant="ghost" size="icon-sm" onClick={() => setDetail(review)} aria-label="Detail ulasan">
                          <Eye className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive"
                          disabled={!editable}
                          onClick={() => { setToDelete(review); setDeleteError(null); }}
                          aria-label="Hapus ulasan"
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

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3">
            <p className="m-0 text-[0.78rem] text-muted">
              {meta ? `Halaman ${meta.current_page} dari ${meta.last_page} · ${meta.total} ulasan` : '—'}
            </p>
            <div className="flex gap-1.5">
              <Button variant="outline" size="sm" disabled={loading || !meta || meta.current_page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Sebelumnya
              </Button>
              <Button variant="outline" size="sm" disabled={loading || !meta || meta.current_page >= meta.last_page} onClick={() => setPage((p) => p + 1)}>
                Berikutnya
              </Button>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={!!detail} onOpenChange={(open) => (!open ? setDetail(null) : null)}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Detail Ulasan</DialogTitle>
            <DialogDescription>{detail?.product_name || detail?.product_id}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="m-0 font-semibold text-ink">{detail?.user_name}</p>
                <p className="m-0 text-[0.76rem] text-muted">{formatDateTime(detail?.created_at)}</p>
              </div>
              <Stars rating={detail?.rating || 0} size="size-5" />
            </div>
            <p className="m-0 whitespace-pre-wrap rounded-xl border border-border bg-subtle/60 p-3 text-[0.88rem] text-secondary">
              {detail?.comment}
            </p>
            <Badge variant="outline">Rating {detail?.rating}/5</Badge>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetail(null)}>Tutup</Button>
            {editable && (
              <Button
                variant="destructive"
                onClick={() => { const review = detail; setDetail(null); setToDelete(review); setDeleteError(null); }}
              >
                <Trash2 className="size-4" /> Hapus Ulasan
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!toDelete} onOpenChange={(open) => (!open && !deleting ? setToDelete(null) : null)}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Hapus ulasan?</DialogTitle>
            <DialogDescription>
              Ulasan dari "{toDelete?.user_name}" untuk {toDelete?.product_name || 'produk ini'} akan dihapus dan rating produk dihitung ulang.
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
            <Button variant="destructive" onClick={confirmDelete} isLoading={deleting}>Hapus Ulasan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
