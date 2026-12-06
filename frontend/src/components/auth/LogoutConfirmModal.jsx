import { LogOut } from 'lucide-react';
import { Modal } from '../Modal.jsx';
import { btnClasses } from '../Button.jsx';

/**
 * Konfirmasi sebelum keluar akun. Dipakai navbar, sidebar akun, dan shell admin
 * agar logout tidak langsung terjadi karena salah klik.
 */
export function LogoutConfirmModal({ open, onClose, onConfirm, busy = false }) {
  return (
    <Modal
      open={open}
      title="Keluar dari akun?"
      onClose={busy ? undefined : onClose}
      footer={[
        <button key="cancel" type="button" className={btnClasses('secondary', 'sm')} onClick={onClose} disabled={busy}>
          Batal
        </button>,
        <button
          key="confirm"
          type="button"
          className={btnClasses('secondary', 'sm', 'text-danger border-danger/40 hover:bg-danger/10')}
          onClick={onConfirm}
          disabled={busy}
        >
          {busy ? 'Keluar…' : 'Ya, keluar'}
        </button>,
      ]}
    >
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-danger/10 text-danger">
          <LogOut className="size-5" />
        </span>
        <p className="m-0 text-[0.9rem] leading-relaxed text-secondary">
          Kamu akan keluar dari akun ini. Keranjang dan pesanan tetap tersimpan dan bisa dilanjutkan setelah masuk kembali.
        </p>
      </div>
    </Modal>
  );
}
