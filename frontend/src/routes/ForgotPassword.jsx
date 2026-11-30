import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Mail, Send } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout.jsx';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { forgotPassword } from '@/lib/auth.js';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError(new Error('Masukkan email yang valid.'));
      return;
    }
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await forgotPassword(email.trim());
      setResult(res);
    } catch (err) {
      if (err.status === 429) setError(new Error('Terlalu banyak permintaan. Coba lagi dalam 1 menit.'));
      else setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Lupa password"
      subtitle="Masukkan email akun. Kami akan mengirim tautan untuk membuat password baru."
      footer={
        <>
          Ingat password?{' '}
          <Link to="/login" className="font-bold text-primary no-underline">Kembali masuk</Link>
        </>
      }
    >
      <div className="grid gap-4">
        {error && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>Permintaan gagal</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}

        {result && (
          <Alert variant="success">
            <Mail />
            <AlertTitle>Cek email kamu</AlertTitle>
            <AlertDescription>
              <p className="m-0">{result.message}</p>
              {result.resetToken && (
                <Link
                  to={`/reset-password?email=${encodeURIComponent(email.trim())}&token=${encodeURIComponent(result.resetToken)}`}
                  className="mt-1 inline-block font-bold text-primary"
                >
                  Mode dev: buka halaman reset
                </Link>
              )}
            </AlertDescription>
          </Alert>
        )}

        <form onSubmit={submit} className="grid gap-3.5">
          <div className="grid gap-1.5">
            <Label htmlFor="forgot-email">Email</Label>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => { setEmail(event.target.value); setError(null); }}
              placeholder="nama@contoh.id"
            />
          </div>
          <Button type="submit" size="lg" isLoading={busy} className="w-full rounded-full bg-accent text-ink hover:bg-accent/90">
            <Send className="size-4" /> Kirim Tautan Reset
          </Button>
        </form>
      </div>
    </AuthLayout>
  );
}

