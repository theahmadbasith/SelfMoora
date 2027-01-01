import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Check,
  ChefHat,
  ClipboardCheck,
  Package,
  PackageOpen,
  Plus,
  ReceiptText,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { BUTTON } from '@/components/ui/sheet';
import WhatsAppIcon from '@/components/ui/WhatsAppIcon';
import { isOpenOrder, useStore } from '@/data/store';
import { useDbQuery, type StoreSettings } from '@/hooks/db-hooks';
import { cn, FORMAT_IDR, openWhatsApp } from '@/lib/utils';
import ReceiptSheet from '@/receipt/ReceiptSheet';
import { placeText } from '../../../shared/place';
import { stepNow, type Stage } from '../../../shared/tracking';
import { LIST, ListRow, Panel } from '../components/Panel';
import { proofMessage, stepsOf } from '../order-status';

const ICONS: Record<Stage, LucideIcon> = {
  diproses: ClipboardCheck,
  dimasak: ChefHat,
  disiapkan: Package,
  siap: BellRing,
  diantarkan: Sparkles,
};

/** Yang perlu dilakukan pelanggan sebelum pesanannya diproses. */
const WAITING: Record<string, { title: string; note: string }> = {
  online: {
    title: 'Selesaikan pembayaran',
    note: 'Pesanan diproses begitu pembayarannya masuk.',
  },
  manual: {
    title: 'Menunggu konfirmasi kasir',
    note: 'Kirim bukti bayar ke outlet. Kasir akan memeriksanya.',
  },
  kasir: {
    title: 'Bayar di kasir',
    note: 'Tunjukkan nomor antrian ini ke kasir.',
  },
};

