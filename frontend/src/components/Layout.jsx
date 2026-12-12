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
    <nav className="flex items-center justify-between gap-4 px-6 py-3 bg-surface text-ink border-b border-border sticky top-0 z-50">
      <Link to="/" className="font-black tracking-[0.1em] inline-flex items-center gap-[0.4rem] no-underline font-bold">
        <span className="bg-ink text-surface rounded-md px-[0.3rem] text-[0.9em]">✕</span> BUILDWISE
      </Link>
      <div className="hidden md:flex gap-5">
        <Link to="/" className="no-underline font-semibold text-ink">
          Beranda
        </Link>
        <Link to="/katalog" className="no-underline font-semibold text-ink">
          Katalog
        </Link>
      </div>
      {onHome && (
        <div className="hidden min-w-0 flex-1 justify-center lg:flex">
          <SearchBar
            value={homeQuery}
            onChange={setHomeQuery}
            onSubmit={submitHomeSearch}
            placeholder="Cari komponen, merek, atau kategori…"
            className="w-full max-w-[420px]"
            recent={[]}
          />
        </div>
      )}
      <div className="flex gap-[0.6rem] items-center">
        <Link
          to="/keranjang"
          className="relative inline-flex size-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-subtle"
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
              <button type="button" onClick={() => setConfirmLogout(true)} className={btnClasses('secondary', 'sm')} aria-label="Keluar">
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
    title: 'Perusahaan',
    links: [
      { label: 'Tentang BuildWise' },
      { label: 'Karier' },
      { label: 'FAQ' },
      { label: 'Hubungi Kami', to: '/alamat' },
    ],
  },
  {
    title: 'Produk',
    links: [
      { label: 'Katalog', to: '/katalog' },
      { label: 'PC Builder', to: '/builder' },
      { label: 'Paket Rakitan', to: '/paket' },
      { label: 'Promo Spesial', to: '/promo' },
    ],
  },
  {
    title: 'Sumber Daya',
    links: [
      { label: 'Panduan Rakit PC' },
      { label: 'Cek Garansi' },
      { label: 'Panduan Pembayaran' },
      { label: 'Kebijakan Retur' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Syarat & Ketentuan' },
      { label: 'Kebijakan Privasi' },
      { label: 'Keamanan Akun' },
      { label: 'Cookie' },
    ],
  },
  {
    title: 'Kontak',
    links: [
      { label: DEFAULT_STORE_SETTINGS.store_email, href: `mailto:${DEFAULT_STORE_SETTINGS.store_email}` },
      { label: DEFAULT_STORE_SETTINGS.store_phone, href: `tel:${DEFAULT_STORE_SETTINGS.store_phone.replace(/[^\d+]/g, '')}` },
      { label: DEFAULT_STORE_SETTINGS.store_address },
      { label: 'Alamat Saya', to: '/alamat' },
    ],
  },
];

// lucide-react tidak lagi mengekspor ikon brand, jadi media sosial memakai monogram teks.
const FOOTER_SOCIALS = [
  { label: 'Instagram', mark: 'IG' },
  { label: 'Twitter / X', mark: 'X' },
  { label: 'LinkedIn', mark: 'in' },
  { label: 'Facebook', mark: 'f' },
];

export function Footer() {
  return (
    <footer className="mt-14 border-t border-border bg-bg max-md:mt-10">
      <div className="mx-auto max-w-[1200px] px-6 max-md:px-4">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 py-10 sm:grid-cols-3 lg:grid-cols-5 max-md:py-8">
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
              <h2 className="m-0 text-[0.8rem] font-extrabold tracking-[0.02em] text-ink">{column.title}</h2>
              <ul className="m-0 mt-3 grid list-none gap-1.5 p-0">
                {column.links.map((item) => (
                  <li key={item.label}>
                    {item.to ? (
                      <Link
                        to={item.to}
                        className="inline-flex min-h-8 items-center py-0.5 text-[0.8rem] text-secondary no-underline transition-colors hover:text-ink"
                      >
                        {item.label}
                      </Link>
                    ) : item.href ? (
                      <a
                        href={item.href}
                        className="inline-flex min-h-8 items-center py-0.5 text-[0.8rem] text-secondary no-underline transition-colors hover:text-ink"
                      >
                        {item.label}
                      </a>
                    ) : (
                      <span className="inline-flex min-h-8 items-center py-0.5 text-[0.8rem] text-secondary">
                        {item.label}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-start justify-between gap-6 border-t border-border py-6">
          <div>
            <p className="m-0 max-w-[460px] text-[0.82rem] leading-relaxed text-secondary">
              BuildWise HQ, {DEFAULT_STORE_SETTINGS.store_address}. Platform PC Builder & e-Commerce komponen hardware
              dengan cek kompatibilitas real-time.
            </p>
            <p className="m-0 mt-3 text-[0.78rem] text-secondary">
              © 2026 BuildWise PC Builder. Hak Cipta Dilindungi Undang-Undang.
            </p>
          </div>
          <div className="flex items-center gap-2" aria-label="Media sosial BuildWise">
            {FOOTER_SOCIALS.map(({ label, mark }) => (
              <span
                key={label}
                aria-hidden="true"
                title={label}
                className="inline-flex size-9 items-center justify-center rounded-full bg-primary text-[0.72rem] font-extrabold tracking-[-0.02em] text-surface"
              >
                {mark}
              </span>
            ))}
          </div>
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
