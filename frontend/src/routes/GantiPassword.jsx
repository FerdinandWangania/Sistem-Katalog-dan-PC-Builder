import { Navigate, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout.jsx';
import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm.jsx';
import { getAuth } from '@/lib/session.js';
import { isAdmin } from '@/lib/auth.js';

export default function GantiPassword() {
  const navigate = useNavigate();
  const auth = getAuth();

  if (!auth?.token) {
    return <Navigate to="/login" replace state={{ from: '/ganti-password' }} />;
  }

  const admin = isAdmin(auth);
  const destination = admin ? '/admin' : '/profil';

  return (
    <AuthLayout
      title={auth.must_change_password ? 'Wajib ganti password' : 'Ganti password'}
      subtitle={
        auth.must_change_password
          ? 'Akun ini memakai password sementara. Ganti password dulu sebelum memakai fitur lain.'
          : 'Gunakan password yang kuat dan tidak dipakai di layanan lain.'
      }
    >
      <div className="grid gap-4">
        {auth.must_change_password && (
          <div className="flex items-start gap-2 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3 text-[0.82rem] text-warning">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" />
            <span>Setelah password diganti, semua fitur {admin ? 'admin' : 'akun'} langsung aktif kembali.</span>
          </div>
        )}
        <ChangePasswordForm
          submitLabel="Ganti Password"
          onSuccess={() => {
            window.setTimeout(() => navigate(destination, { replace: true }), 700);
          }}
        />
      </div>
    </AuthLayout>
  );
}
