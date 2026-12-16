import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout.jsx';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getAuth } from '@/lib/session.js';
import { updateMe } from '@/lib/auth.js';
import { phoneError } from '@/lib/validation.js';

export default function CompleteProfile() {
  const auth = getAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState(auth?.name || '');
  const [phone, setPhone] = useState(auth?.phone || '');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (!auth?.token) {
    return <Navigate to="/login" replace state={{ from: '/lengkapi-profil' }} />;
  }

  if (auth.must_change_password) {
    return <Navigate to="/ganti-password" replace />;
  }

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const nextErrors = {};
    if (!name.trim()) nextErrors.name = 'Nama lengkap wajib diisi.';
    const phoneIssue = phoneError(phone);
    if (phoneIssue) nextErrors.phone = phoneIssue;
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setBusy(true);
    setError(null);
    try {
      await updateMe({ name: name.trim(), phone: phone.trim() || null });
      navigate(location.state?.next || '/', { replace: true });
    } catch (err) {
      if (err.fields) setErrors(err.fields);
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Lengkapi Data Diri"
      subtitle="Lengkapi profil agar pesanan tercatat atas namamu"
    >
      <div className="grid gap-4">
        {location.state?.verified && (
          <p className="m-0 rounded-xl border border-success/30 bg-success/10 px-3 py-2 text-center text-[0.8rem] font-semibold text-success">
            Email berhasil diverifikasi.
          </p>
        )}
        {error && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>Data belum bisa disimpan</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={submit} className="grid gap-3.5">
          <div className="grid gap-1.5">
            <Label htmlFor="complete-name">Nama Lengkap</Label>
            <Input id="complete-name" value={name} onChange={(event) => { setName(event.target.value); setErrors((current) => ({ ...current, name: null })); }} autoComplete="name" className="bg-subtle" />
            {errors.name && <p className="m-0 text-[0.75rem] font-semibold text-danger">{errors.name}</p>}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="complete-phone">No. HP</Label>
            <Input id="complete-phone" value={phone} onChange={(event) => { setPhone(event.target.value); setErrors((current) => ({ ...current, phone: null })); }} inputMode="tel" autoComplete="tel" placeholder="+62 8xx-xxxx-xxxx" className="bg-subtle" />
            {errors.phone && <p className="m-0 text-[0.75rem] font-semibold text-danger">{errors.phone}</p>}
          </div>
          <Button type="submit" size="lg" isLoading={busy} className="mt-1 w-full rounded-full bg-accent text-surface hover:bg-accent/90">
            Lanjut
          </Button>
        </form>
      </div>
    </AuthLayout>
  );
}
