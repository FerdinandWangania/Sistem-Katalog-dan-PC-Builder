import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, KeyRound } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout.jsx';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { resetPassword } from '@/lib/auth.js';
import { passwordError } from '@/lib/validation.js';
import { PasswordRequirements } from '@/components/auth/PasswordRequirements.jsx';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [token, setToken] = useState(searchParams.get('token') || '');
  const hasToken = Boolean(searchParams.get('token'));
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const nextErrors = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) nextErrors.email = 'Email tidak valid.';
    if (!token.trim()) nextErrors.token = 'Token reset wajib diisi.';
    const weak = passwordError(password);
    if (weak) nextErrors.password = weak;
    if (password !== confirm) nextErrors.confirm = 'Konfirmasi password tidak sama.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setBusy(true);
    setError(null);
    try {
      await resetPassword({ email: email.trim(), token: token.trim(), password });
      navigate('/login', {
        replace: true,
        state: { notice: 'Password berhasil direset. Silakan masuk dengan password baru.' },
      });
    } catch (err) {
      if (err.fields) setErrors(err.fields);
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Buat password baru"
      subtitle={hasToken ? 'Tautan reset terverifikasi. Tentukan password barumu.' : 'Tempel token reset dari email, lalu tentukan password baru.'}
      footer={
        <>
          Sudah reset?{' '}
          <Link to="/login" className="inline-flex min-h-9 items-center py-1 font-bold text-primary no-underline hover:underline">
            Masuk
          </Link>
        </>
      }
    >
      <div className="grid gap-4">
        {error && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>Reset password gagal</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={submit} className="grid gap-3.5">
          <div className="grid gap-1.5">
            <Label htmlFor="reset-email">Email</Label>
            <Input id="reset-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" />
            {errors.email && <p className="m-0 text-[0.75rem] font-semibold text-danger">{errors.email}</p>}
          </div>
          {!hasToken && (
            <div className="grid gap-1.5">
              <Label htmlFor="reset-token">Token reset</Label>
              <Input id="reset-token" value={token} onChange={(event) => setToken(event.target.value)} autoComplete="off" />
              {errors.token && <p className="m-0 text-[0.75rem] font-semibold text-danger">{errors.token}</p>}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="reset-password">Password baru</Label>
              <Input id="reset-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" />
              {errors.password && <p className="m-0 text-[0.75rem] font-semibold text-danger">{errors.password}</p>}
              <PasswordRequirements value={password} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="reset-confirm">Ulangi password</Label>
              <Input id="reset-confirm" type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" />
              {errors.confirm && <p className="m-0 text-[0.75rem] font-semibold text-danger">{errors.confirm}</p>}
            </div>
          </div>
          <Button type="submit" size="lg" isLoading={busy} className="w-full rounded-full bg-accent text-surface hover:bg-accent/90">
            <KeyRound className="size-4" /> Simpan Password Baru
          </Button>
        </form>
      </div>
    </AuthLayout>
  );
}
