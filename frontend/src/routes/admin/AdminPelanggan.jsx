import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Eye, Search, Users } from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { listCustomers, logoutAdmin } from '@/lib/admin.js';

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Makassar' });
}

export default function AdminPelanggan() {
  const navigate = useNavigate();

  const [rows, setRows] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState(null);

  const handleAuthError = (err) => {
    if (err?.status !== 401) return false;
    logoutAdmin();
    navigate('/login-admin', { replace: true });
    return true;
  };

  useEffect(() => {
    let alive = true;
    setLoading(true);
    listCustomers()
      .then((res) => {
        if (alive) setRows(res.data || []);
      })
      .catch((err) => {
        if (alive && !handleAuthError(err)) {
          setError(err);
          setRows([]);
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows || [];
    return (rows || []).filter((user) =>
      [user.name, user.email, user.phone].filter(Boolean).some((value) =>
        String(value).toLowerCase().includes(q),
      ),
    );
  }, [rows, query]);

  return (
    <AdminShell
      title="Pelanggan"
      description="Data pelanggan bersifat hanya-baca: tidak ada tambah, ubah, hapus, atau ubah role di sini."
    >
      <div className="grid gap-4">
        <div className="rounded-2xl border border-border bg-surface p-3">
          <div className="relative max-w-[380px]">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari nama, email, atau telepon..."
              className="ps-9"
              aria-label="Cari pelanggan"
            />
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>Gagal memuat pelanggan</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}

        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[200px]">Nama</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Telepon</TableHead>
                  <TableHead>Terdaftar</TableHead>
                  <TableHead className="w-[70px] text-end">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading &&
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={`skeleton-${i}`}>
                      <TableCell colSpan={5}><Skeleton className="h-6 w-full" /></TableCell>
                    </TableRow>
                  ))}

                {!loading && filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5}>
                      <div className="flex flex-col items-center gap-2 py-10 text-center">
                        <Users className="size-8 text-muted" />
                        <p className="m-0 font-semibold text-ink">Tidak ada pelanggan</p>
                        <p className="m-0 text-[0.85rem] text-secondary">Ubah kata kunci pencarian.</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}

                {!loading &&
                  filtered.map((user) => (
                    <TableRow key={user._id || user.id}>
                      <TableCell>
                        <span className="font-semibold text-ink">{user.name}</span>
                      </TableCell>
                      <TableCell className="text-secondary">{user.email}</TableCell>
                      <TableCell className="text-secondary tabular-nums">{user.phone || '—'}</TableCell>
                      <TableCell className="text-secondary">{formatDate(user.created_at)}</TableCell>
                      <TableCell className="text-end">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setDetail(user)}
                          aria-label={`Detail ${user.name}`}
                        >
                          <Eye className="size-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </div>
        </div>

        <p className="m-0 text-[0.78rem] text-muted">
          {loading ? 'Memuat…' : `Menampilkan ${filtered.length} pelanggan.`}
        </p>
      </div>

      <Dialog open={!!detail} onOpenChange={(open) => (!open ? setDetail(null) : null)}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Detail Pelanggan</DialogTitle>
            <DialogDescription>Informasi akun, hanya-baca.</DialogDescription>
          </DialogHeader>

          <dl className="m-0 grid grid-cols-[110px_1fr] gap-x-3 gap-y-2 text-[0.85rem]">
            <dt className="m-0 font-semibold text-secondary">Nama</dt>
            <dd className="m-0 text-ink">{detail?.name || '—'}</dd>
            <dt className="m-0 font-semibold text-secondary">Email</dt>
            <dd className="m-0 break-all text-ink">{detail?.email || '—'}</dd>
            <dt className="m-0 font-semibold text-secondary">Telepon</dt>
            <dd className="m-0 text-ink tabular-nums">{detail?.phone || '—'}</dd>
            <dt className="m-0 font-semibold text-secondary">Role</dt>
            <dd className="m-0">
              <Badge variant="secondary">{detail?.role || 'customer'}</Badge>
            </dd>
            <dt className="m-0 font-semibold text-secondary">Terdaftar</dt>
            <dd className="m-0 text-ink">{formatDate(detail?.created_at)}</dd>
            <dt className="m-0 font-semibold text-secondary">ID</dt>
            <dd className="m-0 break-all text-[0.78rem] text-muted">{detail?._id || detail?.id || '—'}</dd>
          </dl>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDetail(null)}>Tutup</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
