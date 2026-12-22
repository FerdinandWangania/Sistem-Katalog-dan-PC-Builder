import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  Check,
  KeyRound,
  LogOut,
  Settings,
  ShieldCheck,
  Store,
  UserRound,
} from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm.jsx';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { getAdmin, logoutAdmin } from '@/lib/admin.js';
import { refreshMe, updateMe, uploadAvatar } from '@/lib/auth.js';
import { getAdminSettings, updateAdminSettings } from '@/lib/settings.js';

const ROLE_LABEL = {
  admin: 'Admin',
  superadmin: 'Superadmin',
  keuangan: 'Keuangan',
};

const NUMERIC_FIELDS = [
  { key: 'shipping_fee', label: 'Ongkir default (Rp)', step: 'any', min: 0, hint: 'Dipakai untuk pengiriman kurir; pickup tetap gratis.' },
  { key: 'qris_max_amount', label: 'Batas transaksi QRIS (Rp)', step: 'any', min: 1000 },
  { key: 'payment_ttl_hours', label: 'Batas waktu bayar (jam)', step: '1', min: 1, max: 168 },
  { key: 'credit_card_service_fee_percent', label: 'Fee kartu kredit (%)', step: 'any', min: 0, max: 10 },
  { key: 'ppn_rate', label: 'PPN (%)', step: 'any', min: 0, max: 30, hint: 'Inklusif di harga jual dan dipakai laporan pajak.' },
  { key: 'pph_rate', label: 'PPh (%)', step: 'any', min: 0, max: 50, hint: 'Estimasi PPh atas laba sebelum pajak. Isi 0 jika belum dihitung.' },
  { key: 'gateway_fee_bank_transfer', label: 'Biaya gateway VA (Rp)', step: 'any', min: 0, max: 100000, hint: 'Estimasi biaya tetap per transaksi transfer bank / virtual account.' },
  { key: 'gateway_fee_qris_percent', label: 'Biaya gateway QRIS (%)', step: 'any', min: 0, max: 10, hint: 'Estimasi persentase biaya per transaksi QRIS.' },
  { key: 'gateway_fee_credit_card_percent', label: 'Biaya gateway kartu kredit (%)', step: 'any', min: 0, max: 10, hint: 'Estimasi persentase biaya per transaksi kartu kredit.' },
];

const TEXT_FIELDS = [
  { key: 'store_name', label: 'Nama toko', type: 'text', maxLength: 100 },
  { key: 'store_email', label: 'Email toko', type: 'email', maxLength: 255 },
  { key: 'store_phone', label: 'Telepon toko', type: 'tel', maxLength: 30 },
  { key: 'store_address', label: 'Alamat toko', type: 'text', maxLength: 255, full: true },
];

const STORE_KEYS = [...NUMERIC_FIELDS, ...TEXT_FIELDS].map((field) => field.key);

function toStoreFields(data) {
  return Object.fromEntries(STORE_KEYS.map((key) => [key, data?.[key] == null ? '' : String(data[key])]));
}

