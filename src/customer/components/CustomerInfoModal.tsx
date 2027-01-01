import { useState } from 'react';
import { DINE_IN, TAKEAWAY } from '../../../shared/place';
import { validPhone, type AskPhone } from '../../../shared/phone';
import PlacePicker from './PlacePicker';

interface Props { name: string; phone: string; ask: AskPhone; place: string; places: string[]; onSubmit: (name: string, place: string, phone: string) => void }
const FIELD = 'mt-1.5 h-14 w-full rounded-2xl border border-slate-200 bg-transparent px-4 text-base font-normal outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700';

/** Tampil sekali sebelum memesan. Nama dipakai saat pesanan dipanggil. */
export default function CustomerInfoModal({ name: saved, phone: savedPhone, ask, place: current, places, onSubmit }: Props) {
  const [name, setName] = useState(saved);
  const [place, setPlace] = useState(current);
  const [phone, setPhone] = useState(savedPhone);
  const [wrong, setWrong] = useState(false);
  const clean = name.trim();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clean) return;
    if (ask !== 'tidak' && phone.trim() && !validPhone(phone)) return setWrong(true);
    onSubmit(clean, place, ask === 'tidak' ? '' : phone.trim());
  };
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-900/50 backdrop-blur-sm sm:items-center sm:p-4">
      <form role="dialog" aria-modal="true" aria-labelledby="judul-pemesan" onSubmit={submit} className="w-full max-w-md space-y-5 rounded-t-3xl bg-white p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-slate-900 shadow-2xl animate-in slide-in-from-bottom-4 duration-300 dark:bg-slate-900 dark:text-white sm:rounded-3xl">
        <div><h2 id="judul-pemesan" className="text-xl font-bold">Atas nama siapa?</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Nama dipakai saat pesanan Anda dipanggil.</p></div>
        <label className="block text-sm font-semibold">Nama pemesan<input autoFocus required maxLength={60} autoComplete="given-name" value={name} onChange={e => setName(e.target.value)} placeholder="Contoh: Budi" className={FIELD} /></label>
        {ask !== 'tidak' && <label className="block text-sm font-semibold">Nomor WhatsApp{ask === 'opsional' && <span className="font-normal text-slate-500 dark:text-slate-400"> (boleh dikosongkan)</span>}<input type="tel" inputMode="tel" autoComplete="tel" required={ask === 'wajib'} maxLength={20} aria-invalid={wrong} value={phone} onChange={e => { setPhone(e.target.value); setWrong(false); }} placeholder="Contoh: 0812 3456 7890" className={FIELD} />
          <span className={wrong ? 'mt-1.5 block font-normal text-red-600 dark:text-red-400' : 'mt-1.5 block font-normal text-slate-500 dark:text-slate-400'}>{wrong ? 'Nomor belum benar. Periksa lagi.' : 'Dipakai outlet untuk mengirim struk dan kabar pesanan.'}</span></label>}
        <PlacePicker options={places} value={place} onChange={setPlace} />
        {places.length === 1 && places[0] === TAKEAWAY && <p className="text-sm text-slate-500 dark:text-slate-400">Makan di sini? Pindai QR di meja Anda.</p>}
        {place === DINE_IN && <p className="text-sm text-slate-500 dark:text-slate-400">Bebas pilih tempat duduk. Pesanan dipanggil dengan nomor antrian.</p>}
        <button type="submit" disabled={!clean} className="h-14 w-full rounded-2xl bg-blue-600 font-bold text-white hover:bg-blue-700 disabled:opacity-50">Lanjut ke menu</button>
      </form>
    </div>
  );
}
