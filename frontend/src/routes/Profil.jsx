import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertTriangle, Camera, ShieldCheck } from 'lucide-react';
import { AccountLayout } from '@/components/account/AccountLayout.jsx';
import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm.jsx';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { ToastProvider, useToast } from '@/components/Toast.jsx';
import { getAuth } from '@/lib/session.js';
import { isAdmin, logout, refreshMe, updateMe, uploadAvatar } from '@/lib/auth.js';
import { phoneError } from '@/lib/validation.js';

function initials(name) {
  return String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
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
    const phoneIssue = phoneError(fields.phone);
    if (phoneIssue) errors.phone = phoneIssue;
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

  const verified = !!user?.email_verified_at;
  const avatarUrl = user?.avatar || auth.avatar || '';

  return (
    <AccountLayout active="profile" user={user}>
      <div className="rounded-[24px] border border-border bg-surface p-6 max-md:p-4">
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
              <div className="border-b border-border pb-4">
                <p className="m-0 text-[0.66rem] font-extrabold uppercase tracking-[0.16em] text-primary">Keamanan akun</p>
                <h1 className="m-0 mt-1.5 text-[1.3rem] font-extrabold leading-tight text-ink">
                  {auth.password_set === false ? 'Tambahkan Password' : 'Reset Password'}
                </h1>
                <p className="m-0 mt-1 text-[0.82rem] text-muted">
                  {auth.password_set === false
                    ? 'Akun ini belum punya password. Buat password untuk masuk tanpa Google.'
                    : 'Masukkan password saat ini lalu tentukan password baru.'}
                </p>
              </div>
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
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div>
                  <p className="m-0 text-[0.66rem] font-extrabold uppercase tracking-[0.16em] text-primary">Akun pembeli</p>
                  <h1 className="m-0 mt-1.5 text-[1.3rem] font-extrabold leading-tight text-ink">Pengaturan Profil</h1>
                  <p className="m-0 mt-1 text-[0.82rem] text-muted">Kelola identitas dan keamanan akun BuildWise-mu.</p>
                </div>
                {verified ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-success/30 bg-success-bg px-2.5 py-1 text-[0.7rem] font-extrabold text-success-ink">
                    <ShieldCheck className="size-3.5" /> Terverifikasi
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-warning/40 bg-warning/10 px-2.5 py-1 text-[0.7rem] font-extrabold text-warning">
                    Belum verifikasi
                  </span>
                )}
              </div>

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
                    className="mt-3 inline-flex min-h-9 items-center gap-1 rounded-full border border-primary/40 bg-primary/5 px-3 text-[0.75rem] font-bold text-primary transition-colors hover:bg-primary/10 disabled:opacity-50"
                  >
                    <Camera className="size-3.5" /> {uploading ? 'Mengunggah…' : 'Ganti Foto'}
                  </button>
                  <span className="mt-1 max-w-[130px] text-[0.66rem] leading-snug text-muted">Maks 2 MB</span>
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
                    <Button type="submit" size="lg" className="rounded-full px-6" isLoading={saving}>
                      Simpan Perubahan
                    </Button>
                    <Button type="button" variant="outline" size="lg" className="rounded-full px-5" onClick={cancelProfile} disabled={saving}>
                      Batal
                    </Button>
                    <Button
                      type="button"
                      size="lg"
                      className="rounded-full px-6 sm:ms-auto"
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
        </div>
    </AccountLayout>
  );
}

export default function Profil() {
  return (
    <ToastProvider>
      <ProfilInner />
    </ToastProvider>
  );
}
