import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  LogOut,
  MapPin,
  ReceiptText,
  UserRound,
} from 'lucide-react';
import { Shell } from '@/components/Layout.jsx';
import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm.jsx';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { ToastProvider, useToast } from '@/components/Toast.jsx';
import { getAuth } from '@/lib/session.js';
import { isAdmin, logout, refreshMe, updateMe, uploadAvatar } from '@/lib/auth.js';

function initials(name) {
  return String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

function SidebarItem({ to, icon: Icon, label, active, onClick }) {
  const className = [
    'flex items-center gap-2.5 rounded-xl px-3 py-2 text-[0.86rem] font-semibold no-underline transition',
    active ? 'bg-primary/10 text-primary' : 'text-secondary hover:bg-subtle hover:text-ink',
  ].join(' ');

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`${className} w-full border-0 bg-transparent text-start`}>
        <Icon className="size-4" /> {label}
      </button>
    );
  }

  return (
    <Link to={to} className={className}>
      <Icon className="size-4" /> {label}
    </Link>
  );
}

function ProfilInner() {
  const toast = useToast();
  const navigate = useNavigate();
  const auth = getAuth();
  const fileRef = useRef(null);

  const [user, setUser] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState('profile');
  const [fields, setFields] = useState({ name: '', phone: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const fresh = await refreshMe();
        if (!alive) return;
        setUser(fresh);
        setFields({ name: fresh.name || '', phone: fresh.phone || '' });
      } catch (err) {
        if (!alive) return;
        if (err.status === 401) {
          await logout();
          navigate('/login', { replace: true, state: { from: '/profil' } });
          return;
        }
        setError(err);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!auth?.token) {
    return <Navigate to="/login" replace state={{ from: '/profil' }} />;
  }

  if (auth.must_change_password) {
    return <Navigate to="/ganti-password" replace />;
  }

  const saveProfile = async (event) => {
    event.preventDefault();
    if (saving) return;
    const errors = {};
    if (!fields.name.trim()) errors.name = 'Nama wajib diisi.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    try {
      const updated = await updateMe({ name: fields.name.trim(), phone: fields.phone.trim() || null });
      setUser(updated);
      setFields({ name: updated.name || '', phone: updated.phone || '' });
      toast.success('Perubahan profil disimpan.');
    } catch (err) {
      if (err.fields) setFieldErrors(err.fields);
      else toast.error(err.message || 'Gagal menyimpan profil.');
    } finally {
      setSaving(false);
    }
  };

  const cancelProfile = () => {
    setFields({ name: user?.name || '', phone: user?.phone || '' });
    setFieldErrors({});
  };

  const pickAvatar = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Foto harus JPG, PNG, atau WEBP.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Ukuran foto maksimal 2 MB.');
      return;
    }
    setUploading(true);
    try {
      const url = await uploadAvatar(file);
      const updated = await updateMe({ avatar: url });
      setUser(updated);
      toast.success('Foto profil diperbarui.');
    } catch (err) {
      toast.error(err.message || 'Gagal mengunggah foto.');
    } finally {
      setUploading(false);
    }
  };

  const doLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  const verified = !!user?.email_verified_at;
  const avatarUrl = user?.avatar || auth.avatar || '';

  return (
    <div className="mx-auto max-w-[1280px] px-6 py-8 max-md:px-4">
      <div className="grid items-start gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="rounded-[24px] border border-border bg-surface p-5 max-lg:flex max-lg:items-center max-lg:justify-between max-lg:gap-4 max-md:flex-col max-md:items-start">
          <div className="flex flex-col items-center max-lg:flex-row max-lg:items-center max-lg:gap-3 max-md:flex-col max-md:items-start">
            <div className="flex size-[72px] items-center justify-center rounded-full bg-primary text-[1.35rem] font-extrabold text-surface">
              {initials(user?.name || auth.name)}
            </div>
            <div className="mt-2 text-center max-lg:mt-0 max-lg:text-left">
              <p className="m-0 truncate text-[0.9rem] font-extrabold text-ink">{user?.name || auth.name}</p>
              <p className="m-0 truncate text-[0.74rem] text-muted">{user?.email || auth.email}</p>
            </div>
          </div>

          <Separator className="my-4 max-lg:hidden" />

          <nav className="flex flex-col gap-1 max-lg:flex-row max-lg:flex-wrap">
            <p className="m-0 mb-1 px-3 text-[0.68rem] font-bold uppercase tracking-[0.08em] text-muted max-lg:hidden">
              Pengaturan Akun
            </p>
            <SidebarItem icon={UserRound} label="Profile" active={mode === 'profile'} onClick={() => setMode('profile')} />
            <SidebarItem to="/alamat" icon={MapPin} label="Daftar Alamat" />
            <SidebarItem to="/pesanan" icon={ReceiptText} label="Transaksi" />
            <div className="my-1 border-t border-border" />
            <SidebarItem icon={LogOut} label="Sign Out" onClick={doLogout} />
          </nav>
        </aside>

        <main className="rounded-[24px] border border-border bg-surface p-6 max-md:p-4">
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertTriangle />
              <AlertTitle>Gagal memuat profil</AlertTitle>
              <AlertDescription>{error.message}</AlertDescription>
            </Alert>
          )}

          {loading ? (
            <div className="grid gap-4">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-[360px] w-full" />
            </div>
          ) : mode === 'password' ? (
            <>
              <h1 className="m-0 text-[1.22rem] font-extrabold text-ink">
                {auth.password_set === false ? 'Tambahkan Password' : 'Reset Password'}
              </h1>
              <p className="m-0 mt-1 text-[0.82rem] text-muted">
                {auth.password_set === false
                  ? 'Akun ini belum punya password. Buat password untuk masuk tanpa Google.'
                  : 'Masukkan password saat ini lalu tentukan password baru.'}
              </p>
              <div className="mt-5">
                <ChangePasswordForm
                  submitLabel="Simpan Password"
                  onCancel={() => setMode('profile')}
                  onSuccess={() => {
                    setMode('profile');
                    toast.success('Password diperbarui.');
                  }}
                />
              </div>
            </>
          ) : (
            <>
              <h1 className="m-0 text-[1.22rem] font-extrabold text-ink">Pengaturan Profil</h1>

              <div className="mt-5 grid gap-5 sm:grid-cols-[130px_minmax(0,1fr)]">
                <div className="flex flex-col items-start">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt={user?.name || auth.name} className="size-[120px] rounded-full border border-border object-cover" />
                  ) : (
                    <div className="flex size-[120px] items-center justify-center rounded-full bg-success text-[2rem] font-extrabold text-surface">
                      {initials(user?.name || auth.name)}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                    className="mt-3 inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/5 px-3 py-1 text-[0.75rem] font-bold text-primary disabled:opacity-50"
                  >
                    <Camera className="size-3.5" /> {uploading ? 'Mengunggah…' : 'Ganti Foto'}
                  </button>
                  <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pickAvatar} />
                </div>

                <form onSubmit={saveProfile} className="grid gap-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="profile-name" className="text-[0.7rem] font-bold uppercase tracking-[0.08em] text-muted">Nama Lengkap</Label>
                    <Input
                      id="profile-name"
                      value={fields.name}
                      onChange={(event) => { setFields((current) => ({ ...current, name: event.target.value })); setFieldErrors((current) => ({ ...current, name: null })); }}
                      className="bg-subtle"
                    />
                    {fieldErrors.name && <p className="m-0 text-[0.75rem] font-semibold text-danger">{fieldErrors.name}</p>}
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="profile-email" className="text-[0.7rem] font-bold uppercase tracking-[0.08em] text-muted">Email</Label>
                    <Input id="profile-email" value={user?.email || auth.email || ''} readOnly className="bg-subtle text-primary" />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="profile-phone" className="text-[0.7rem] font-bold uppercase tracking-[0.08em] text-muted">No. Telepon</Label>
                    <Input
                      id="profile-phone"
                      value={fields.phone}
                      onChange={(event) => { setFields((current) => ({ ...current, phone: event.target.value })); setFieldErrors((current) => ({ ...current, phone: null })); }}
                      inputMode="tel"
                      placeholder="+62 8xx-xxxx-xxxx"
                      className="bg-subtle"
                    />
                    {fieldErrors.phone && <p className="m-0 text-[0.75rem] font-semibold text-danger">{fieldErrors.phone}</p>}
                  </div>

                  {!verified && (
                    <p className="m-0 rounded-xl border border-warning/30 bg-warning/10 px-3 py-2 text-[0.76rem] text-warning">
                      Email belum terverifikasi.{' '}
                      <Link to={`/verifikasi-email?email=${encodeURIComponent(user?.email || auth.email || '')}`} className="font-bold text-warning underline">
                        Verifikasi sekarang
                      </Link>
                    </p>
                  )}

                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Button type="submit" isLoading={saving}>Simpan Perubahan</Button>
                    <Button type="button" variant="outline" onClick={cancelProfile} disabled={saving}>Batal</Button>
                    <Button
                      type="button"
                      className="sm:ms-auto"
                      onClick={() => setMode('password')}
                    >
                      {auth.password_set === false ? 'Tambahkan Password' : 'Reset Password'}
                    </Button>
                  </div>
                </form>
              </div>

              {isAdmin(auth) && (
                <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-border pt-4">
                  <Button variant="outline" size="sm" onClick={() => navigate('/admin')}>Dashboard Admin</Button>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function Profil() {
  return (
    <Shell>
      <ToastProvider>
        <ProfilInner />
      </ToastProvider>
    </Shell>
  );
}
