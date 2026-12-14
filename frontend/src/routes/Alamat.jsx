import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Home, Pencil, Plus, Star, Trash2, UserRound } from 'lucide-react';
import {
  createAddress,
  deleteAddress,
  listAddresses,
  setDefaultAddress,
  updateAddress,
} from '../lib/addresses.js';
import { getAuth } from '../lib/session.js';
import { phoneError } from '../lib/validation.js';
import { AccountLayout } from '../components/account/AccountLayout.jsx';
import { Modal } from '../components/Modal.jsx';
import { EmptyState, ErrorState, Skeleton } from '../components/States.jsx';
import { ToastProvider, useToast } from '../components/Toast.jsx';
import { btnClasses } from '../components/Button.jsx';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Checkbox } from '../components/ui/checkbox';

const EMPTY_FIELDS = { label: '', recipient: '', phone: '', address: '', city: '', is_default: false };

const idOf = (address) => address?.id || address?._id;

function AddressCard({ address, onEdit, onDelete, onDefault, busy }) {
  return (
    <article className={`flex flex-col rounded-[22px] border bg-surface p-4 ${address.is_default ? 'border-primary/50' : 'border-border'}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex size-9 items-center justify-center rounded-xl bg-subtle text-primary">
          <Home className="size-4" />
        </span>
        <strong className="text-[0.98rem] text-ink">{address.label || 'Alamat'}</strong>
        {address.is_default && (
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[0.7rem] font-extrabold text-primary">
            UTAMA
          </span>
        )}
      </div>

      <p className="m-0 mt-3 flex items-center gap-1.5 text-[0.85rem] font-semibold text-ink">
        <UserRound className="size-3.5 text-muted" /> {address.recipient || '—'}
      </p>
      <p className="m-0 mt-0.5 text-[0.82rem] tabular-nums text-secondary">+{String(address.phone || '').replace(/^\+/, '')}</p>
      <p className="m-0 mt-2 text-[0.85rem] leading-relaxed text-secondary">{address.address}</p>
      <p className="m-0 mt-0.5 text-[0.82rem] text-muted">{address.city}</p>

      <div className="mt-4 flex flex-wrap gap-1.5 border-t border-border pt-3">
        {!address.is_default && (
          <button
            type="button"
            onClick={() => onDefault(address)}
            disabled={busy}
            className="inline-flex min-h-8 items-center gap-1 rounded-full border border-primary/40 bg-transparent px-3 text-[0.75rem] font-bold text-primary transition-colors hover:bg-primary/10 disabled:opacity-50"
          >
            <Star className="size-3.5" /> Jadikan Utama
          </button>
        )}
        <button
          type="button"
          onClick={() => onEdit(address)}
          disabled={busy}
          className="inline-flex min-h-8 items-center gap-1 rounded-full border border-border bg-transparent px-3 text-[0.75rem] font-bold text-secondary transition-colors hover:bg-subtle disabled:opacity-50"
        >
          <Pencil className="size-3.5" /> Edit
        </button>
        <button
          type="button"
          onClick={() => onDelete(address)}
          disabled={busy}
          className="inline-flex min-h-8 items-center gap-1 rounded-full border border-danger/40 bg-transparent px-3 text-[0.75rem] font-bold text-danger transition-colors hover:bg-danger/10 disabled:opacity-50"
        >
          <Trash2 className="size-3.5" /> Hapus
        </button>
      </div>
    </article>
  );
}

function AlamatInner() {
  const toast = useToast();
  const auth = getAuth();
  const [list, setList] = useState(null);
  const [isMock, setIsMock] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [fields, setFields] = useState(EMPTY_FIELDS);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await listAddresses();
      setList(res.list);
      setIsMock(res.isMock);
    } catch (e) {
      setError(e);
      setList([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const patchField = (key, value) => {
    setFields((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: null, _global: null }));
  };

  const openCreate = () => {
    if ((list || []).length >= 10) {
      toast.error('Maksimal 10 alamat per akun.');
      return;
    }
    setEditId(null);
    setFields({ ...EMPTY_FIELDS, is_default: (list || []).length === 0 });
    setFieldErrors({});
    setFormOpen(true);
  };

  const openEdit = (address) => {
    setEditId(idOf(address));
    setFields({
      label: address.label || '',
      recipient: address.recipient || '',
      phone: address.phone || '',
      address: address.address || '',
      city: address.city || '',
      is_default: Boolean(address.is_default),
    });
    setFieldErrors({});
    setFormOpen(true);
  };

  const validate = () => {
    const errors = {};
    if (!String(fields.label || '').trim()) errors.label = 'Label wajib diisi (cth. Rumah/Kantor).';
    if (!String(fields.recipient || '').trim()) errors.recipient = 'Nama penerima wajib diisi.';
    const phoneIssue = phoneError(fields.phone, { required: true });
    if (phoneIssue) errors.phone = phoneIssue;
    if (!String(fields.address || '').trim()) errors.address = 'Alamat lengkap wajib diisi.';
    if (!String(fields.city || '').trim()) errors.city = 'Kota wajib diisi.';
    if (!editId && (list || []).length >= 10) errors._global = 'Maksimal 10 alamat per akun.';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const save = async () => {
    if (saving) return;
    if (!validate()) return;
    setSaving(true);
    setFieldErrors({});
    try {
      const payload = {
        label: fields.label.trim(),
        recipient: fields.recipient.trim(),
        phone: fields.phone.trim(),
        address: fields.address.trim(),
        city: fields.city.trim(),
        is_default: Boolean(fields.is_default),
      };
      if (editId) await updateAddress(editId, payload);
      else await createAddress(payload);
      setFormOpen(false);
      toast.success(editId ? 'Alamat berhasil diubah.' : 'Alamat berhasil ditambahkan.');
      await load();
    } catch (e) {
      if (e.fields) setFieldErrors(e.fields);
      else setFieldErrors({ _global: e.payload?.message || e.message || 'Gagal menyimpan alamat.' });
    } finally {
      setSaving(false);
    }
  };

  const makeDefault = async (address) => {
    setBusy(true);
    try {
      await setDefaultAddress(idOf(address));
      toast.success('Alamat utama diperbarui.');
      await load();
    } catch (e) {
      toast.error(e.payload?.message || e.message || 'Gagal mengubah alamat utama.');
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete || deleting) return;
    setDeleting(true);
    try {
      await deleteAddress(idOf(toDelete));
      toast.success('Alamat dihapus.');
      setToDelete(null);
      await load();
    } catch (e) {
      toast.error(e.payload?.message || e.message || 'Gagal menghapus alamat.');
    } finally {
      setDeleting(false);
    }
  };

  const loading = list === null && !error;

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
        <div>
          <p className="m-0 text-[0.66rem] font-extrabold uppercase tracking-[0.16em] text-primary">Akun pembeli</p>
          <h1 className="m-0 mt-1.5 text-[1.35rem] font-extrabold leading-tight text-ink">Alamat Saya</h1>
          <p className="m-0 mt-1 max-w-[56ch] text-[0.86rem] text-secondary">
            Simpan alamat pengiriman. Alamat utama dipakai lebih dulu saat checkout.
          </p>
        </div>
        <button className={btnClasses('cta', 'sm', 'min-h-9 rounded-full px-4')} onClick={openCreate} disabled={(list || []).length >= 10}>
          <Plus className="size-4" /> Tambah Alamat
        </button>
      </header>

      {!auth?.user_id && (
        <div className="mt-4 rounded-2xl border border-primary/30 bg-primary/5 px-4 py-3 text-[0.83rem] text-secondary">
          Kamu sedang sebagai tamu. Alamat tersimpan untuk sesi browser ini. <Link to="/login" className="font-semibold text-primary">Masuk</Link> agar alamat tersimpan di akun.
        </div>
      )}

      {isMock && (
        <div className="mt-3 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-2.5 text-[0.8rem] text-warning">
          Mode demo: alamat disimpan di browser, bukan di server.
        </div>
      )}

      {error && (
        <div className="mt-4">
          <ErrorState message={error.message} onRetry={load} />
        </div>
      )}

      {loading ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 2 }).map((_, index) => <Skeleton key={index} height="220px" />)}
        </div>
      ) : list && list.length === 0 ? (
        <div className="mt-4">
          <EmptyState title="Belum ada alamat">
            <p className="text-[0.88rem]">Tambahkan alamat pertama. Alamat ini otomatis menjadi alamat utama.</p>
            <div className="mt-2 flex justify-center">
              <button className={btnClasses('cta', 'sm', 'min-h-9 rounded-full px-4')} onClick={openCreate}>
                <Plus className="size-4" /> Tambah Alamat
              </button>
            </div>
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {(list || []).map((address) => (
              <AddressCard
                key={idOf(address)}
                address={address}
                busy={busy}
                onEdit={openEdit}
                onDelete={setToDelete}
                onDefault={makeDefault}
              />
            ))}
          </div>
          <p className="m-0 mt-3 text-[0.76rem] text-muted">
            {(list || []).length}/10 alamat tersimpan.
            {(list || []).length >= 10 && ' Hapus salah satu untuk menambah alamat baru.'}
          </p>
        </>
      )}

      <Modal
        open={formOpen}
        title={editId ? 'Ubah Alamat' : 'Tambah Alamat'}
        onClose={() => { if (!saving) setFormOpen(false); }}
        footer={
          <>
            <button className={btnClasses('secondary', 'sm', 'min-h-9 rounded-full px-4')} onClick={() => setFormOpen(false)} disabled={saving}>
              Batal
            </button>
            <button className={btnClasses('cta', 'sm', 'min-h-9 rounded-full px-4')} onClick={save} disabled={saving}>
              <Check className="size-4" /> {saving ? 'Menyimpan…' : 'Simpan Alamat'}
            </button>
          </>
        }
      >
        <div className="grid gap-3">
          {fieldErrors._global && (
            <p className="m-0 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-[0.8rem] font-semibold text-danger">
              {fieldErrors._global}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-[0.78rem] font-bold text-secondary">
              Label <span className="font-normal text-muted">(Rumah/Kantor)</span>
              <Input
                id="addr-label"
                value={fields.label}
                onChange={(event) => patchField('label', event.target.value)}
                placeholder="Rumah"
                aria-invalid={Boolean(fieldErrors.label)}
                aria-describedby={fieldErrors.label ? 'addr-label-error' : undefined}
                className="mt-1 h-auto bg-subtle px-3 py-2 text-[0.85rem]"
              />
              {fieldErrors.label && <span id="addr-label-error" className="text-[0.75rem] font-semibold text-danger">{fieldErrors.label}</span>}
            </label>
            <label className="block text-[0.78rem] font-bold text-secondary">
              Nama penerima
              <Input
                id="addr-recipient"
                value={fields.recipient}
                onChange={(event) => patchField('recipient', event.target.value)}
                placeholder="Nama lengkap"
                aria-invalid={Boolean(fieldErrors.recipient)}
                aria-describedby={fieldErrors.recipient ? 'addr-recipient-error' : undefined}
                className="mt-1 h-auto bg-subtle px-3 py-2 text-[0.85rem]"
              />
              {fieldErrors.recipient && <span id="addr-recipient-error" className="text-[0.75rem] font-semibold text-danger">{fieldErrors.recipient}</span>}
            </label>
            <label className="block text-[0.78rem] font-bold text-secondary sm:col-span-2">
              No. telepon
              <Input
                id="addr-phone"
                value={fields.phone}
                onChange={(event) => patchField('phone', event.target.value)}
                placeholder="08xxxxxxxxxx"
                inputMode="tel"
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={fieldErrors.phone ? 'addr-phone-error' : undefined}
                className="mt-1 h-auto bg-subtle px-3 py-2 text-[0.85rem]"
              />
              {fieldErrors.phone && <span id="addr-phone-error" className="text-[0.75rem] font-semibold text-danger">{fieldErrors.phone}</span>}
            </label>
            <label className="block text-[0.78rem] font-bold text-secondary sm:col-span-2">
              Alamat lengkap
              <Textarea
                id="addr-address"
                value={fields.address}
                onChange={(event) => patchField('address', event.target.value)}
                placeholder="Jalan, nomor rumah, patokan"
                rows={2}
                aria-invalid={Boolean(fieldErrors.address)}
                aria-describedby={fieldErrors.address ? 'addr-address-error' : undefined}
                className="mt-1 min-h-[64px] bg-subtle px-3 py-2 text-[0.85rem]"
              />
              {fieldErrors.address && <span id="addr-address-error" className="text-[0.75rem] font-semibold text-danger">{fieldErrors.address}</span>}
            </label>
            <label className="block text-[0.78rem] font-bold text-secondary sm:col-span-2">
              Kota
              <Input
                id="addr-city"
                value={fields.city}
                onChange={(event) => patchField('city', event.target.value)}
                placeholder="Kota / kabupaten"
                aria-invalid={Boolean(fieldErrors.city)}
                aria-describedby={fieldErrors.city ? 'addr-city-error' : undefined}
                className="mt-1 h-auto bg-subtle px-3 py-2 text-[0.85rem]"
              />
              {fieldErrors.city && <span id="addr-city-error" className="text-[0.75rem] font-semibold text-danger">{fieldErrors.city}</span>}
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[0.82rem] font-semibold sm:col-span-2">
              <Checkbox
                checked={Boolean(fields.is_default)}
                onCheckedChange={(checked) => patchField('is_default', checked === true)}
              />
              Jadikan alamat utama
            </label>
          </div>
        </div>
      </Modal>

      <Modal
        open={!!toDelete}
        title="Hapus alamat?"
        onClose={() => { if (!deleting) setToDelete(null); }}
        footer={
          <>
            <button className={btnClasses('secondary', 'sm', 'min-h-9 rounded-full px-4')} onClick={() => setToDelete(null)} disabled={deleting}>
              Batal
            </button>
            <button className={btnClasses('danger', 'sm', 'min-h-9 rounded-full px-4')} onClick={confirmDelete} disabled={deleting}>
              {deleting ? 'Menghapus…' : 'Hapus Alamat'}
            </button>
          </>
        }
      >
        <p className="m-0 text-[0.88rem] text-secondary">
          Alamat <strong className="text-ink">{toDelete?.label}</strong> untuk {toDelete?.recipient} akan dihapus permanen.
          {toDelete?.is_default && ' Alamat lain akan otomatis menjadi utama.'}
        </p>
      </Modal>
    </div>
  );
}

export default function Alamat() {
  return (
    <ToastProvider>
      <AccountLayout active="alamat">
        <AlamatInner />
      </AccountLayout>
    </ToastProvider>
  );
}
