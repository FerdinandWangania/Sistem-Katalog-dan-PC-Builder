import { useCallback, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, Eye, EyeOff, Info } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout.jsx';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton.jsx';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getAuth } from '@/lib/session.js';
import { isAdmin as isAdminAuth, login } from '@/lib/auth.js';

function targetAfterLogin(auth, from) {
  if (auth?.must_change_password) return '/ganti-password';
  if (auth && !auth.email_verified_at) {
    return `/verifikasi-email?email=${encodeURIComponent(auth.email || '')}`;
  }
  if (from) return from;
  return isAdminAuth(auth) ? '/admin' : '/';
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const auth = getAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const finish = useCallback((nextAuth) => {
    navigate(targetAfterLogin(nextAuth, location.state?.from), { replace: true });
  }, [navigate, location.state?.from]);

  const googleError = useCallback((err) => {
    setError(err);
  }, []);

  if (auth?.token) {
    return <Navigate to={targetAfterLogin(auth, location.state?.from)} replace />;
  }

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    if (!identifier.trim() || !password) {
      setError(new Error('Email/username dan password wajib diisi.'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const nextAuth = await login(identifier, password);
      finish(nextAuth);
    } catch (err) {
      if (err.status === 401) setError(new Error('Email/username atau password salah.'));
      else if (err.status === 429) setError(new Error('Terlalu banyak percobaan masuk. Coba lagi dalam 1 menit.'));
      else setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Selamat datang di BuildWise"
      subtitle="Masuk ke akun BuildWise untuk melanjutkan."
      footer={
        <>
          Belum punya akun?{' '}
          <Link to="/daftar" state={{ from: location.state?.from }} className="inline-flex min-h-9 items-center py-1 font-bold text-primary no-underline hover:underline">
            Buat akun
          </Link>
        </>
      }
    >
      <div className="grid gap-4">
        {location.state?.info && (
          <Alert variant="info">
            <Info />
            <AlertTitle>Masuk diperlukan</AlertTitle>
            <AlertDescription>{location.state.info}</AlertDescription>
          </Alert>
        )}
        {location.state?.notice && (
          <Alert variant="success">
            <AlertTitle>Berhasil</AlertTitle>
            <AlertDescription>{location.state.notice}</AlertDescription>
          </Alert>
        )}

        {error && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>Tidak bisa masuk</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={submit} className="grid gap-3.5">
          <div className="grid gap-1.5">
            <Label htmlFor="login-identifier">Email atau username</Label>
            <Input
              id="login-identifier"
              autoComplete="username"
              value={identifier}
              onChange={(event) => { setIdentifier(event.target.value); setError(null); }}
              placeholder="nama@contoh.id"
              className="bg-subtle"
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="login-password">Kata Sandi</Label>
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(event) => { setPassword(event.target.value); setError(null); }}
                className="bg-subtle pe-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                className="absolute end-1 top-1/2 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-lg bg-transparent text-secondary transition-colors hover:bg-surface hover:text-ink"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            <div className="flex justify-end">
              <Link to="/lupa-password" className="inline-flex min-h-9 items-center py-1 text-[0.78rem] font-semibold text-secondary underline underline-offset-2 hover:text-ink">
                Lupa kata sandi?
              </Link>
            </div>
          </div>

          <Button type="submit" size="lg" isLoading={busy} className="mt-1 w-full rounded-full bg-accent text-surface hover:bg-accent/90">
            Masuk
          </Button>
        </form>

        <GoogleAuthButton onSuccess={finish} onError={googleError} />
      </div>
    </AuthLayout>
  );
}
