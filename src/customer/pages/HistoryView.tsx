import { useMemo, useState } from 'react';
import { ReceiptText, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { MidtransPaymentModal } from '@/components/MidtransPaymentModal';
import { ConfirmSheet } from '@/components/ui/sheet';
import WhatsAppIcon from '@/components/ui/WhatsAppIcon';
import { cancelOrder, useStore } from '@/data/store';
import { useDbQuery, type StoreSettings } from '@/hooks/db-hooks';
import { FORMAT_IDR, openWhatsApp } from '@/lib/utils';
import ReceiptSheet from '@/receipt/ReceiptSheet';
import { placeText } from '../../../shared/place';
import { PageHeader, Panel } from '../components/Panel';
import { proofMessage, StatusPill } from '../order-status';

const STEP = 10;
const when = (value: string) =>
  new Date(value).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
const online = (order: any) =>
  order.status === 'belum lunas' &&
  (!!order.split || order.paymentChannel === 'online');
const cancellable = (order: any) =>
  order.status === 'belum lunas' &&
  order.kitchenStatus === 'pending' &&
  !order.payments?.length;
/** Masih ada yang harus dilakukan pelanggan untuk pesanan ini. */
const waiting = (order: any) =>
  online(order) ||
  cancellable(order) ||
  (order.status === 'belum lunas' && order.paymentChannel === 'manual');
const left = (order: any) => order.total - (order.paymentAmount || 0);

/** Semua pesanan dari perangkat ini. */
export default function HistoryView({
  setView,
  customerName,
  onReorder,
}: {
  setView: (view: string) => void;
  customerName: string;
  /** Mengisi keranjang dengan isi pesanan lama. */
  onReorder: (order: any) => void;
}) {
  const loading = !useStore((state) => state.ordersLoaded);
  const store = useDbQuery<StoreSettings>('storeSettings')[0];
  const all = useDbQuery<any>('transactions');
  const methods = useDbQuery<any>('paymentMethods');
  const [limit, setLimit] = useState(STEP);
  const [receipt, setReceipt] = useState<any>(null);
  const [paying, setPaying] = useState<{
    order: any;
    split: number;
    amount: number;
  } | null>(null);
  const [asking, setAsking] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const orders = useMemo(
    () => [...all].sort((a, b) => Date.parse(b.date) - Date.parse(a.date)),
    [all],
  );

  /** Patungan dibayar per bagian, pesanan biasa sekaligus. */
  const pay = (order: any) => {
    if (!order.split) {
      setPaying({ order, split: 0, amount: left(order) });
      return;
    }
    const index = order.split.findIndex(
      (_: unknown, at: number) =>
        !order.payments?.some((payment: any) => payment.split === at + 1),
    );
    const part = order.split[index];
    if (!part || part.method === 'tunai' || part.amount > left(order)) {
      toast.info('Sisa tagihan dibayar di kasir.');
      return;
    }
    setPaying({ order, split: index + 1, amount: part.amount });
  };
  const cancel = async () => {
    setBusy(true);
    try {
      const result = await cancelOrder(asking.id, true);
      if (result.status === 'batal') toast.success('Pesanan dibatalkan.');
      else
        toast.info('Pembayarannya sudah masuk, jadi pesanan tetap diproses.');
      setAsking(null);
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const proof = (order: any) => {
    if (!openWhatsApp(store?.phone, proofMessage(order)))
      toast.error('Nomor WhatsApp outlet belum diatur.');
  };

  return (
    <div className="flex min-h-[100dvh] flex-1 flex-col bg-slate-50 dark:bg-slate-950">
      <PageHeader title="Riwayat pesanan" onBack={() => setView('others')} />
      <div className="flex-1 p-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        {loading && !orders.length ? (
          <div role="status" aria-label="Memuat riwayat" className="space-y-3">
            {[1, 2, 3].map((index) => (
              <div
                key={index}
                className="h-36 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800"
              />
            ))}
          </div>
        ) : !orders.length ? (
          <div className="px-6 py-24 text-center">
            <ReceiptText
              size={48}
              strokeWidth={1.25}
              className="mx-auto text-slate-400"
            />
            <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
              Belum ada pesanan
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Pesanan dari perangkat ini tersimpan di sini.
            </p>
            <button
              type="button"
              onClick={() => setView('menu')}
              className="mt-6 h-12 rounded-2xl bg-primary px-8 font-bold text-white"
            >
              Lihat menu
            </button>
          </div>
        ) : (
          <ul className="space-y-3">
            {orders.slice(0, limit).map((order) => (
              <li key={order.id}>
                <Panel>
                  <button
                    type="button"
                    onClick={() => setReceipt(order)}
                    className="-m-1 block w-[calc(100%+0.5rem)] rounded-2xl p-1 text-left"
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <b className="block truncate text-slate-900 dark:text-white">
                          {order.receiptNumber}
                        </b>
                        <span className="block text-sm text-slate-600 dark:text-slate-400">
                          {when(order.date)}
                        </span>
                      </span>
                      <StatusPill order={order} />
                    </span>
                    <span className="mt-3 line-clamp-2 block text-sm leading-snug text-slate-600 dark:text-slate-300">
                      {order.items
                        .map(
                          (item: any) => `${item.quantity} ${item.productName}`,
                        )
                        .join(', ')}
                    </span>
                    <span className="mt-3 flex items-baseline justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <span className="text-sm text-slate-600 dark:text-slate-400">
                        {placeText(order.tableNumber)}
                      </span>
                      <b className="text-lg tabular-nums text-slate-900 dark:text-white">
                        {FORMAT_IDR(order.total)}
                      </b>
                    </span>
                  </button>
                  {waiting(order) || (
                    <button
                      type="button"
                      onClick={() => onReorder(order)}
                      className="mt-3.5 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary/10 text-[15px] font-bold text-primary"
                    >
                      <RotateCcw size={18} />
                      Pesan lagi
                    </button>
                  )}
                  {waiting(order) && (
                    <div className="mt-3.5 flex gap-2.5">
                      {cancellable(order) && (
                        <button
                          type="button"
                          onClick={() => setAsking(order)}
                          className="h-12 flex-1 rounded-2xl bg-slate-100 px-3 text-[15px] font-semibold text-red-700 dark:bg-slate-800 dark:text-red-300"
                        >
                          Batalkan
                        </button>
                      )}
                      {online(order) && (
                        <button
                          type="button"
                          onClick={() => pay(order)}
                          className="h-12 flex-[1.6] rounded-2xl bg-primary px-3 text-[15px] font-bold text-white"
                        >
                          Lanjut bayar
                        </button>
                      )}
                      {order.paymentChannel === 'manual' &&
                        order.status === 'belum lunas' && (
                          <button
                            type="button"
                            onClick={() => proof(order)}
                            className="flex h-12 flex-[1.6] items-center justify-center gap-2 rounded-2xl bg-[#128C4B] px-3 text-[15px] font-bold text-white"
                          >
                            <WhatsAppIcon className="size-5" />
                            Kirim bukti
                          </button>
                        )}
                    </div>
                  )}
                </Panel>
              </li>
            ))}
          </ul>
        )}
        {orders.length > limit && (
          <button
            type="button"
            onClick={() => setLimit(limit + STEP)}
            className="mt-4 h-12 w-full rounded-2xl border border-slate-200 bg-white font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            Tampilkan lagi
          </button>
        )}
      </div>

      <ReceiptSheet order={receipt} onClose={() => setReceipt(null)} />
      {asking && (
        <ConfirmSheet
          title="Batalkan pesanan ini?"
          note={`${asking.receiptNumber} tidak bisa dikembalikan setelah dibatalkan.`}
          action="Batalkan"
          busy={busy}
          onConfirm={() => void cancel()}
          onClose={() => setAsking(null)}
        />
      )}
      <MidtransPaymentModal
        isOpen={!!paying}
        orderId={paying?.order.id}
        split={paying?.split}
        paymentType={
          paying?.order.split
            ? 'qris'
            : methods.find(
                (method) => method.id === paying?.order.paymentMethodId,
              )?.category
        }
        amount={paying?.amount ?? 0}
        customerName={customerName}
        onPaid={() => {
          setPaying(null);
          toast.success('Pembayaran berhasil.');
        }}
        onUnpaid={() => {
          setPaying(null);
          toast.info('Pembayaran belum masuk.');
        }}
      />
    </div>
  );
}
