import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { BrandLockup } from '../components/BrandLogo.jsx';
import { getAdmin, loginAdmin } from '../lib/admin.js';

const DEMO_ACCOUNTS = [
  {
    role: 'Superadmin',
    email: 'superadmin@pcstore.id',
    password: 'super123!',
    note: 'Akses penuh, termasuk manajemen akun.',
  },
  {
    role: 'Admin',
    email: 'admin@pcstore.id',
    password: 'admin123!',
    note: 'Produk, paket, promo, pesanan, ulasan.',
  },
  {
    role: 'Keuangan',
    email: 'keuangan@pcstore.id',
    password: 'keuangan123!',
    note: 'Laporan keuangan dan riwayat transaksi.',
  },
];

export default function LoginAdmin() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);

  if (getAdmin()) {
    return <Navigate to={location.state?.from || '/admin/produk'} replace />;
  }

  const fillDemo = (account) => {
    setEmail(account.email);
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
      const auth = await loginAdmin(email.trim(), password);
      if (auth?.must_change_password) {
        navigate('/ganti-password', { replace: true });
      } else {
        navigate(location.state?.from || '/admin/produk', { replace: true });
      }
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
    <div className="admin-shell min-h-screen bg-bg flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-[420px]">
        <Link to="/" className="inline-flex items-center gap-1.5 text-[0.82rem] text-secondary no-underline font-semibold mb-4">
          <ArrowLeft className="w-4 h-4" /> Kembali ke toko
        </Link>

        <div className="bg-surface border border-border rounded-3xl px-6 py-7 shadow-[0_20px_60px_-40px_rgba(23,20,39,0.5)]">
          <div className="mb-6 flex flex-col items-center text-center">
            <Link to="/" className="inline-flex" aria-label="BuildWise, beranda">
              <BrandLockup markClassName="h-9 w-auto text-primary" textClassName="text-[1.2rem] text-ink" />
            </Link>
            <h1 className="m-0 mt-5 text-[1.35rem] font-extrabold leading-tight text-ink">Masuk Admin</h1>
            <p className="m-0 mt-1.5 max-w-[42ch] text-[0.85rem] leading-relaxed text-secondary">
              Khusus admin, superadmin, dan keuangan. Pembeli masuk lewat halaman toko.
            </p>
          </div>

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
                placeholder="admin@pcstore.id"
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

          <div className="mt-5 border-t border-border pt-4">
            <button
              type="button"
              aria-expanded={demoOpen}
              onClick={() => setDemoOpen((open) => !open)}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border bg-subtle px-4 py-3 text-left text-[0.9rem] font-bold text-ink transition hover:border-primary/50"
            >
              <span>
                Akun demo untuk juri
                <span className="block text-[0.72rem] font-normal text-muted">
                  Klik untuk melihat akun per role
                </span>
              </span>
              {demoOpen ? <X className="size-4 shrink-0 text-secondary" /> : <Plus className="size-4 shrink-0 text-secondary" />}
            </button>

            {demoOpen && (
              <div className="mt-2 overflow-hidden rounded-2xl border border-border">
                <p className="m-0 border-b border-border bg-subtle/60 px-4 py-2 text-[0.74rem] text-muted">
                  Klik tombol Salin pada akun untuk mengisi email dan password.
                </p>
                {DEMO_ACCOUNTS.map((account, index) => (
                  <div
                    key={account.email}
                    className={`flex items-stretch gap-2 px-3 py-2.5 ${index > 0 ? 'border-t border-border' : ''}`}
                  >
                    <div className="min-w-0 flex-1 px-1 py-0.5">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-[0.85rem] font-extrabold text-ink">{account.role}</span>
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[0.65rem] font-bold text-primary">
                          Isi otomatis
                        </span>
                      </span>
                      <span className="mt-0.5 block truncate text-[0.8rem] font-semibold text-secondary">{account.email}</span>
                      <span className="mt-0.5 block text-[0.72rem] text-muted">
                        Password: <code className="font-mono text-[0.75rem] text-ink">{account.password}</code>
                      </span>
                      <span className="block text-[0.7rem] text-muted">{account.note}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => fillDemo(account)}
                      aria-label={`Isi email dan password ${account.role}`}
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
          Login admin terpisah dari akun pembeli (FR-011).
        </p>
      </div>
    </div>
  );
}
