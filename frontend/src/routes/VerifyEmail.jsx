import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { getAuth } from '../lib/session.js';
import { resendVerification, verifyEmailOtp } from '../lib/auth.js';

export default function VerifyEmail() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const auth = getAuth();

  const [email, setEmail] = useState(params.get('email') || auth?.email || '');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState(null);
  const [info, setInfo] = useState('Kode 6 digit dikirim ke email saat daftar. Berlaku 10 menit.');
  const [busy, setBusy] = useState(false);
  const [resendBusy, setResendBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    if (!/^[0-9]{6}$/.test(otp.trim())) {
      setError('Kode OTP harus 6 digit angka.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await verifyEmailOtp(email, otp);
      setInfo('Email berhasil diverifikasi! Mengalihkan…');
      setTimeout(() => {
        navigate(location.state?.from || '/', { replace: true });
        window.location.reload();
      }, 800);
    } catch (err) {
      if (err.status === 422) setError(err.fields ? Object.values(err.fields).flat().join(' ') : err.message || 'Kode tidak valid.');
      else if (err.status === 429) setError(err.message || 'Terlalu banyak percobaan. Coba lagi nanti.');
      else setError(err.message || 'Gagal verifikasi. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (resendBusy || cooldown > 0) return;
    if (!auth) {
      setError('Masuk dulu sebelum minta kode baru.');
      return;
    }
    setResendBusy(true);
    setError(null);
    try {
      await resendVerification();
      setInfo('Kode baru dikirim ke email. Berlaku 10 menit.');
      setCooldown(60);
    } catch (err) {
      if (err.status === 429) {
        const wait = Number(err.payload?.retry_after) || 60;
        setCooldown(wait);
        setError(err.message || `Tunggu ${wait} detik sebelum mengirim ulang.`);
      } else {
        setError(err.message || 'Gagal mengirim ulang kode.');
      }
    } finally {
      setResendBusy(false);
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
            <MailCheck className="w-5 h-5 text-primary" />
            <h1 className="m-0 text-[1.35rem] font-extrabold">Verifikasi Email</h1>
          </div>
          <p className="mt-1 mb-5 text-[0.85rem] text-secondary">
            Masukkan kode 6 digit yang dikirim ke email kamu. Wajib sebelum checkout pertama.
          </p>

          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {info && !error && (
            <Alert className="mb-4">
              <AlertDescription>{info}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={submit} className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="verify-email">Email</Label>
              <Input
                id="verify-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@mail.com"
                autoComplete="email"
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="verify-otp">Kode OTP</Label>
              <Input
                id="verify-otp"
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                placeholder="••••••"
                inputMode="numeric"
                autoComplete="one-time-code"
                className="text-center text-[1.4rem] font-extrabold tracking-[0.5em]"
              />
            </div>

            <Button type="submit" size="lg" isLoading={busy} className="mt-1 w-full">
              Verifikasi
            </Button>
          </form>

          <button
            type="button"
            onClick={resend}
            disabled={resendBusy || cooldown > 0}
            className="mt-3 w-full bg-transparent border-0 text-primary text-[0.82rem] font-bold cursor-pointer disabled:text-muted disabled:cursor-default"
          >
            {cooldown > 0 ? `Kirim ulang dalam ${cooldown} detik` : resendBusy ? 'Mengirim…' : 'Kirim ulang kode'}
          </button>
          {!auth && (
            <p className="mt-2 text-center text-[0.75rem] text-muted">
              Kirim ulang butuh login. <Link to="/login" className="font-bold text-primary no-underline">Masuk</Link> dulu bila kode kedaluwarsa.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
