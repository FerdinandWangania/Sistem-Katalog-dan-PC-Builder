import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { LogOut, ShoppingCart, UserRound } from 'lucide-react';
import { btnClasses } from './Button.jsx';
import { SearchBar } from './SearchBar.jsx';
import { LogoutConfirmModal } from './auth/LogoutConfirmModal.jsx';
import { MobileBottomNav } from './MobileBottomNav.jsx';
import { useCartCount } from '../lib/cart.js';
import { getAuth } from '../lib/session.js';
import { isAdmin, logout } from '../lib/auth.js';
import { DEFAULT_STORE_SETTINGS } from '../lib/settings.js';

export function Navbar() {
  const cartCount = useCartCount();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const auth = getAuth();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [homeQuery, setHomeQuery] = useState('');
  const onHome = pathname === '/';
  const submitHomeSearch = (value) => {
    const q = (value ?? homeQuery).trim();
    if (!q) return;
    navigate(`/katalog?q=${encodeURIComponent(q)}`);
  };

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
    <>
    <nav className="flex items-center justify-between gap-4 px-6 py-2.5 bg-surface text-ink border-b border-border sticky top-0 z-50">
      <Link to="/" className="inline-flex min-h-11 items-center gap-[0.4rem] font-black tracking-[0.1em] no-underline">
        <span className="bg-ink text-surface rounded-md px-[0.3rem] text-[0.9em]">✕</span> BUILDWISE
      </Link>
      <div className="hidden md:flex gap-5">
        <Link to="/" className="inline-flex min-h-11 items-center no-underline font-semibold text-ink">
          Beranda
        </Link>
        <Link to="/katalog" className="inline-flex min-h-11 items-center no-underline font-semibold text-ink">
          Katalog
        </Link>
      </div>
      {onHome && (
        <div className="hidden min-w-0 flex-1 justify-center lg:flex">
          <SearchBar
            value={homeQuery}
            onChange={setHomeQuery}
            onSubmit={submitHomeSearch}
            placeholder="komponen, merek, atau kategori…"
            className="w-full max-w-[420px]"
            recent={[]}
          />
        </div>
      )}
      <div className="flex gap-[0.6rem] items-center">
        <Link
          to="/keranjang"
          className="relative inline-flex size-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-subtle"
          aria-label="Keranjang"
        >
          <ShoppingCart className="w-5 h-5" />
          {cartCount > 0 && (
            <span className="absolute -top-2 -right-2 bg-danger text-surface text-[0.65rem] font-bold rounded-full min-w-[1.1rem] h-[1.1rem] px-1 inline-flex items-center justify-center">
              {cartCount > 99 ? '99+' : cartCount}
            </span>
          )}
        </Link>
        <span className="hidden md:flex md:items-center md:gap-[0.6rem]">
          <Link to="/builder" className={btnClasses('primary', 'sm')}>
            PC Builder
          </Link>
          {auth?.token ? (
            <>
              {isAdmin(auth) && (
                <Link to="/admin" className={btnClasses('secondary', 'sm')}>
                  Admin
                </Link>
              )}
              <Link to="/profil" className={btnClasses('cta', 'sm')}>
                <UserRound className="w-3.5 h-3.5" /> Profil
              </Link>
              <button type="button" onClick={() => setConfirmLogout(true)} className={btnClasses('secondary', 'sm', 'min-w-11')} aria-label="Keluar">
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <Link to="/login" className={btnClasses('primary', 'sm')}>
              Masuk
            </Link>
          )}
        </span>
      </div>
    </nav>
    <LogoutConfirmModal
      open={confirmLogout}
      busy={loggingOut}
      onClose={() => setConfirmLogout(false)}
      onConfirm={signOut}
    />
    </>
  );
}

const FOOTER_COLUMNS = [
  {
    title: 'Belanja',
    links: [
      { label: 'Katalog', to: '/katalog' },
      { label: 'PC Builder', to: '/builder' },
      { label: 'Paket Rakitan', to: '/paket' },
      { label: 'Promo Spesial', to: '/promo' },
    ],
  },
  {
    title: 'Akun',
    links: [
      { label: 'Keranjang', to: '/keranjang' },
      { label: 'Pesanan Saya', to: '/pesanan' },
      { label: 'Alamat Saya', to: '/alamat' },
      { label: 'Profil', to: '/profil' },
    ],
  },
  {
    title: 'Kontak',
    links: [
      { label: DEFAULT_STORE_SETTINGS.store_email, href: `mailto:${DEFAULT_STORE_SETTINGS.store_email}` },
      { label: DEFAULT_STORE_SETTINGS.store_phone, href: `tel:${DEFAULT_STORE_SETTINGS.store_phone.replace(/[^\d+]/g, '')}` },
      { label: DEFAULT_STORE_SETTINGS.store_address },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-14 border-t border-border bg-bg max-md:mt-10">
      <div className="mx-auto max-w-[1200px] px-6 max-md:px-4">
        <div className="grid grid-cols-1 gap-x-8 gap-y-8 py-10 sm:grid-cols-3 max-md:py-8">
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
              <h2 className="m-0 text-[0.8rem] font-extrabold tracking-[0.02em] text-ink">{column.title}</h2>
              <ul className="m-0 mt-3 grid list-none gap-1.5 p-0">
                {column.links.map((item) => (
                  <li key={item.label}>
                    {item.to ? (
                      <Link
                        to={item.to}
                        className="inline-flex min-h-11 min-w-11 items-center py-1 text-[0.82rem] text-secondary no-underline transition-colors hover:text-ink"
                      >
                        {item.label}
                      </Link>
                    ) : item.href ? (
                      <a
                        href={item.href}
                        className="inline-flex min-h-11 min-w-11 items-center py-1 text-[0.82rem] text-secondary no-underline transition-colors hover:text-ink"
                      >
                        {item.label}
                      </a>
                    ) : (
                      <span className="inline-flex min-h-11 items-center py-1 text-[0.82rem] text-secondary">
                        {item.label}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-border py-6">
          <p className="m-0 max-w-[460px] text-[0.82rem] leading-relaxed text-secondary">
            BuildWise HQ, {DEFAULT_STORE_SETTINGS.store_address}. Platform PC Builder dan e-Commerce komponen hardware
            dengan cek kompatibilitas real-time.
          </p>
          <p className="m-0 mt-3 text-[0.78rem] text-secondary">
            © 2026 BuildWise PC Builder. Hak Cipta Dilindungi Undang-Undang.
          </p>
        </div>

        <div className="overflow-hidden max-md:pb-20" aria-hidden="true">
          <span className="block translate-y-[10%] select-none text-[clamp(4rem,17vw,13rem)] font-black leading-[0.78] tracking-[-0.05em] text-ink/10">
            BUILDWISE
          </span>
        </div>
      </div>
    </footer>
  );
}

export function Shell({ children, hideFooter = false, hideBottomNav = false }) {
  return (
    <div className="bw-buyer min-h-screen bg-bg">
      <Navbar />
      {children}
      {!hideBottomNav && <MobileBottomNav />}
      {!hideFooter && <Footer />}
    </div>
  );
}