function initials(name) {
  return String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

export default function AdminPengaturan() {
  const navigate = useNavigate();
  const admin = getAdmin();
  const fileRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [profile, setProfile] = useState(null);
  const [profileFields, setProfileFields] = useState({ name: '', phone: '' });
  const [profileErrors, setProfileErrors] = useState({});
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileNotice, setProfileNotice] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);

  const [storeFields, setStoreFields] = useState(() => toStoreFields(null));
  const [storeErrors, setStoreErrors] = useState({});
  const [storeSaving, setStoreSaving] = useState(false);
  const [storeNotice, setStoreNotice] = useState(null);

  const editable = admin?.role === 'superadmin';

  useEffect(() => {
    let alive = true;

    (async () => {
      try {
        const [me, settings] = await Promise.all([refreshMe(), getAdminSettings()]);
        if (!alive) return;
        setProfile(me);
        setProfileFields({ name: me.name || '', phone: me.phone || '' });
        setStoreFields(toStoreFields(settings));
      } catch (err) {
        if (!alive) return;
        if (err.status === 401) {
          await logoutAdmin();
          navigate('/login-admin', { replace: true, state: { from: '/admin/pengaturan' } });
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

  if (!admin) return null;

  const saveProfile = async (event) => {
    event.preventDefault();
    if (profileSaving) return;

    const errors = {};
    if (!profileFields.name.trim()) errors.name = 'Nama wajib diisi.';
    setProfileErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setProfileSaving(true);
    setProfileNotice(null);
    try {
      const updated = await updateMe({
        name: profileFields.name.trim(),
        phone: profileFields.phone.trim() || null,
      });
      setProfile(updated);
      setProfileFields({ name: updated.name || '', phone: updated.phone || '' });
      setProfileNotice('Profil berhasil disimpan.');
    } catch (err) {
      if (err.fields) setProfileErrors(err.fields);
      else setError(err);
    } finally {
      setProfileSaving(false);
    }
  };

  const pickAvatar = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError(new Error('Foto harus berformat JPG, PNG, atau WEBP.'));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError(new Error('Ukuran foto maksimal 2 MB.'));
      return;
    }

    setUploading(true);
    setProfileNotice(null);
    try {
      const url = await uploadAvatar(file);
      const updated = await updateMe({ avatar: url });
      setProfile(updated);
      setProfileNotice('Foto profil diperbarui.');
    } catch (err) {
      setError(err);
    } finally {
      setUploading(false);
    }
  };

  const patchStoreField = (key, value) => {
    setStoreFields((current) => ({ ...current, [key]: value }));
    setStoreErrors((current) => ({ ...current, [key]: null }));
    setStoreNotice(null);
  };

  const saveStore = async (event) => {
    event.preventDefault();
    if (storeSaving || !editable) return;

    const errors = {};
    for (const field of NUMERIC_FIELDS) {
      const raw = String(storeFields[field.key] ?? '').trim();
      if (raw === '') {
        errors[field.key] = 'Wajib diisi.';
        continue;
      }
      if (Number.isNaN(Number(raw))) errors[field.key] = 'Harus berupa angka.';
    }
    setStoreErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const payload = Object.fromEntries(
      NUMERIC_FIELDS.map((field) => [field.key, Number(storeFields[field.key])]),
    );
    for (const field of TEXT_FIELDS) {
      const value = String(storeFields[field.key] ?? '').trim();
      payload[field.key] = value === '' ? null : value;
    }

    setStoreSaving(true);
    setStoreNotice(null);
    try {
      const updated = await updateAdminSettings(payload);
      setStoreFields(toStoreFields(updated));
      setStoreNotice('Konfigurasi toko disimpan. Nilai baru langsung dipakai checkout dan laporan.');
    } catch (err) {
      if (err.fields) setStoreErrors(err.fields);
      else setError(err);
    } finally {
      setStoreSaving(false);
    }
  };

  const doLogout = async () => {
    await logoutAdmin();
    navigate('/login-admin', { replace: true });
  };

  const avatarUrl = profile?.avatar || admin.avatar || '';
  const displayName = profile?.name || admin.name;

  return (
    <AdminShell
      title="Pengaturan"
      description="Profil admin, konfigurasi toko, dan keamanan sesi."
    >
      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertTriangle />
          <AlertTitle>Terjadi kesalahan</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <div className="grid gap-4">
            <Skeleton className="h-[320px] rounded-3xl" />
            <Skeleton className="h-[200px] rounded-3xl" />
          </div>
          <Skeleton className="h-[560px] rounded-3xl" />
        </div>
      ) : (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <div className="grid gap-4">
            <section className="rounded-3xl border border-border bg-surface p-5">
              <header className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-xl bg-accent text-surface">
                  <UserRound className="size-4" />
                </span>
                <div>
                  <h2 className="m-0 text-[1rem] font-extrabold text-ink">Profil Saya</h2>
                  <p className="m-0 text-[0.78rem] text-muted">Nama dan kontak yang tampil di akun admin.</p>
                </div>
              </header>

              <Separator className="my-4" />

              {profileNotice && (
                <Alert variant="success" className="mb-4">
                  <Check />
                  <AlertTitle>Berhasil</AlertTitle>
                  <AlertDescription>{profileNotice}</AlertDescription>
                </Alert>
              )}

              <div className="grid gap-4 sm:grid-cols-[104px_minmax(0,1fr)]">
                <div className="flex flex-col items-start">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={displayName}
                      className="size-24 rounded-full border border-border object-cover"
                    />
                  ) : (
                    <div className="flex size-24 items-center justify-center rounded-full bg-success text-[1.6rem] font-extrabold text-surface">
                      {initials(displayName)}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                    className="mt-2 inline-flex min-h-8 items-center gap-1 rounded-full border border-primary/40 bg-primary/5 px-3 py-1.5 text-[0.72rem] font-bold text-primary disabled:opacity-50"
                  >
                    <Camera className="size-3.5" /> {uploading ? 'Mengunggahâ€¦' : 'Ganti Foto'}
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={pickAvatar}
                  />
                </div>

                <form onSubmit={saveProfile} className="grid gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="admin-name" className="text-[0.7rem] font-bold uppercase tracking-[0.08em] text-muted">
                      Nama Lengkap
                    </Label>
                    <Input
                      id="admin-name"
                      value={profileFields.name}
                      onChange={(event) => {
                        setProfileFields((current) => ({ ...current, name: event.target.value }));
                        setProfileErrors((current) => ({ ...current, name: null }));
                        setProfileNotice(null);
                      }}
                      className="bg-subtle"
                    />
                    {profileErrors.name && <p className="m-0 text-[0.75rem] font-semibold text-danger">{profileErrors.name}</p>}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label htmlFor="admin-email" className="text-[0.7rem] font-bold uppercase tracking-[0.08em] text-muted">
                        Email
                      </Label>
                      <Input id="admin-email" value={profile?.email || admin.email || ''} readOnly className="bg-subtle text-primary" />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="admin-username" className="text-[0.7rem] font-bold uppercase tracking-[0.08em] text-muted">
                        Username
                      </Label>
                      <Input
                        id="admin-username"
                        value={profile?.username || admin.username || ''}
                        placeholder="Belum diatur"
                        readOnly
                        className="bg-subtle"
                      />
                    </div>
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="admin-phone" className="text-[0.7rem] font-bold uppercase tracking-[0.08em] text-muted">
                      No. Telepon
                    </Label>
                    <Input
                      id="admin-phone"
                      value={profileFields.phone}
                      onChange={(event) => {
                        setProfileFields((current) => ({ ...current, phone: event.target.value }));
                        setProfileErrors((current) => ({ ...current, phone: null }));
                        setProfileNotice(null);
                      }}
                      inputMode="tel"
                      placeholder="+62 8xx-xxxx-xxxx"
                      className="bg-subtle"
                    />
                    {profileErrors.phone && <p className="m-0 text-[0.75rem] font-semibold text-danger">{profileErrors.phone}</p>}
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Button type="submit" isLoading={profileSaving}>Simpan Profil</Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setProfileFields({ name: profile?.name || '', phone: profile?.phone || '' });
                        setProfileErrors({});
                      }}
                      disabled={profileSaving}
                    >
                      Batal
                    </Button>
                    <Button type="button" variant="ghost" className="sm:ms-auto" onClick={() => setPasswordOpen((open) => !open)}>
                      <KeyRound /> {admin.password_set === false ? 'Tambahkan Password' : 'Ganti Password'}
                    </Button>
                  </div>
                </form>
              </div>

              {passwordOpen && (
                <div className="mt-4 rounded-2xl border border-border bg-subtle/40 p-4">
                  <h3 className="m-0 mb-3 text-[0.9rem] font-extrabold text-ink">Password Akun</h3>
                  <ChangePasswordForm
                    submitLabel="Simpan Password"
                    onCancel={() => setPasswordOpen(false)}
                    onSuccess={() => {
                      setPasswordOpen(false);
                      setProfileNotice('Password berhasil diperbarui.');
                      setProfile((current) => (current ? { ...current, password_set: true } : current));
                    }}
                  />
                </div>
              )}
            </section>

            <section className="rounded-3xl border border-border bg-surface p-5">
              <header className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-xl bg-subtle text-ink">
                  <ShieldCheck className="size-4" />
                </span>
                <div>
                  <h2 className="m-0 text-[1rem] font-extrabold text-ink">Sesi &amp; Keamanan</h2>
                  <p className="m-0 text-[0.78rem] text-muted">Informasi akun yang sedang aktif di perangkat ini.</p>
                </div>
              </header>

              <Separator className="my-4" />

              <dl className="m-0 grid gap-3 text-[0.85rem]">
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted">Nama</dt>
                  <dd className="m-0 text-end font-semibold text-ink">{displayName}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted">Email</dt>
                  <dd className="m-0 text-end font-semibold text-ink">{profile?.email || admin.email}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted">Role</dt>
                  <dd className="m-0 text-end font-semibold text-ink">{ROLE_LABEL[admin.role] || admin.role}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted">Password</dt>
                  <dd className="m-0 text-end font-semibold text-ink">
                    {(profile?.password_set ?? admin.password_set) === false ? 'Belum diatur' : 'Aktif'}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button variant="outline" onClick={() => setPasswordOpen(true)}>
                  <KeyRound /> Ganti Password
                </Button>
                <Button variant="secondary" onClick={doLogout}>
                  <LogOut /> Keluar
                </Button>
              </div>
            </section>
          </div>

          <section className="rounded-3xl border border-border bg-surface p-5">
            <header className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-xl bg-accent text-surface">
                <Store className="size-4" />
              </span>
              <div>
                <h2 className="m-0 text-[1rem] font-extrabold text-ink">Konfigurasi Toko</h2>
                <p className="m-0 text-[0.78rem] text-muted">Nilai ini dipakai checkout, pembayaran, dan laporan keuangan.</p>
              </div>
            </header>

            <Separator className="my-4" />

            {!editable && (
              <Alert variant="info" className="mb-4">
                <Settings />
                <AlertTitle>Hanya superadmin yang dapat mengubah</AlertTitle>
                <AlertDescription>Kamu tetap bisa melihat nilai yang sedang berlaku.</AlertDescription>
              </Alert>
            )}

            {storeNotice && (
              <Alert variant="success" className="mb-4">
                <Check />
                <AlertTitle>Berhasil</AlertTitle>
                <AlertDescription>{storeNotice}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={saveStore} className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {NUMERIC_FIELDS.map((field) => (
                  <div key={field.key} className="grid gap-1.5">
                    <Label htmlFor={`store-${field.key}`} className="text-[0.7rem] font-bold uppercase tracking-[0.08em] text-muted">
                      {field.label}
                    </Label>
                    <Input
                      id={`store-${field.key}`}
                      type="number"
                      inputMode="decimal"
                      step={field.step}
                      min={field.min}
                      max={field.max}
                      value={storeFields[field.key]}
                      onChange={(event) => patchStoreField(field.key, event.target.value)}
                      disabled={!editable}
                      className="bg-subtle"
                    />
                    {storeErrors[field.key] && (
                      <p className="m-0 text-[0.75rem] font-semibold text-danger">{storeErrors[field.key]}</p>
                    )}
                    {!storeErrors[field.key] && field.hint && (
                      <p className="m-0 text-[0.72rem] text-muted">{field.hint}</p>
                    )}
                  </div>
                ))}
              </div>

              <Separator />

              <div className="grid gap-4 sm:grid-cols-2">
                {TEXT_FIELDS.map((field) => (
                  <div key={field.key} className={`grid gap-1.5 ${field.full ? 'sm:col-span-2' : ''}`}>
                    <Label htmlFor={`store-${field.key}`} className="text-[0.7rem] font-bold uppercase tracking-[0.08em] text-muted">
                      {field.label}
                    </Label>
                    <Input
                      id={`store-${field.key}`}
                      type={field.type}
                      maxLength={field.maxLength}
                      value={storeFields[field.key]}
                      onChange={(event) => patchStoreField(field.key, event.target.value)}
                      disabled={!editable}
                      className="bg-subtle"
                    />
                    {storeErrors[field.key] && (
                      <p className="m-0 text-[0.75rem] font-semibold text-danger">{storeErrors[field.key]}</p>
                    )}
                  </div>
                ))}
              </div>

              {editable && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="submit" isLoading={storeSaving}>Simpan Konfigurasi</Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={storeSaving}
                    onClick={async () => {
                      setStoreNotice(null);
                      setStoreErrors({});
                      try {
                        setStoreFields(toStoreFields(await getAdminSettings()));
                      } catch (err) {
                        setError(err);
                      }
                    }}
                  >
                    Muat Ulang Nilai
                  </Button>
                </div>
              )}
            </form>
          </section>
        </div>
      )}
    </AdminShell>
  );
}
