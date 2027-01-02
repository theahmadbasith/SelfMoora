import { useEffect, useState } from 'react';
import { BellRing, Check, Clock, Home, ReceiptText, Route } from 'lucide-react';
import { toast } from 'sonner';
import { BUTTON } from '@/components/ui/sheet';
import WhatsAppIcon from '@/components/ui/WhatsAppIcon';
import { useDbQuery, type StoreSettings } from '@/hooks/db-hooks';
import {
  followOrder,
  needsHomeScreen,
  pushAllowed,
  pushAvailable,
} from '@/lib/fcm';
import { cn, FORMAT_IDR, openWhatsApp } from '@/lib/utils';
import ReceiptSheet from '@/receipt/ReceiptSheet';
import { placeText } from '../../../shared/place';
import { LIST, ListRow } from '../components/Panel';
import { proofMessage } from '../order-status';

/** Halaman setelah pesanan terkirim. Tampilannya ikut berubah saat kasir menerima uangnya. */
export default function SuccessView({
  setView,
  orderId,
  created,
}: {
  setView: (view: string) => void;
  orderId?: string;
  created?: any;
}) {
  const store = useDbQuery<StoreSettings>('storeSettings')[0];
  const order =
    useDbQuery<any>('transactions').find((item) => item.id === orderId) ??
    created;
  const [receipt, setReceipt] = useState(false);
  const [following, setFollowing] = useState(false);

  const follow = async (ask: boolean) => {
    if (!orderId) return;
    try {
      if (await followOrder(orderId)) {
        setFollowing(true);
        if (ask) toast.success('Kami kabari saat pesanan Anda siap.');
      } else if (ask) toast.info('Notifikasi tidak diizinkan di browser ini.');
    } catch (error) {
      console.warn('[notifikasi]', error);
      if (ask) toast.error('Notifikasi gagal diaktifkan.');
    }
  };
  useEffect(() => {
    if (orderId && pushAllowed()) void follow(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);
  useEffect(() => {
    if (!order) setView('tracking');
  }, [order, setView]);
  if (!order) return null;

  const paid = order.status === 'lunas';
  const manual = !paid && order.paymentChannel === 'manual';
  const note = paid
    ? 'Pembayaran diterima. Pesanan Anda segera disiapkan.'
    : manual
      ? 'Kirim bukti bayarnya ke outlet supaya pesanan diproses.'
      : `Bayar ${FORMAT_IDR(order.total)} di kasir supaya pesanan diproses.`;
  const proof = () => {
    if (!openWhatsApp(store?.phone, proofMessage(order)))
      toast.error('Nomor WhatsApp outlet belum diatur.');
  };

  return (
    <div className="flex min-h-[100dvh] flex-1 flex-col items-center justify-center bg-slate-50 p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] dark:bg-slate-950">
      <div className="w-full max-w-sm space-y-4">
        <div className="text-center">
          <span
            className={cn(
              'mx-auto grid size-20 place-items-center rounded-full text-white ring-8 duration-500 animate-in zoom-in-50',
              paid
                ? 'bg-emerald-600 ring-emerald-600/15'
                : 'bg-amber-500 ring-amber-500/15',
            )}
          >
            {paid ? (
              <Check size={42} strokeWidth={3} />
            ) : (
              <Clock size={40} strokeWidth={2.25} />
            )}
          </span>
          <h1 className="mt-6 text-2xl font-extrabold text-slate-900 dark:text-white">
            {paid ? 'Pembayaran berhasil' : 'Pesanan tercatat'}
          </h1>
          <p className="mx-auto mt-1.5 max-w-[19rem] leading-relaxed text-slate-600 dark:text-slate-300">
            {note}
          </p>
        </div>

        <section className="rounded-3xl bg-primary px-5 py-6 text-center text-white">
          <p className="text-sm">Nomor antrian</p>
          <p className="text-6xl font-extrabold leading-tight tabular-nums">
            {order.queueNumber ?? order.queue_number ?? '-'}
          </p>
          <p className="text-sm">
            {placeText(order.tableNumber ?? order.table_number)}
          </p>
        </section>

        {manual && (
          <button
            type="button"
            onClick={proof}
            className={`${BUTTON.main} !bg-[#128C4B]`}
          >
            <WhatsAppIcon className="size-5" />
            Kirim bukti bayar
          </button>
        )}
        <div className={LIST}>
          {pushAvailable() && !following && (
            <ListRow
              icon={<BellRing />}
              title="Kabari saat siap"
              note="Bergetar dan berbunyi walau halaman ini ditutup"
              onClick={() => void follow(true)}
            />
          )}
          {needsHomeScreen() && (
            <ListRow
              icon={<BellRing />}
              title="Kabari saat siap di iPhone"
              note="Perlu ditambahkan ke layar utama dulu"
              onClick={() =>
                toast.info('Cara menyalakan notifikasi di iPhone', {
                  description:
                    'Ketuk tombol Bagikan di Safari, pilih Tambah ke Layar Utama, lalu buka halaman ini dari ikonnya.',
                  duration: 12_000,
                })
              }
            />
          )}
          <ListRow
            icon={<ReceiptText />}
            title={paid ? 'Lihat struk' : 'Rincian tagihan'}
            note={order.receiptNumber ?? order.receipt_number}
            onClick={() => setReceipt(true)}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            className={BUTTON.quiet}
            onClick={() => setView('landing')}
          >
            <Home size={18} />
            Beranda
          </button>
          <button
            type="button"
            className={manual ? BUTTON.quiet : BUTTON.main}
            onClick={() => setView('tracking')}
          >
            <Route size={18} />
            Lacak pesanan
          </button>
        </div>
      </div>
      <ReceiptSheet
        order={receipt ? order : null}
        onClose={() => setReceipt(false)}
      />
    </div>
  );
}
