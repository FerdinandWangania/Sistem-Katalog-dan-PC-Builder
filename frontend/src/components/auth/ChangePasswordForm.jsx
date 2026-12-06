import { useState } from 'react';
import { AlertTriangle, Check, KeyRound } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { changePassword } from '@/lib/auth.js';
import { passwordError } from '@/lib/validation.js';
import { PasswordRequirements } from '@/components/auth/PasswordRequirements.jsx';
import { getAuth } from '@/lib/session.js';

export function ChangePasswordForm({ onSuccess, onCancel, submitLabel = 'Simpan Password' }) {
  const auth = getAuth();
  const needsOldPassword = auth?.password_set !== false;

  const [oldPassword, setOldPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const nextErrors = {};
    if (needsOldPassword && !oldPassword) nextErrors.old_password = 'Password lama wajib diisi.';
    if (!password) nextErrors.password = 'Password baru wajib diisi.';
    else {
      const weak = passwordError(password);
      if (weak) nextErrors.password = weak;
    }
    if (password !== confirm) nextErrors.confirm = 'Konfirmasi password tidak sama.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setBusy(true);
    setError(null);
    setDone(false);
    try {
      await changePassword({
        ...(needsOldPassword ? { old_password: oldPassword } : {}),
        password,
      });
      setOldPassword('');
      setPassword('');
      setConfirm('');
      setDone(true);
      onSuccess?.();
    } catch (err) {
      if (err.fields) setErrors(err.fields);
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-3">
      {error && (
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertTitle>Password belum bisa diubah</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}
      {done && (
        <Alert variant="success">
          <Check />
          <AlertTitle>Password berhasil diperbarui</AlertTitle>
          <AlertDescription>Sesi kamu tetap aktif.</AlertDescription>
        </Alert>
      )}

      {needsOldPassword ? (
        <div className="grid gap-1.5">
          <Label htmlFor="old-password">Password lama</Label>
          <Input
            id="old-password"
            type="password"
            autoComplete="current-password"
            value={oldPassword}
            onChange={(event) => { setOldPassword(event.target.value); setErrors((current) => ({ ...current, old_password: null })); }}
          />
          {errors.old_password && <p className="m-0 text-[0.75rem] font-semibold text-danger">{errors.old_password}</p>}
        </div>
      ) : (
        <p className="m-0 flex items-center gap-1.5 rounded-xl border border-primary/25 bg-primary/5 px-3 py-2 text-[0.8rem] text-secondary">
          <KeyRound className="size-4 shrink-0 text-primary" />
          Akun ini belum punya password. Buat password baru tanpa mengisi password lama.
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="new-password">Password baru</Label>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => { setPassword(event.target.value); setErrors((current) => ({ ...current, password: null })); }}
          />
          {errors.password && <p className="m-0 text-[0.75rem] font-semibold text-danger">{errors.password}</p>}
          <PasswordRequirements value={password} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="confirm-password">Ulangi password</Label>
          <Input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => { setConfirm(event.target.value); setErrors((current) => ({ ...current, confirm: null })); }}
          />
          {errors.confirm && <p className="m-0 text-[0.75rem] font-semibold text-danger">{errors.confirm}</p>}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" isLoading={busy}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
            Batal
          </Button>
        )}
      </div>
    </form>
  );
}