export default function TrackingView({
  setView,
  focusId,
}: {
  setView: (view: string) => void;
  focusId?: string;
}) {
  const loading = !useStore((state) => state.ordersLoaded);
  const store = useDbQuery<StoreSettings>('storeSettings')[0];
  const all = useDbQuery<any>('transactions');
  const [chosen, setChosen] = useState(focusId);
  const [receipt, setReceipt] = useState(false);
  const orders = useMemo(
    () =>
      all
        .filter(isOpenOrder)
        .sort((a, b) => Date.parse(b.date) - Date.parse(a.date)),
    [all],
  );
  const order = orders.find((item) => item.id === chosen) ?? orders[0];
  const paid = order?.status === 'lunas';

  const wasPaid = useRef<Record<string, boolean>>({});
  useEffect(() => {
    if (!order) return;
    if (wasPaid.current[order.id] === false && paid)
      toast.success('Pembayaran diterima. Pesanan diproses.');
    wasPaid.current[order.id] = paid;
  }, [order, paid]);

  if (!order) {
    return (
      <div className="flex min-h-[100dvh] flex-1 flex-col items-center justify-center bg-slate-50 p-8 pb-36 text-center dark:bg-slate-950">
        {loading ? (
          <div
            role="status"
            aria-label="Memuat pesanan"
            className="h-64 w-full max-w-sm animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800"
          />
        ) : (
          <>
            <PackageOpen
              size={52}
              strokeWidth={1.25}
              className="text-slate-400"
            />
            <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
              Belum ada pesanan berjalan
            </h1>
            <p className="mt-1.5 max-w-xs text-slate-500 dark:text-slate-400">
              Setelah memesan, statusnya bisa diikuti di sini.
            </p>
            <button
              type="button"
              onClick={() => setView('menu')}
              className="mt-6 h-12 rounded-2xl bg-primary px-8 font-bold text-white"
            >
              Lihat menu
            </button>
          </>
        )}
      </div>
    );
  }

  const steps = stepsOf(order, store);
  const now = stepNow(steps, order.kitchenStatus);
  const finished = order.kitchenStatus === 'diantarkan';
  // Kasir bisa menerima pesanan sebelum dibayar. Statusnya tetap perlu terlihat.
  const accepted =
    paid || (!!order.kitchenStatus && order.kitchenStatus !== 'pending');
  const waiting = WAITING[order.paymentChannel] ?? WAITING.kasir;
  const chat = (text: string) => {
    if (!openWhatsApp(store?.phone, text))
      toast.error('Nomor WhatsApp outlet belum diatur.');
  };

  return (
    <div className="flex-1 space-y-4 bg-slate-50 p-4 pb-36 dark:bg-slate-950">
      <h1 className="px-1 pt-2 text-xl font-bold text-slate-900 dark:text-white">
        Pesanan Anda
      </h1>
      {orders.length > 1 && (
        <div
          role="group"
          aria-label="Pesanan berjalan"
          className="scrollbar-hide -mx-4 flex gap-2 overflow-x-auto px-4"
        >
          {orders.map((item, index) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.id === order.id}
              onClick={() => setChosen(item.id)}
              className={cn(
                'h-11 shrink-0 rounded-full border px-4 text-sm font-semibold',
                item.id === order.id
                  ? 'border-primary bg-primary text-white'
                  : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
              )}
            >
              Antrian {item.queueNumber ?? index + 1}
            </button>
          ))}
        </div>
      )}

      <section className="flex items-end justify-between gap-4 rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-700 p-5 text-white">
        <p className="text-sm text-blue-100">
          Nomor antrian
          <b className="mt-1 block text-5xl font-extrabold leading-none tabular-nums text-white">
            {order.queueNumber ?? '-'}
          </b>
        </p>
        <p className="min-w-0 text-right text-sm text-blue-100">
          <b className="block text-base text-white">
            {placeText(order.tableNumber)}
          </b>
          <span className="break-all">{order.receiptNumber}</span>
        </p>
      </section>

      {!accepted ? (
        <Panel className="text-center">
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Total tagihan
          </p>
          <p className="text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {FORMAT_IDR(order.total)}
          </p>
          <h2 className="mt-5 text-lg font-bold text-slate-900 dark:text-white">
            {waiting.title}
          </h2>
          <p className="mx-auto mb-1 mt-1 max-w-xs text-sm text-slate-500 dark:text-slate-400">
            {waiting.note}
          </p>
          {order.paymentChannel === 'online' && (
            <button
              type="button"
              className={`${BUTTON.main} mt-4`}
              onClick={() => setView('history')}
            >
              Bayar sekarang
            </button>
          )}
          {order.paymentChannel === 'manual' && (
            <button
              type="button"
              className={`${BUTTON.main} mt-4 !bg-[#128C4B]`}
              onClick={() => chat(proofMessage(order))}
            >
              <WhatsAppIcon className="size-5" />
              Kirim bukti bayar
            </button>
          )}
        </Panel>
      ) : (
        <Panel title="Status">
          <ol className="relative">
            {steps.map((step, index) => {
              const done = finished || index < now;
              const active = !finished && index === now;
              const Icon = done ? Check : ICONS[step.id];
              return (
                <li
                  key={step.id}
                  aria-current={active ? 'step' : undefined}
                  className="relative flex gap-4 pb-6 last:pb-1"
                >
                  {index < steps.length - 1 && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'absolute bottom-0 left-[1.3125rem] top-11 w-0.5',
                        done ? 'bg-primary' : 'bg-slate-200 dark:bg-slate-700',
                      )}
                    />
                  )}
                  <span
                    className={cn(
                      'relative grid size-11 shrink-0 place-items-center rounded-full',
                      done
                        ? 'bg-primary text-white'
                        : active
                          ? 'bg-primary/10 text-primary ring-2 ring-primary'
                          : 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500',
                    )}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full ring-2 ring-primary/60 motion-safe:animate-ping"
                      />
                    )}
                    <Icon size={20} />
                  </span>
                  <div className="min-w-0 pt-2">
                    <h3
                      className={cn(
                        'font-semibold leading-snug',
                        done || active
                          ? 'text-slate-900 dark:text-white'
                          : 'text-slate-500 dark:text-slate-400',
                      )}
                    >
                      {step.title}
                    </h3>
                    {(active || (finished && index === steps.length - 1)) && (
                      <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                        {step.note}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </Panel>
      )}

      <div className={LIST}>
        <ListRow
          icon={<ReceiptText />}
          title={paid ? 'Lihat struk' : 'Rincian tagihan'}
          note={`${order.items.reduce((sum: number, item: any) => sum + item.quantity, 0)} item, ${FORMAT_IDR(order.total)}`}
          onClick={() => setReceipt(true)}
        />
        <ListRow
          icon={<WhatsAppIcon brand />}
          title="Tanya outlet"
          note="Kirim pesan lewat WhatsApp"
          onClick={() =>
            chat(
              `Halo, saya ingin menanyakan pesanan *${order.receiptNumber}* (${placeText(order.tableNumber)}). Terima kasih.`,
            )
          }
        />
        <ListRow
          icon={<Plus />}
          title="Pesan lagi"
          note="Tambah menu lain"
          onClick={() => setView('menu')}
        />
      </div>
      <ReceiptSheet
        order={receipt ? order : null}
        onClose={() => setReceipt(false)}
      />
    </div>
  );
}
