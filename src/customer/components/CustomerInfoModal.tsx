import { useState } from 'react';
import { DINE_IN, TAKEAWAY } from '../../../shared/place';
import { validPhone, type AskPhone } from '../../../shared/phone';
import { BUTTON, Sheet } from '@/components/ui/sheet';
import PlacePicker from './PlacePicker';

interface Props {
  name: string;
  phone: string;
  ask: AskPhone;
  place: string;
  places: string[];
  onSubmit: (name: string, place: string, phone: string) => void;
}
const FIELD =
  'mt-1.5 h-14 w-full rounded-2xl border border-slate-200 bg-transparent px-4 text-base font-normal outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 dark:border-slate-700';

/** Tampil sekali sebelum memesan. Nama dipakai saat pesanan dipanggil. */
export default function CustomerInfoModal({
  name: saved,
  phone: savedPhone,
  ask,
  place: current,
  places,
  onSubmit,
}: Props) {
  const [name, setName] = useState(saved);
  const [place, setPlace] = useState(current);
  const [phone, setPhone] = useState(savedPhone);
  const [wrong, setWrong] = useState(false);
  const clean = name.trim();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clean) return;
    if (ask !== 'tidak' && phone.trim() && !validPhone(phone))
      return setWrong(true);
    onSubmit(clean, place, ask === 'tidak' ? '' : phone.trim());
  };
  return (
    <Sheet
      open
      locked={!saved}
      onClose={() => onSubmit(saved, current, savedPhone)}
      title="Atas nama siapa?"
      note="Nama dipakai saat pesanan Anda dipanggil."
      className="max-w-md"
    >
      <form onSubmit={submit} className="space-y-5 pt-1">
        <label className="block text-sm font-semibold">
          Nama pemesan
          <input
            required
            maxLength={60}
            autoComplete="given-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Budi"
            className={FIELD}
          />
        </label>
        {ask !== 'tidak' && (
          <label className="block text-sm font-semibold">
            Nomor WhatsApp
            {ask === 'opsional' && (
              <span className="font-normal text-slate-600 dark:text-slate-400">
                {' '}
                (boleh dikosongkan)
              </span>
            )}
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required={ask === 'wajib'}
              maxLength={20}
              aria-invalid={wrong}
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setWrong(false);
              }}
              placeholder="Contoh: 0812 3456 7890"
              className={FIELD}
            />
            <span
              className={
                wrong
                  ? 'mt-1.5 block font-normal text-red-600 dark:text-red-400'
                  : 'mt-1.5 block font-normal text-slate-600 dark:text-slate-400'
              }
            >
              {wrong
                ? 'Nomor belum benar. Periksa lagi.'
                : 'Dipakai outlet untuk mengirim struk dan kabar pesanan.'}
            </span>
          </label>
        )}
        <PlacePicker options={places} value={place} onChange={setPlace} />
        {places.length === 1 && places[0] === TAKEAWAY && (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Makan di sini? Pindai QR di meja Anda.
          </p>
        )}
        {place === DINE_IN && (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Bebas pilih tempat duduk. Pesanan dipanggil dengan nomor antrian.
          </p>
        )}
        <button type="submit" disabled={!clean} className={BUTTON.main}>
          Lanjut ke menu
        </button>
      </form>
    </Sheet>
  );
}
