import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { LogOut, MapPin, ReceiptText, UserRound } from 'lucide-react';
import { Shell } from '@/components/Layout.jsx';
import { LogoutConfirmModal } from '@/components/auth/LogoutConfirmModal.jsx';
import { Separator } from '@/components/ui/separator';
import { getAuth } from '@/lib/session.js';
import { logout } from '@/lib/auth.js';

const NAV = [
  { key: 'profile', to: '/profil', label: 'Profil', icon: UserRound },
  { key: 'alamat', to: '/alamat', label: 'Daftar Alamat', icon: MapPin },
  { key: 'transaksi', to: '/pesanan', label: 'Transaksi', icon: ReceiptText },
];

function initials(name) {
  return String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

/**
 * Layout area akun pembeli: sidebar (profil, alamat, transaksi, keluar) tetap
 * tampil di semua halaman akun. Footer situs disembunyikan agar terasa seperti
 * panel aplikasi, bukan halaman publik.
 */
export function AccountLayout({ active, user, children }) {
  const navigate = useNavigate();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const auth = getAuth();
  const profile = user || auth;
  const name = profile?.name || 'Tamu';
  const email = profile?.email || (auth?.token ? '' : 'Belum masuk');
  const avatar = profile?.avatar || '';

  const signOut = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/', { replace: true });
    } finally {
      setConfirmLogout(false);
      setLoggingOut(false);
    }
  };

  return (
    <Shell hideFooter>
      <div className="mx-auto max-w-[1280px] px-6 py-8 max-md:px-4">
        <div className="grid items-start gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="rounded-[24px] border border-border bg-surface p-5 max-lg:flex max-lg:flex-col max-lg:gap-4">
            <div className="flex flex-col items-center max-lg:flex-row max-lg:items-center max-lg:gap-3">
              {avatar ? (
                <img
                  src={avatar}
                  alt={name}
                  className="size-[72px] rounded-full border border-border object-cover"
                />
              ) : (
                <div className="flex size-[72px] items-center justify-center rounded-full bg-primary text-[1.35rem] font-extrabold text-surface">
                  {initials(name)}
                </div>
              )}
              <div className="mt-2 text-center max-lg:mt-0 max-lg:text-left">
                <p className="m-0 truncate text-[0.9rem] font-extrabold text-ink">{name}</p>
                <p className="m-0 truncate text-[0.74rem] text-muted">{email}</p>
              </div>
            </div>

            <Separator className="my-4 max-lg:hidden" />

            <nav className="flex flex-col gap-1 max-lg:flex-row max-lg:flex-wrap max-lg:border-t max-lg:border-border max-lg:pt-3">
              <p className="m-0 mb-1 px-3 text-[0.68rem] font-bold uppercase tracking-[0.08em] text-muted max-lg:hidden">
                Pengaturan Akun
              </p>
              {NAV.map(({ key, to, label, icon: Icon }) => (
                <Link
                  key={key}
                  to={to}
                  aria-current={active === key ? 'page' : undefined}
                  className={[
                    'flex min-h-9 items-center gap-2.5 rounded-xl px-3 py-2 text-[0.86rem] font-semibold no-underline transition',
                    active === key ? 'bg-primary/10 text-primary' : 'text-secondary hover:bg-subtle hover:text-ink',
                  ].join(' ')}
                >
                  <Icon className="size-4" />
                  {label}
                </Link>
              ))}
              <div className="my-1 border-t border-border max-lg:hidden" />
              {auth?.token ? (
                <button
                  type="button"
                  onClick={() => setConfirmLogout(true)}
                  className="flex min-h-9 w-full items-center gap-2.5 rounded-xl border-0 bg-transparent px-3 py-2 text-start text-[0.86rem] font-semibold text-secondary transition hover:bg-subtle hover:text-ink max-lg:w-auto"
                >
                  <LogOut className="size-4" />
                  Keluar
                </button>
              ) : (
                <Link
                  to="/login"
                  className="flex min-h-9 items-center gap-2.5 rounded-xl px-3 py-2 text-[0.86rem] font-semibold text-primary no-underline transition hover:bg-subtle"
                >
                  <UserRound className="size-4" />
                  Masuk
                </Link>
              )}
            </nav>
          </aside>

          <main className="min-w-0">{children}</main>
        </div>
      </div>
      <LogoutConfirmModal
        open={confirmLogout}
        busy={loggingOut}
        onClose={() => setConfirmLogout(false)}
        onConfirm={signOut}
      />
    </Shell>
  );
}
