import { Link, useLocation } from 'react-router-dom';
import { Cpu, House, LayoutGrid, User } from 'lucide-react';
import { getAuth } from '../lib/session.js';

// Mobile-only bottom nav (mobile-only via `hidden max-md:flex`).
// Dirender di Shell agar semua halaman memilikinya tanpa duplikasi.
export function MobileBottomNav() {
  const { pathname } = useLocation();
  const auth = getAuth();
  const accountTo = auth?.token ? '/profil' : '/login';
  // Semua menu navbar pindah ke bawah, kecuali keranjang (tetap di atas).
  const items = [
    { to: '/', label: 'Beranda', icon: House },
    { to: '/katalog', label: 'Katalog', icon: LayoutGrid },
    { to: '/builder', label: 'Builder', icon: Cpu },
    { to: accountTo, label: auth?.token ? 'Profil' : 'Akun', icon: User },
  ];
  const isActive = (to) => (to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`));
  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed bottom-0 left-0 right-0 z-[60] hidden border-t border-border bg-surface px-2 pt-[0.35rem] pb-[calc(0.35rem+env(safe-area-inset-bottom))] max-md:flex"
    >
      {items.map((it) => {
        const active = isActive(it.to);
        return (
          <Link
            key={it.to}
            to={it.to}
            aria-current={active ? 'page' : undefined}
            className={`flex min-h-12 flex-1 flex-col items-center justify-center gap-[0.15rem] rounded-xl no-underline text-[0.7rem] font-semibold transition-colors ${
              active ? 'text-primary' : 'text-muted'
            }`}
          >
            <it.icon className={active ? 'h-5 w-5' : 'h-5 w-5'} strokeWidth={active ? 2.2 : 1.8} />
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
