import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Check, Clock3, MailCheck, RefreshCw } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout.jsx';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getAuth } from '@/lib/session.js';
import { isAdmin, resendVerification, verifyEmail } from '@/lib/auth.js';

const OTP_LENGTH = 6;

function mmss(total) {
  const safe = Math.max(0, total);
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const auth = getAuth();

  const initialEmail = searchParams.get('email') || auth?.email || '';
  const [email, setEmail] = useState(initialEmail);
  const [digits, setDigits] = useState(Array(OTP_LENGTH).fill(''));
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(location.state?.notice || null);
  const [emailSent, setEmailSent] = useState(location.state?.emailSent !== false);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [done, setDone] = useState(!!auth?.email_verified_at);
  const [locked, setLocked] = useState(false);
  const [resendIn, setResendIn] = useState(60);
  const [expiresIn, setExpiresIn] = useState(600);
  const refs = useRef([]);
  const from = location.state?.from || null;

  const code = useMemo(() => digits.join(''), [digits]);
  const expired = expiresIn <= 0;

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const timer = window.setInterval(() => setResendIn((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [resendIn]);

  useEffect(() => {
    if (expiresIn <= 0) return undefined;
    const timer = window.setInterval(() => setExpiresIn((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [expiresIn]);

  const setDigit = (index, raw) => {
    const value = String(raw).replace(/\D/g, '').slice(-1);
    setDigits((current) => {
      const next = [...current];
      next[index] = value;
      return next;
    });
    setError(null);
    if (value && index < OTP_LENGTH - 1) refs.current[index + 1]?.focus();
  };

  const onKeyDown = (index, event) => {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      refs.current[index - 1]?.focus();
    }
    if (event.key === 'ArrowLeft' && index > 0) refs.current[index - 1]?.focus();
    if (event.key === 'ArrowRight' && index < OTP_LENGTH - 1) refs.current[index + 1]?.focus();
  };

  const onPaste = (event) => {
    const text = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!text) return;
    event.preventDefault();
    const next = Array(OTP_LENGTH).fill('');
    text.split('').forEach((character, index) => {
      next[index] = character;
    });
    setDigits(next);
    setError(null);
    refs.current[Math.min(text.length, OTP_LENGTH - 1)]?.focus();
  };

  const submit = async (event) => {
    event?.preventDefault?.();
    if (busy || done) return;
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError(new Error('Email tidak valid.'));
      return;
    }
    if (expired) {
      setError(new Error('Kode sudah kedaluwarsa. Kirim ulang kode baru.'));
      return;
    }
    if (locked) {
      setError(new Error('Terlalu banyak percobaan. Kirim ulang kode setelah cooldown.'));
      return;
    }
    if (code.length !== OTP_LENGTH) {
      setError(new Error('Masukkan 6 digit kode verifikasi.'));
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const res = await verifyEmail({ email, otp: code });
      if (auth?.token) {
        navigate('/lengkapi-profil', {
          replace: true,
          state: { verified: true, message: res.message || 'Email berhasil diverifikasi.', next: from },
        });
        return;
      }
      setDone(true);
      setNotice(res.message || 'Email berhasil diverifikasi.');
    } catch (err) {
      setError(err);
      if (err.status === 429) {
        setLocked(true);
        setResendIn(Number(err.payload?.retry_after) || 60);
      }
      setDigits(Array(OTP_LENGTH).fill(''));
      refs.current[0]?.focus();
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (resending || resendIn > 0) return;
    if (!auth?.token) {
      setError(new Error('Sesi login tidak ditemukan. Masuk dulu untuk mengirim ulang kode.'));
      return;
    }
    setResending(true);
    setError(null);
    try {
      const res = await resendVerification();
      const sent = res.data?.email_sent !== false;
      setEmailSent(sent);
      setNotice(res.message || 'Kode verifikasi baru sudah dikirim.');
      setExpiresIn(600);
      // Gagal kirim tidak kena cooldown di server, jadi tombol boleh langsung dipakai.
      setResendIn(sent ? 60 : 0);
      setLocked(false);
      setDigits(Array(OTP_LENGTH).fill(''));
      refs.current[0]?.focus();
    } catch (err) {
      setError(err);
      if (err.status === 429) setResendIn(Number(err.payload?.retry_after) || 60);
    } finally {
      setResending(false);
    }
  };

  if (done) {
    return (
      <AuthLayout
        title="Email terverifikasi"
        subtitle="Akun kamu sudah aktif. Sekarang bisa checkout dan menyimpan pesanan."
        footer={
          <Link to={isAdmin(auth) ? '/admin' : '/'} className="inline-flex min-h-9 items-center py-1 font-bold text-primary no-underline hover:underline">
            {isAdmin(auth) ? 'Buka Dashboard Admin' : 'Mulai Belanja'}
          </Link>
        }
      >
        <div className="grid gap-4">
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-success/30 bg-success/10 px-4 py-8 text-center">
            <Check className="size-9 text-success" />
            <p className="m-0 text-[1rem] font-extrabold text-ink">Verifikasi selesai</p>
            <p className="m-0 max-w-[320px] text-[0.83rem] text-secondary">
              {notice || 'Email kamu berhasil diverifikasi.'}
            </p>
          </div>
          {auth?.token && (
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => navigate('/lengkapi-profil', { state: { next: from } })} variant="outline">Lengkapi Profil</Button>
              <Button onClick={() => navigate(from || (isAdmin(auth) ? '/admin' : '/'))}>
                {from ? 'Lanjutkan ke Checkout' : (isAdmin(auth) ? 'Ke Dashboard' : 'Ke Beranda')}
              </Button>
            </div>
          )}
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Masukkan Kode OTP"
      subtitle={`Kode 6 digit dikirim ke ${email || 'email kamu'}.`}
      footer={
        <button
          type="button"
          onClick={resend}
          disabled={resending || resendIn > 0 || !auth?.token}
          className="inline-flex min-h-9 items-center gap-1 bg-transparent px-1 py-1 text-[0.82rem] font-semibold text-secondary underline underline-offset-2 disabled:cursor-not-allowed disabled:text-muted"
        >
          <RefreshCw className={`size-3.5 ${resending ? 'animate-spin' : ''}`} />
          {resendIn > 0 ? `Kirim ulang kode OTP (${resendIn}s)` : 'Kirim ulang kode OTP'}
        </button>
      }
    >
      <div className="grid gap-4">
        {!emailSent && (
          <Alert variant="warning">
            <AlertTriangle />
            <AlertTitle>Email belum terkirim</AlertTitle>
            <AlertDescription>
              {notice || 'Kode verifikasi sudah dibuat, tetapi email gagal dikirim. Coba kirim ulang kode OTP di bawah.'}
            </AlertDescription>
          </Alert>
        )}

        {notice && emailSent && (
          <Alert variant="success">
            <MailCheck />
            <AlertTitle>Kode terkirim</AlertTitle>
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}

        {error && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>Verifikasi gagal</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}

        {!initialEmail && (
          <div className="grid gap-1.5">
            <Label htmlFor="verify-email">Email</Label>
            <Input id="verify-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
        )}

        <form onSubmit={submit} className="grid gap-3">
          <div className="flex justify-between gap-1.5" onPaste={onPaste}>
            {digits.map((digit, index) => (
              <Input
                key={index}
                ref={(element) => { refs.current[index] = element; }}
                value={digit}
                onChange={(event) => setDigit(index, event.target.value)}
                onKeyDown={(event) => onKeyDown(index, event)}
                inputMode="numeric"
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                aria-label={`Digit ${index + 1}`}
                maxLength={1}
                disabled={busy || locked}
                className="h-12 w-full min-w-0 px-0 text-center text-[1.15rem] font-extrabold tabular-nums"
              />
            ))}
          </div>

          <div className="flex justify-center text-[0.76rem] text-muted">
            <span className="inline-flex items-center gap-1">
              <Clock3 className="size-3.5" /> Kode berlaku {mmss(expiresIn)}
            </span>
          </div>

          {locked && (
            <p className="m-0 text-center text-[0.76rem] font-semibold text-danger">
              Terlalu banyak percobaan. Kirim ulang kode setelah cooldown untuk mencoba lagi.
            </p>
          )}

          <Button type="submit" size="lg" isLoading={busy} disabled={locked || expired} className="w-full rounded-full bg-accent text-surface hover:bg-accent/90">
            Masukkan Kode
          </Button>
        </form>

        {!auth?.token && (
          <p className="m-0 text-center text-[0.75rem] text-muted">
            Sesi login habis? <Link to="/login" className="font-semibold text-primary no-underline">Masuk</Link> lalu buka halaman ini lagi.
          </p>
        )}
      </div>
    </AuthLayout>
  );
}
