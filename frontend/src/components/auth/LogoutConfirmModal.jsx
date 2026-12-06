import { LogOut, Loader2, PackageCheck, ShoppingBag } from 'lucide-react';
import { Modal } from '../Modal.jsx';
import { btnClasses } from '../Button.jsx';
import { getAuth } from '../../lib/session.js';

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
 * Konfirmasi sebelum keluar akun.
 *
 * Mengikuti pola dialog destruktif: aksi aman (Batal) menjadi fokus awal,
 * tombol konfirmasi memakai varian danger, dan konsekuensi dijelaskan singkat.
 * Identitas akun ditampilkan agar pengguna tahu akun mana yang akan keluar.
 */
export function LogoutConfirmModal({ open, onClose, onConfirm, busy = false }) {
  const auth = getAuth();
  const name = auth?.name || 'Pengguna';
  const email = auth?.email || '';
  const avatar = auth?.avatar || '';

  return (
    <Modal
      open={open}
      title="Keluar dari akun?"
      onClose={busy ? undefined : onClose}
      footer={[
        <button
          key="cancel"
          type="button"
          autoFocus
          className={btnClasses('secondary', 'sm', 'max-sm:flex-1')}
          onClick={onClose}
          disabled={busy}
        >
          Batal
        </button>,
        <button
          key="confirm"
          type="button"
          className={btnClasses('danger', 'sm', 'min-w-[112px] max-sm:flex-1')}
          onClick={onConfirm}
          disabled={busy}
        >
          {busy ? (
            <>
              <Loader2 className="size-4 animate-spin" /> Keluar…
            </>
          ) : (
            <>
              <LogOut className="size-4" /> Ya, keluar
            </>
          )}
        </button>,
      ]}
    >
      <div className="grid gap-4">
        <div className="flex items-center gap-3 rounded-2xl border border-danger/25 bg-danger/5 p-3.5">
          {avatar ? (
            <img src={avatar} alt="" className="size-11 shrink-0 rounded-full border border-border object-cover" />
          ) : (
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-danger/10 text-[0.95rem] font-extrabold text-danger">
              {initials(name)}
            </span>
          )}
          <div className="min-w-0">
            <p className="m-0 text-[0.66rem] font-bold uppercase tracking-[0.1em] text-muted">Akun yang akan keluar</p>
            <p className="m-0 truncate text-[0.95rem] font-extrabold text-ink">{name}</p>
            {email && <p className="m-0 truncate text-[0.78rem] text-secondary">{email}</p>}
          </div>
        </div>

        <p className="m-0 text-[0.9rem] leading-relaxed text-secondary">
          Kamu perlu masuk lagi untuk melanjutkan belanja. Tidak ada data yang hilang.
        </p>

        <div className="grid gap-2 rounded-2xl border border-border bg-subtle/60 p-3.5">
          <div className="flex items-start gap-2.5 text-[0.82rem] text-secondary">
            <ShoppingBag className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>Keranjang dan item pilihan tetap tersimpan.</span>
          </div>
          <div className="flex items-start gap-2.5 text-[0.82rem] text-secondary">
            <PackageCheck className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>Pesanan tetap bisa dilihat setelah masuk kembali.</span>
          </div>
        </div>
      </div>
    </Modal>
  );
}
