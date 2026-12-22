import { Link, Navigate, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import {
  BadgePercent,
  Boxes,
  CreditCard,
  Layers,
  LayoutDashboard,
  LogOut,
  Package,
  ReceiptText,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Star,
  Tag,
  Tags,
  Users,
  Wallet,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { LogoutConfirmModal } from '@/components/auth/LogoutConfirmModal.jsx';
import { BrandLockup } from '@/components/BrandLogo.jsx';
import { getAdmin, logoutAdmin } from '../../lib/admin.js';

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'superadmin', 'keuangan'] },
  { to: '/admin/produk', label: 'Produk', icon: Boxes, roles: ['admin', 'superadmin', 'keuangan'] },
  { to: '/admin/paket', label: 'Paket', icon: Package, roles: ['admin', 'superadmin'] },
  { to: '/admin/pesanan', label: 'Pesanan', icon: ReceiptText, roles: ['admin', 'superadmin', 'keuangan'] },
  { to: '/admin/pelanggan', label: 'Pelanggan', icon: Users, roles: ['admin', 'superadmin', 'keuangan'] },
  { to: '/admin/promo', label: 'Promo', icon: Tag, roles: ['admin', 'superadmin'] },
  { to: '/admin/promo-kode', label: 'Kode Promo', icon: BadgePercent, roles: ['admin', 'superadmin'] },
  { to: '/admin/ulasan', label: 'Ulasan', icon: Star, roles: ['admin', 'superadmin'] },
  { to: '/admin/kategori', label: 'Kategori', icon: Layers, roles: ['admin', 'superadmin'] },
  { to: '/admin/brand', label: 'Brand', icon: Tags, roles: ['admin', 'superadmin'] },
  { to: '/admin/pembayaran', label: 'Riwayat Transaksi', icon: CreditCard, roles: ['admin', 'superadmin', 'keuangan'] },
  { to: '/admin/keuangan', label: 'Keuangan', icon: Wallet, roles: ['keuangan', 'superadmin'] },
  { to: '/admin/pembelian', label: 'Pembelian', icon: ShoppingCart, roles: ['keuangan', 'superadmin'] },
  { to: '/admin/akun', label: 'Manajemen Akun', icon: ShieldCheck, roles: ['superadmin'] },
  { to: '/admin/pengaturan', label: 'Pengaturan', icon: Settings, roles: ['admin', 'superadmin', 'keuangan'] },
];

const ROLE_LABEL = {
  admin: 'Admin',
  superadmin: 'Superadmin',
  keuangan: 'Keuangan',
};

export function AdminShell({ title, description, actions, children }) {
  const admin = getAdmin();
  const location = useLocation();
  const navigate = useNavigate();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  if (!admin) {
    return <Navigate to="/login-admin" replace state={{ from: location.pathname }} />;
  }

  if (admin.must_change_password) {
    return <Navigate to="/ganti-password" replace />;
  }

  const items = NAV.filter((item) => item.roles.includes(admin.role));

  const logout = async () => {
    setLoggingOut(true);
    try {
      await logoutAdmin();
      navigate('/login-admin', { replace: true });
    } finally {
      setConfirmLogout(false);
      setLoggingOut(false);
    }
  };

  return (
    <div className="admin-shell min-h-screen bg-bg">
      <div className="mx-auto flex w-full max-w-[1500px] gap-6 px-4 py-5 max-lg:flex-col max-lg:px-3">
        <aside className="w-[240px] shrink-0 max-lg:w-full">
          <div className="rounded-3xl border border-border bg-surface p-4 max-lg:p-3">
            <Link to="/" className="flex items-center no-underline" aria-label="BuildWise, beranda">
              <BrandLockup markClassName="h-8 w-auto text-primary" />
            </Link>

            <Separator className="my-3" />

            <nav className="flex flex-col gap-1 max-lg:flex-row max-lg:flex-wrap">
              {items.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/admin'}
                  className={({ isActive }) =>
                    [
                      'flex items-center gap-2 rounded-xl px-3 py-2 text-[0.86rem] font-semibold no-underline transition max-lg:px-2.5 max-lg:py-1.5',
                      isActive
                        ? 'bg-primary text-surface'
                        : 'text-secondary hover:bg-subtle hover:text-ink',
                    ].join(' ')
                  }
                >
                  <Icon className="size-4" />
                  {label}
                </NavLink>
              ))}
            </nav>

            <Separator className="my-3" />

            <div className="flex items-center justify-between gap-2 max-lg:flex-wrap">
              <div className="min-w-0">
                <p className="m-0 truncate text-[0.85rem] font-bold text-ink">{admin.name}</p>
                <Badge variant="secondary" className="mt-1">
                  {ROLE_LABEL[admin.role] || admin.role}
                </Badge>
              </div>
              <Button variant="ghost" size="icon-sm" onClick={() => setConfirmLogout(true)} aria-label="Keluar">
                <LogOut className="size-4" />
              </Button>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="m-0 flex items-center gap-2 text-[1.45rem] font-extrabold text-ink max-md:text-[1.2rem]">
                {title}
              </h1>
              {description && <p className="mt-1 text-[0.85rem] text-secondary">{description}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </header>
          {children}
        </main>
      </div>
      <LogoutConfirmModal
        open={confirmLogout}
        busy={loggingOut}
        onClose={() => setConfirmLogout(false)}
        onConfirm={logout}
      />
    </div>
  );
}
