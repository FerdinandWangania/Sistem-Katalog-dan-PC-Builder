import { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout.jsx';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton.jsx';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { isAdmin, loginWithGoogle, register, suggestUsername } from '@/lib/auth.js';
import { passwordError } from '@/lib/validation.js';
import { PasswordRequirements } from '@/components/auth/PasswordRequirements.jsx';

const EMPTY = { email: '', password: '', confirm: '' };

function nameFromEmail(email) {
  const local = email.split('@')[0] || 'Pengguna';
  return local
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase())
    .trim() || 'Pengguna BuildWise';
}

// Backend masih memakai unique sparse index pada username yang menolak
// beberapa dokumen tanpa username. FE-09 selalu mengirim username otomatis.

export default function Register() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || null;
  const [fields, setFields] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const finishGoogle = useCallback((nextAuth) => {
    navigate(nextAuth?.must_change_password ? '/ganti-password' : (from || (isAdmin(nextAuth) ? '/admin' : '/')), { replace: true });
  }, [navigate, from]);

  const googleError = useCallback((err) => setError(err), []);

  const setField = (key, value) => {
    setFields((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: null }));
    setError(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;

    const nextErrors = {};
    if (!/^\S+@\S+\.\S+$/.test(fields.email.trim())) nextErrors.email = 'Email tidak valid.';
    const weak = passwordError(fields.password);
    if (weak) nextErrors.password = weak;
    if (fields.password !== fields.confirm) nextErrors.confirm = 'Konfirmasi password tidak sama.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setBusy(true);
    setError(null);
    try {
      const result = await register({
        name: nameFromEmail(fields.email.trim()),
        email: fields.email.trim(),
        username: suggestUsername(fields.email.trim()),
        password: fields.password,
      });
      navigate(`/verifikasi-email?email=${encodeURIComponent(fields.email.trim())}`, {
        replace: true,
        state: { emailSent: result.emailSent, notice: result.message, from },
      });
    } catch (err) {
      if (err.fields) setErrors(err.fields);
      if (err.status === 429) setError(new Error('Terlalu banyak percobaan. Coba lagi sebentar lagi.'));
      else setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Selamat datang di BuildWise"
      subtitle="Buat akun BuildWise — verifikasi lewat kode email."
      footer={
        <>
          Sudah punya akun?{' '}
          <Link to="/login" state={{ from }} className="inline-flex min-h-9 items-center py-1 font-bold text-primary no-underline hover:underline">
            Masuk
          </Link>
        </>
      }
    >
      <div className="grid gap-4">
        {error && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>Pendaftaran belum berhasil</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={submit} className="grid gap-3.5">
          <div className="grid gap-1.5">
            <Label htmlFor="register-email">Email</Label>
            <Input id="register-email" type="email" value={fields.email} onChange={(event) => setField('email', event.target.value)} autoComplete="email" placeholder="nama@contoh.id" className="bg-subtle" />
            {errors.email && <p className="m-0 text-[0.75rem] font-semibold text-danger">{errors.email}</p>}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="register-password">Kata Sandi</Label>
            <Input id="register-password" type="password" value={fields.password} onChange={(event) => setField('password', event.target.value)} autoComplete="new-password" className="bg-subtle" />
            {errors.password && <p className="m-0 text-[0.75rem] font-semibold text-danger">{errors.password}</p>}
            <PasswordRequirements value={fields.password} />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="register-confirm">Konfirmasi Kata Sandi</Label>
            <Input id="register-confirm" type="password" value={fields.confirm} onChange={(event) => setField('confirm', event.target.value)} autoComplete="new-password" className="bg-subtle" />
            {errors.confirm && <p className="m-0 text-[0.75rem] font-semibold text-danger">{errors.confirm}</p>}
          </div>

          <Button type="submit" size="lg" isLoading={busy} className="mt-1 w-full rounded-full bg-accent text-surface hover:bg-accent/90">
            Buat Akun
          </Button>
        </form>

        <GoogleAuthButton onSuccess={finishGoogle} onError={googleError} />
      </div>
    </AuthLayout>
  );
}
