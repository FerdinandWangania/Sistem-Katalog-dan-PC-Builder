import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, LogIn, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { getAuth } from '../lib/session.js';
import { loginBuyer } from '../lib/auth.js';

const DEMO_BUYERS = [
  { name: 'Budi Santoso', identifier: 'budi@mail.com', password: 'password123' },
  { name: 'Siti Rahayu', identifier: 'siti@mail.com', password: 'password123' },
];

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);

  if (getAuth()) {
    return <Navigate to={location.state?.from || '/'} replace />;
  }

  const fillDemo = (account) => {
    setIdentifier(account.identifier);
    setPassword(account.password);
    setError(null);
    setDemoOpen(false);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);

    try {
      await loginBuyer(identifier, password);
      navigate(location.state?.from || '/', { replace: true });
      window.location.reload();
    } catch (err) {
      if (err.status === 401) setError('Email/username atau password salah.');
      else if (err.status === 422) setError(err.fields ? Object.values(err.fields).flat().join(' ') : err.message || 'Data tidak valid.');
      else if (err.status === 429) setError('Terlalu banyak percobaan. Coba lagi sebentar.');
      else if (err.status === 403) setError(err.message || 'Akun belum bisa dipakai untuk belanja.');
      else setError(err.message || 'Gagal masuk. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-[420px]">
        <Link to="/" className="inline-flex items-center gap-1.5 text-[0.82rem] text-secondary no-underline font-semibold mb-4">
          <ArrowLeft className="w-4 h-4" /> Kembali ke toko
        </Link>

        <div className="bg-surface border border-border rounded-3xl px-6 py-7 shadow-[0_20px_60px_-40px_rgba(23,20,39,0.5)]">
          <div className="flex items-center gap-2 mb-1">
            <LogIn className="w-5 h-5 text-primary" />
            <h1 className="m-0 text-[1.35rem] font-extrabold">Masuk</h1>
          </div>
          <p className="mt-1 mb-5 text-[0.85rem] text-secondary">
            Masuk untuk checkout, lacak pesanan, dan simpan alamat. Admin lewat halaman khusus.
          </p>

          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={submit} className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="login-identifier">Email atau username</Label>
              <Input
                id="login-identifier"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="budi@mail.com"
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="login-password">Password</Label>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            <Button type="submit" size="lg" isLoading={busy} className="mt-1 w-full">
              Masuk
            </Button>
          </form>

          <p className="mt-4 text-center text-[0.82rem] text-secondary">
            Belum punya akun?{' '}
            <Link to="/daftar" className="font-bold text-primary no-underline">
              Daftar
            </Link>
          </p>

          <div className="mt-4 border-t border-border pt-4">
            <button
              type="button"
              aria-expanded={demoOpen}
              onClick={() => setDemoOpen((open) => !open)}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border bg-subtle px-4 py-3 text-left text-[0.9rem] font-bold text-ink transition hover:border-primary/50"
            >
              <span>
                Akun demo pembeli
                <span className="block text-[0.72rem] font-normal text-muted">
                  Klik untuk mengisi otomatis
                </span>
              </span>
              {demoOpen ? <X className="size-4 shrink-0 text-secondary" /> : <Plus className="size-4 shrink-0 text-secondary" />}
            </button>

            {demoOpen && (
              <div className="mt-2 overflow-hidden rounded-2xl border border-border">
                {DEMO_BUYERS.map((account, index) => (
                  <div
                    key={account.identifier}
                    className={`flex items-stretch gap-2 px-3 py-2.5 ${index > 0 ? 'border-t border-border' : ''}`}
                  >
                    <div className="min-w-0 flex-1 px-1 py-0.5">
                      <span className="text-[0.85rem] font-extrabold text-ink">{account.name}</span>
                      <span className="mt-0.5 block truncate text-[0.8rem] font-semibold text-secondary">{account.identifier}</span>
                      <span className="mt-0.5 block text-[0.72rem] text-muted">
                        Password: <code className="font-mono text-[0.75rem] text-ink">{account.password}</code>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => fillDemo(account)}
                      aria-label={`Isi akun ${account.name}`}
                      className="inline-flex shrink-0 items-center gap-1 self-center rounded-full border border-border bg-surface px-2.5 py-1 text-[0.72rem] font-bold text-secondary transition hover:border-primary/50 hover:text-primary"
                    >
                      <ArrowRight className="size-3.5" /> Salin
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <p className="mt-4 text-center text-[0.75rem] text-muted">
          Lupa password? Hubungi admin toko untuk reset.
        </p>
      </div>
    </div>
  );
}
