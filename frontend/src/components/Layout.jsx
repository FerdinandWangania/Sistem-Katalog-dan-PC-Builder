import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { LogOut, ShoppingCart, UserRound } from 'lucide-react';
import { btnClasses } from './Button.jsx';
import { LogoutConfirmModal } from './auth/LogoutConfirmModal.jsx';
import { MobileBottomNav } from './MobileBottomNav.jsx';
import { useCartCount } from '../lib/cart.js';
import { getAuth } from '../lib/session.js';
import { isAdmin, logout } from '../lib/auth.js';

export function Navbar() {
  const cartCount = useCartCount();
  const navigate = useNavigate();
  const auth = getAuth();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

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

export function Footer() {
  return (
    <footer className="max-w-[1200px] mx-auto mt-12 mb-6 bg-ink text-surface rounded-[28px] px-10 pt-10 pb-5 max-md:hidden">
      <div className="grid gap-8 grid-cols-[1.4fr_1fr_1fr_1fr] max-lg:grid-cols-2">
        <div>
          <div className="font-black tracking-[0.1em] inline-flex items-center gap-[0.4rem] font-bold">
            ✕ BUILDWISE
          </div>
          <p className="block text-on-dark-muted text-[0.85rem] mt-[0.35rem] py-[0.25rem]">
            Platform PC Builder & e-Commerce komponen hardware terdepan. Kustomisasi PC impian Anda dengan cek
            kompatibilitas real-time.
          </p>
        </div>
        <div>
          <strong className="text-[0.8rem] tracking-[0.08em]">NAVIGASI</strong>
          <Link to="/" className="block text-on-dark-muted text-[0.85rem] no-underline mt-[0.35rem] py-[0.25rem]">
            Beranda
          </Link>
          <Link to="/builder" className="block text-on-dark-muted text-[0.85rem] no-underline mt-[0.35rem] py-[0.25rem]">
            PC Builder
          </Link>
          <Link to="/katalog" className="block text-on-dark-muted text-[0.85rem] no-underline mt-[0.35rem] py-[0.25rem]">
            Katalog Produk
          </Link>
          <Link to="/promo" className="block text-on-dark-muted text-[0.85rem] no-underline mt-[0.35rem] py-[0.25rem]">
            Promo Spesial
          </Link>
        </div>
        <div>
          <strong className="text-[0.8rem] tracking-[0.08em]">KATEGORI</strong>
          <Link to="/katalog?category=CPU" className="block text-on-dark-muted text-[0.85rem] no-underline mt-[0.35rem] py-[0.25rem]">
            Processor (CPU)
          </Link>
          <Link to="/katalog?category=Motherboard" className="block text-on-dark-muted text-[0.85rem] no-underline mt-[0.35rem] py-[0.25rem]">
            Motherboard
          </Link>
          <Link to="/katalog?category=GPU" className="block text-on-dark-muted text-[0.85rem] no-underline mt-[0.35rem] py-[0.25rem]">
            Graphics Card (GPU)
          </Link>
          <Link to="/katalog?category=RAM" className="block text-on-dark-muted text-[0.85rem] no-underline mt-[0.35rem] py-[0.25rem]">
            Memory (RAM)
          </Link>
          <Link to="/katalog?category=SSD" className="block text-on-dark-muted text-[0.85rem] no-underline mt-[0.35rem] py-[0.25rem]">
            Storage (SSD)
          </Link>
        </div>
        <div>
          <strong className="text-[0.8rem] tracking-[0.08em]">LAYANAN</strong>
          <span className="block text-on-dark-muted text-[0.85rem] mt-[0.35rem] py-[0.25rem]">Cek Garansi</span>
          <Link to="/alamat" className="block text-on-dark-muted text-[0.85rem] no-underline mt-[0.35rem] py-[0.25rem]">
            Alamat Saya
          </Link>
          <span className="block text-on-dark-muted text-[0.85rem] mt-[0.35rem] py-[0.25rem]">Panduan Rakit PC</span>
          <span className="block text-on-dark-muted text-[0.85rem] mt-[0.35rem] py-[0.25rem]">Kebijakan Retur</span>
          <span className="block text-on-dark-muted text-[0.85rem] mt-[0.35rem] py-[0.25rem]">Hubungi Konsultan</span>
        </div>
      </div>
      <div className="flex justify-between flex-wrap gap-2 border-t border-white/15 mt-6 pt-4 text-[0.75rem] text-on-dark-muted">
        <span>© 2026 BuildWise PC Builder. Hak Cipta Dilindungi Undang-Undang.</span>
        <span>Syarat & Ketentuan&nbsp;&nbsp;&nbsp;Kebijakan Privasi</span>
      </div>
    </footer>
  );
}

export function Shell({ children, hideFooter = false, hideBottomNav = false }) {
  return (
    <div className="bw-buyer">
      <Navbar />
      {children}
      {!hideBottomNav && <MobileBottomNav />}
      {!hideFooter && <Footer />}
    </div>
  );
}
