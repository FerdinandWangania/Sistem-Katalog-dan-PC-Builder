import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { getAuth } from '../lib/session.js';
import { registerBuyer } from '../lib/auth.js';

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', username: '', password: '', phone: '' });
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);

  if (getAuth()) {
    return <Navigate to="/" replace />;
  }

  const patch = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setInfo(null);

    try {
      const { user } = await registerBuyer(form);
      setInfo(`Registrasi berhasil. Kode verifikasi dikirim ke ${user?.email || form.email}.`);
      setTimeout(() => {
        navigate(`/verifikasi?email=${encodeURIComponent(user?.email || form.email)}`, { replace: true });
      }, 800);
    } catch (err) {
      if (err.status === 422 && err.fields) {
        setError(Object.values(err.fields).flat().join(' '));
      } else {
        setError(err.message || 'Gagal daftar. Coba lagi.');
      }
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
            <UserPlus className="w-5 h-5 text-primary" />
            <h1 className="m-0 text-[1.35rem] font-extrabold">Daftar</h1>
          </div>
          <p className="mt-1 mb-5 text-[0.85rem] text-secondary">
            Buat akun pembeli untuk checkout dan lacak pesanan.
          </p>

          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {info && (
            <Alert className="mb-4">
              <AlertDescription>{info}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={submit} className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="reg-name">Nama lengkap</Label>
              <Input id="reg-name" required value={form.name} onChange={(e) => patch('name', e.target.value)} placeholder="Nama kamu" autoComplete="name" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="reg-email">Email</Label>
              <Input id="reg-email" type="email" required value={form.email} onChange={(e) => patch('email', e.target.value)} placeholder="nama@mail.com" autoComplete="email" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="reg-username">Username <span className="font-normal text-muted">(opsional)</span></Label>
              <Input id="reg-username" value={form.username} onChange={(e) => patch('username', e.target.value)} placeholder="huruf kecil, angka, titik" autoComplete="username" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="reg-password">Password <span className="font-normal text-muted">(min. 8 karakter)</span></Label>
              <Input id="reg-password" type="password" required minLength={8} value={form.password} onChange={(e) => patch('password', e.target.value)} placeholder="••••••••" autoComplete="new-password" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="reg-phone">No. telepon <span className="font-normal text-muted">(opsional)</span></Label>
              <Input id="reg-phone" value={form.phone} onChange={(e) => patch('phone', e.target.value)} placeholder="08xxxxxxxxxx" inputMode="tel" autoComplete="tel" />
            </div>

            <Button type="submit" size="lg" isLoading={busy} className="mt-1 w-full">
              Buat Akun
            </Button>
          </form>

          <p className="mt-4 text-center text-[0.82rem] text-secondary">
            Sudah punya akun?{' '}
            <Link to="/login" className="font-bold text-primary no-underline">
              Masuk
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
