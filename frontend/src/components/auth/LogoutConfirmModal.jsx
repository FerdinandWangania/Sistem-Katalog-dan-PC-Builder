import { LogOut, Loader2 } from 'lucide-react';
import { Modal } from '../Modal.jsx';
import { btnClasses } from '../Button.jsx';
import { getAuth } from '../../lib/session.js';

/**
 * Konfirmasi sebelum keluar akun.
 *
 * Layout mengikuti kartu status: ikon di lingkaran putih dengan gradient lembut,
 * teks tengah, lalu dua tombol pill. Aksi aman (Batal) mendapat fokus awal.
 */
export function LogoutConfirmModal({ open, onClose, onConfirm, busy = false }) {
  const auth = getAuth();
  const name = auth?.name || 'Pengguna';

  return (
    <Modal open={open} headerless onClose={busy ? undefined : onClose} maxWidthClassName="max-w-[360px]">
      <div className="-mx-6 -mt-6 rounded-t-[20px] bg-gradient-to-b from-danger/20 via-danger/5 to-transparent px-6 pb-2 pt-8 max-md:-mx-4 max-md:-mt-4 max-md:px-4 max-md:pt-7">
        <span className="mx-auto flex size-[56px] items-center justify-center rounded-full bg-surface shadow-[0_10px_30px_-10px_rgba(220,38,38,0.6)] ring-1 ring-danger/15">
          <LogOut className="size-[22px] text-danger" />
        </span>
      </div>

      <div className="flex flex-col items-center pt-3.5 text-center">
        <h2 className="m-0 text-[1.05rem] font-extrabold text-ink">Keluar dari akun?</h2>
        <p className="m-0 mt-2 text-[0.82rem] leading-relaxed text-secondary">
          Kamu akan keluar dari akun <span className="font-bold text-ink">{name}</span>. Keranjang dan pesanan tetap tersimpan.
        </p>

        <div className="mt-5 grid w-full grid-cols-2 gap-2">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-danger/20 bg-danger/10 px-4 py-2 text-[0.8rem] font-bold text-danger outline-none transition hover:bg-danger/15 focus-visible:ring-2 focus-visible:ring-danger/40 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={btnClasses('danger', 'sm', 'justify-center rounded-full text-[0.8rem]')}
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
          </button>
        </div>
      </div>
    </Modal>
  );
}
