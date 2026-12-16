import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  Copy,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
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
import { passwordError, phoneError } from '@/lib/validation.js';
import {
  createUser,
  deleteUser,
  entityId,
  formatDate,
  getAdmin,
  listUsers,
  logoutAdmin,
  updateUser,
} from '@/lib/admin.js';
import { suggestUsername } from '@/lib/auth.js';

const ROLE_ITEMS = [
  { value: '', label: 'Semua role' },
  { value: 'customer', label: 'Customer' },
  { value: 'admin', label: 'Admin' },
  { value: 'superadmin', label: 'Superadmin' },
  { value: 'keuangan', label: 'Keuangan' },
];

const EDIT_ROLE_ITEMS = ROLE_ITEMS.slice(1);

const ROLE_BADGE = {
  customer: { label: 'Customer', variant: 'secondary' },
  admin: { label: 'Admin', variant: 'info' },
  superadmin: { label: 'Superadmin', variant: 'default' },
  keuangan: { label: 'Keuangan', variant: 'success' },
};

const EMPTY_FORM = { name: '', email: '', phone: '', role: 'admin', password: '' };

export default function AdminAkun() {
  const navigate = useNavigate();
  const admin = getAdmin();
  const allowed = !!admin && admin.role === 'superadmin';

  const [rows, setRows] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const [form, setForm] = useState(null); // { mode, id?, values }
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const [secret, setSecret] = useState(null); // { email, password }
  const [copied, setCopied] = useState(false);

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
    if (!allowed) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listUsers(roleFilter ? { role: roleFilter } : undefined);
      setRows(res.data || []);
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err);
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [allowed, roleFilter, handleAuthError]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows || [];
    if (!q) return list;
    return list.filter((user) =>
      [user.name, user.email, user.phone]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q)),
    );
  }, [rows, query]);

  const openCreate = () => {
    setForm({ mode: 'create', values: { ...EMPTY_FORM } });
    setFieldErrors({});
    setFormError(null);
  };

  const openEdit = (user) => {
    setForm({
      mode: 'edit',
      id: entityId(user),
      values: {
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        role: user.role || 'customer',
        password: '',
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
    if (!String(form.values.name || '').trim()) errors.name = 'Nama wajib diisi.';
    if (!/^\S+@\S+\.\S+$/.test(String(form.values.email || ''))) errors.email = 'Email tidak valid.';
    if (form.values.password) {
      const weak = passwordError(form.values.password);
      if (weak) errors.password = weak;
    }
    const phoneIssue = phoneError(form.values.phone);
    if (phoneIssue) errors.phone = phoneIssue;
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        name: form.values.name.trim(),
        email: form.values.email.trim(),
        phone: form.values.phone.trim() || null,
        role: form.values.role,
      };
      if (form.mode === 'create') payload.username = suggestUsername(payload.email);
      if (form.values.password) payload.password = form.values.password;

      const res = form.mode === 'create'
        ? await createUser(payload)
        : await updateUser(form.id, payload);

      setForm(null);
      setNotice(res.message || 'Akun berhasil disimpan.');

      const temporary = res.data?.temporary_password;
      if (temporary) {
        setSecret({ email: payload.email, password: temporary });
        setCopied(false);
      }

      await load();
    } catch (err) {
      if (handleAuthError(err)) return;
      if (err.fields) setFieldErrors(err.fields);
      setFormError(err);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteUser(entityId(toDelete));
      setToDelete(null);
      setNotice(`Akun ${toDelete.email} dihapus.`);
      await load();
    } catch (err) {
      if (handleAuthError(err)) return;
      setDeleteError(err);
    } finally {
      setDeleting(false);
    }
  };

  const copySecret = async () => {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret.password);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  if (!allowed) {
    return (
      <AdminShell title="Manajemen Akun" description="Kelola akun admin, keuangan, dan customer.">
        <Alert variant="destructive">
          <ShieldCheck />
          <AlertTitle>Akses ditolak</AlertTitle>
          <AlertDescription>Halaman ini hanya untuk superadmin.</AlertDescription>
        </Alert>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Manajemen Akun"
      description="Tambah, ubah, dan hapus akun. Password sementara hanya tampil sekali setelah dibuat."
      actions={
        <>
          <Button variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className="size-4" /> Muat ulang
          </Button>
          <Button onClick={openCreate}>
            <UserPlus className="size-4" /> Tambah Akun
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
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cari nama, email, atau telepon..."
                className="ps-9"
                aria-label="Cari akun"
              />
            </div>
            <div className="w-[190px] max-sm:w-full">
              <Select items={ROLE_ITEMS} value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ROLE_ITEMS.map((item) => (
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
            <AlertTitle>Gagal memuat akun</AlertTitle>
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
                  <TableHead>Role</TableHead>
                  <TableHead>Telepon</TableHead>
                  <TableHead>Terdaftar</TableHead>
                  <TableHead className="w-[100px] text-end">Aksi</TableHead>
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
                        <ShieldCheck className="size-8 text-muted" />
                        <p className="m-0 font-semibold text-ink">Tidak ada akun</p>
                        <p className="m-0 text-[0.85rem] text-secondary">Ubah filter role atau kata kunci.</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}

                {!loading && filtered.map((user) => {
                  const roleBadge = ROLE_BADGE[user.role] || { label: user.role, variant: 'secondary' };
                  const isSelf = entityId(user) && admin.user_id === entityId(user);
                  return (
                    <TableRow key={entityId(user)}>
                      <TableCell>
                        <span className="font-semibold text-ink">{user.name}</span>
                        {isSelf && <Badge variant="outline" className="ms-2">Anda</Badge>}
                      </TableCell>
                      <TableCell className="text-secondary">{user.email}</TableCell>
                      <TableCell><Badge variant={roleBadge.variant}>{roleBadge.label}</Badge></TableCell>
                      <TableCell className="text-secondary tabular-nums">{user.phone || '—'}</TableCell>
                      <TableCell className="text-secondary">{formatDate(user.created_at)}</TableCell>
                      <TableCell className="text-end">
                        <div className="inline-flex gap-1">
                          <Button variant="ghost" size="icon-sm" onClick={() => openEdit(user)} aria-label={`Ubah ${user.email}`}>
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-destructive"
                            onClick={() => { setToDelete(user); setDeleteError(null); }}
                            aria-label={`Hapus ${user.email}`}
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

      {/* Form akun */}
      <Dialog open={!!form} onOpenChange={(open) => (!open && !saving ? setForm(null) : null)}>
        <DialogContent size="lg" className="flex max-h-[92vh] flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b border-border px-4 py-3">
            <DialogTitle>{form?.mode === 'edit' ? 'Ubah Akun' : 'Tambah Akun'}</DialogTitle>
            <DialogDescription>
              Kosongkan password agar sistem membuat password sementara 12 karakter.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {formError && (
                <Alert variant="destructive">
                  <AlertTriangle />
                  <AlertTitle>Akun belum bisa disimpan</AlertTitle>
                  <AlertDescription>{formError.message}</AlertDescription>
                </Alert>
              )}

              <div className="grid gap-1.5">
                <Label htmlFor="akun-name">Nama</Label>
                <Input id="akun-name" value={form?.values.name || ''} onChange={(event) => setField('name', event.target.value)} />
                {fieldErrors.name && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.name}</p>}
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="akun-email">Email</Label>
                <Input id="akun-email" type="email" value={form?.values.email || ''} onChange={(event) => setField('email', event.target.value)} />
                {fieldErrors.email && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.email}</p>}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="akun-phone">Telepon</Label>
                  <Input id="akun-phone" value={form?.values.phone || ''} onChange={(event) => setField('phone', event.target.value)} />
                  {fieldErrors.phone && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.phone}</p>}
                </div>
                <div className="grid gap-1.5">
                  <Label>Role</Label>
                  <Select items={EDIT_ROLE_ITEMS} value={form?.values.role} onValueChange={(value) => setField('role', value)}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {EDIT_ROLE_ITEMS.map((item) => (
                        <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldErrors.role && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.role}</p>}
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="akun-password">
                  {form?.mode === 'edit' ? 'Reset password (opsional)' : 'Password (opsional)'}
                </Label>
                <Input
                  id="akun-password"
                  type="text"
                  autoComplete="new-password"
                  value={form?.values.password || ''}
                  onChange={(event) => setField('password', event.target.value)}
                  placeholder="Minimal 8 karakter"
                />
                {fieldErrors.password && <p className="m-0 text-[0.78rem] font-semibold text-danger">{fieldErrors.password}</p>}
                <p className="m-0 text-[0.75rem] text-muted">
                  Password baru akan ditampilkan sekali di dialog setelah disimpan. Pengguna wajib menggantinya saat login.
                </p>
              </div>
            </div>

            <DialogFooter className="mx-0 mb-0 rounded-b-xl border-t border-border bg-subtle/50 p-4">
              <Button type="button" variant="outline" onClick={() => setForm(null)} disabled={saving}>Batal</Button>
              <Button type="submit" isLoading={saving}>
                {form?.mode === 'edit' ? 'Simpan Perubahan' : 'Buat Akun'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Password sementara */}
      <Dialog open={!!secret} onOpenChange={(open) => (!open ? setSecret(null) : null)}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Password sementara</DialogTitle>
            <DialogDescription>
              Simpan sekarang. Password ini tidak akan ditampilkan lagi.
            </DialogDescription>
          </DialogHeader>
          <Alert variant="warning">
            <KeyRound />
            <AlertTitle>{secret?.email}</AlertTitle>
            <AlertDescription>
              <code className="mt-1 block break-all rounded-lg border border-border bg-surface px-3 py-2 font-mono text-[0.95rem] text-ink">
                {secret?.password}
              </code>
            </AlertDescription>
          </Alert>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSecret(null)}>Tutup</Button>
            <Button onClick={copySecret}>
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copied ? 'Tersalin' : 'Salin Password'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Hapus akun */}
      <Dialog open={!!toDelete} onOpenChange={(open) => (!open && !deleting ? setToDelete(null) : null)}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Hapus akun?</DialogTitle>
            <DialogDescription>
              Akun "{toDelete?.email}" akan dihapus permanen. Riwayat pesanan tetap tersimpan.
            </DialogDescription>
          </DialogHeader>
          {deleteError && (
            <Alert variant="destructive">
              <AlertTriangle />
              <AlertTitle>Tidak bisa menghapus</AlertTitle>
              <AlertDescription>{deleteError.message}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)} disabled={deleting}>Batal</Button>
            <Button variant="destructive" onClick={confirmDelete} isLoading={deleting}>Hapus Akun</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
