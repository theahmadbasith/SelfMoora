import { useState, type FormEvent } from 'react';
import {
  BellRing,
  Check,
  Copy,
  MapPin,
  Moon,
  Pencil,
  ReceiptText,
  Store,
  Sun,
  TicketPercent,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { BUTTON, Sheet } from '@/components/ui/sheet';
import InstagramIcon from '@/components/ui/InstagramIcon';
import WhatsAppIcon from '@/components/ui/WhatsAppIcon';
import { callWaiter } from '@/data/api';
import { chooseOutlet } from '@/data/outlet';
import { useDbQuery, type StoreSettings, type Voucher } from '@/hooks/db-hooks';
import { openWhatsApp } from '@/lib/utils';
import { placeOf, placeText } from '../../../shared/place';
import { LIST, ListRow } from '../components/Panel';
import VoucherTicket from '../components/VoucherTicket';

interface Props {
  setView: (view: string) => void;
  tableNumber: string;
  customerName: string;
  setCustomerName: (name: string) => void;
  isDarkMode: boolean;
  setIsDarkMode: (dark: boolean) => void;
}
const HEADING =
  'mb-2 px-1 text-sm font-semibold text-slate-500 dark:text-slate-400';
const SUPPORT: string | undefined = import.meta.env.VITE_TECH_SUPPORT_WA;

/** Profil pelanggan, voucher, dan bantuan. */
export default function OthersView({
  setView,
  tableNumber,
  customerName,
  setCustomerName,
  isDarkMode,
  setIsDarkMode,
}: Props) {
  const store = useDbQuery<StoreSettings & Record<string, any>>(
    'storeSettings',
  )[0];
  const vouchers = useDbQuery<Voucher>('vouchers');
  const [dialog, setDialog] = useState<'nama' | 'voucher' | null>(null);
  const [name, setName] = useState(customerName);
  const [calling, setCalling] = useState(false);
  const [copied, setCopied] = useState('');
  const atTable = !!placeOf(tableNumber).table;

  const call = async () => {
    setCalling(true);
    try {
      await callWaiter(tableNumber);
      toast.success('Pelayan sudah dipanggil ke meja Anda.');
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setCalling(false);
    }
  };
  const chat = (phone: string | undefined, message: string) => {
    if (!openWhatsApp(phone, message))
      toast.error('Nomor WhatsApp outlet belum diatur.');
  };
  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      setTimeout(() => setCopied(''), 2000);
    } catch {
      toast.error('Browser ini tidak mengizinkan salin otomatis.');
    }
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    const clean = name.trim();
    if (!clean || clean.toLowerCase() === 'tamu') {
      toast.error('Isi nama Anda supaya pesanan bisa dipanggil.');
      return;
    }
    setCustomerName(clean);
    setDialog(null);
  };

  return (
    <div className="flex-1 space-y-5 bg-slate-50 p-4 pb-36 pt-[calc(1.25rem+env(safe-area-inset-top))] dark:bg-slate-950">
      <section className="flex items-center gap-4 rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-700 p-5 text-white">
        <span
          aria-hidden="true"
          className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/15 text-2xl font-extrabold"
        >
          {(customerName || 'Tamu').charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold">
            {customerName || 'Tamu'}
          </h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-blue-100">
            <MapPin size={15} className="shrink-0" />
            <span className="truncate">{placeText(tableNumber)}</span>
          </p>
        </div>
        <button
          type="button"
          aria-label="Ubah nama"
          onClick={() => {
            setName(customerName);
            setDialog('nama');
          }}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-white/15 hover:bg-white/25"
        >
          <Pencil size={18} />
        </button>
      </section>

      <section>
        <h2 className={HEADING}>Pesanan</h2>
        <div className={LIST}>
          <ListRow
            icon={<ReceiptText />}
            title="Riwayat pesanan"
            note="Struk dan status pesanan Anda"
            onClick={() => setView('history')}
          />
          <ListRow
            icon={<TicketPercent />}
            title="Voucher"
            note={
              vouchers.length
                ? `${vouchers.length} voucher bisa dipakai`
                : 'Belum ada voucher saat ini'
            }
            onClick={() => setDialog('voucher')}
          />
        </div>
      </section>

      <section>
        <h2 className={HEADING}>Bantuan</h2>
        <div className={LIST}>
          {atTable && (
            <ListRow
              icon={<BellRing />}
              title={calling ? 'Memanggil pelayan' : 'Panggil pelayan'}
              note="Pelayan datang ke meja Anda"
              disabled={calling}
              onClick={() => void call()}
            />
          )}
          <ListRow
            icon={<WhatsAppIcon brand />}
            title="Hubungi outlet"
            note="Tanya menu, pesanan, atau pembayaran"
            onClick={() =>
              chat(
                store?.phone,
                `Halo, saya *${customerName || 'Tamu'}* (${placeText(tableNumber)}). Saya butuh bantuan terkait pesanan saya.`,
              )
            }
          />
          {store?.instagram && (
            <ListRow
              icon={<InstagramIcon brand />}
              title="Instagram"
              note={`@${store.instagram}`}
              onClick={() =>
                window.open(
                  `https://www.instagram.com/${encodeURIComponent(store.instagram!)}/`,
                  '_blank',
                  'noopener',
                )
              }
            />
          )}
          {SUPPORT && (
            <ListRow
              icon={<Wrench />}
              title="Bantuan teknis"
              note="Aplikasi bermasalah atau tidak bisa dibuka"
              onClick={() =>
                chat(
                  SUPPORT,
                  `Halo, saya *${customerName || 'Tamu'}*. Saya mengalami kendala saat memakai aplikasi pemesanan.`,
                )
              }
            />
          )}
        </div>
      </section>

      <section>
        <h2 className={HEADING}>Lainnya</h2>
        <div className={LIST}>
          <ListRow
            icon={<Store />}
            title="Ganti outlet"
            note={store?.outletName}
            onClick={() => chooseOutlet(null)}
          />
          <ListRow
            icon={isDarkMode ? <Sun /> : <Moon />}
            title={isDarkMode ? 'Mode terang' : 'Mode gelap'}
            end={<span />}
            onClick={() => setIsDarkMode(!isDarkMode)}
          />
        </div>
      </section>

      <Sheet
        open={dialog === 'voucher'}
        onClose={() => setDialog(null)}
        title="Voucher"
        note="Dipakai saat checkout. Kodenya juga bisa disalin."
      >
        {vouchers.length ? (
          <ul className="space-y-3">
            {vouchers.map((voucher) => (
              <li key={String(voucher.id)}>
                <VoucherTicket
                  voucher={voucher}
                  action={
                    <button
                      type="button"
                      aria-label={`Salin kode ${voucher.code}`}
                      onClick={() => void copy(voucher.code)}
                      className="flex h-11 items-center gap-1.5 rounded-xl bg-primary/10 px-4 text-sm font-bold text-primary"
                    >
                      {copied === voucher.code ? (
                        <>
                          <Check size={16} />
                          Tersalin
                        </>
                      ) : (
                        <>
                          <Copy size={16} />
                          Salin
                        </>
                      )}
                    </button>
                  }
                />
              </li>
            ))}
          </ul>
        ) : (
          <div className="py-10 text-center text-slate-500 dark:text-slate-400">
            <TicketPercent size={40} strokeWidth={1.25} className="mx-auto" />
            <p className="mt-3 text-sm">
              Belum ada voucher. Cek lagi lain waktu.
            </p>
          </div>
        )}
      </Sheet>

      <Sheet
        open={dialog === 'nama'}
        onClose={() => setDialog(null)}
        title="Ubah nama"
        note="Dipakai saat pesanan Anda dipanggil."
        className="max-w-md"
      >
        <form onSubmit={save} className="space-y-4 pt-1">
          <label className="block text-sm font-semibold">
            Nama pemesan
            <input
              required
              maxLength={60}
              autoComplete="given-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Contoh: Budi"
              className="mt-1.5 h-14 w-full rounded-2xl border border-slate-200 bg-transparent px-4 text-base font-normal outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 dark:border-slate-700"
            />
          </label>
          <button type="submit" disabled={!name.trim()} className={BUTTON.main}>
            Simpan
          </button>
        </form>
      </Sheet>
    </div>
  );
}
