import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { getAdmin, loginAdmin } from '../lib/admin.js';

export default function LoginAdmin() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (getAdmin()) {
    return <Navigate to={location.state?.from || '/admin/produk'} replace />;
  }

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);

    try {
      await loginAdmin(email.trim(), password);
      navigate(location.state?.from || '/admin/produk', { replace: true });
    } catch (err) {
      if (err.status === 401) setError('Email atau password salah.');
      else if (err.status === 403) setError(err.message || 'Akun ini tidak punya akses admin.');
      else if (err.status === 429) setError('Terlalu banyak percobaan. Coba lagi dalam 1 menit.');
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
            <ShieldCheck className="w-5 h-5 text-primary" />
            <h1 className="m-0 text-[1.35rem] font-extrabold">Masuk Admin</h1>
          </div>
          <p className="mt-1 mb-5 text-[0.85rem] text-secondary">
            Khusus admin, superadmin, dan keuangan. Pembeli masuk lewat halaman toko.
          </p>

          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={submit} className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="admin-email">Email</Label>
              <Input
                id="admin-email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@buildwise.test"
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="admin-password">Password</Label>
              <Input
                id="admin-password"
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
        </div>

        <p className="mt-4 text-center text-[0.75rem] text-muted">
          Login admin terpisah dari akun pembeli (FR-011).
        </p>
      </div>
    </div>
  );
}
