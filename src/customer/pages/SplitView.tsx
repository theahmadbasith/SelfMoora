import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Loader2, QrCode } from 'lucide-react';
import { toast } from 'sonner';
import { MidtransPaymentModal } from '@/components/MidtransPaymentModal';
import { RpIcon } from '@/components/ui/RpIcon';
import { BUTTON, Sheet } from '@/components/ui/sheet';
import { cancelOrder, placeOrder } from '@/data/store';
import { useDbQuery, type Voucher } from '@/hooks/db-hooks';
import { cn, FORMAT_IDR } from '@/lib/utils';
import type { CartLine } from '../checkout/OrderLines';
import type { SplitConfig, SplitMethod } from '../checkout/SplitSheet';
import { LIST, PageHeader } from '../components/Panel';

/** Pesanan patungan yang sedang dibayar, supaya tetap terbuka setelah halaman dimuat ulang. */
const KEY = 'moora_split_tx_id';

interface Props {
  setView: (view: string) => void;
  cart: CartLine[];
  setCart: (cart: CartLine[]) => void;
  customerName: string;
  customerPhone: string;
  tableNumber: string;
  appliedVoucher: Voucher | null;
  splitConfig: SplitConfig | null;
  setSplitConfig: (config: SplitConfig | null) => void;
  setFinalOrderData: (data: {
    transaction: any;
    items: any[];
    paymentMethodName: string;
  }) => void;
}
interface Part {
  amount: number;
  method: SplitMethod;
}

export default function SplitView({
  setView,
  cart,
  setCart,
  customerName,
  customerPhone,
  tableNumber,
  appliedVoucher,
  splitConfig,
  setSplitConfig,
  setFinalOrderData,
}: Props) {
  const [busy, setBusy] = useState(false);
  const started = useRef(false);
  const [orderId, setOrderId] = useState<string | null>(() =>
    sessionStorage.getItem(KEY),
  );
  const order = useDbQuery<any>('transactions').find(
    (item) => item.id === orderId,
  );
  const [online, setOnline] = useState<number | null>(null);
  const [cash, setCash] = useState<number | null>(null);

  const parts = useMemo<Part[]>(
    () =>
      order?.split ??
      splitConfig?.splits.map((part) => ({
        amount: part.amount,
        method: part.paymentMethod,
      })) ??
      [],
    [order, splitConfig],
  );
  const total =
    order?.total ?? parts.reduce((sum, part) => sum + part.amount, 0);

  // Pembayaran online membawa nomor bagian. Pembayaran di kasir dicocokkan dari nominalnya.
  const paid = useMemo<boolean[]>(() => {
    if (order?.status === 'lunas') return parts.map(() => true);
    const payments = [...(order?.payments ?? [])];
    const take = (match: (payment: any) => boolean) => {
      const index = payments.findIndex(match);
      return index >= 0 && payments.splice(index, 1).length > 0;
    };
    const byNumber = parts.map((_, index) =>
      take((payment) => payment.split === index + 1),
    );
    return parts.map(
      (part, index) =>
        byNumber[index] ||
        take(
          (payment) =>
            !payment.split && Math.abs(payment.amount - part.amount) <= 2,
        ),
    );
  }, [order, parts]);
  const done = paid.filter(Boolean).length;
  const allPaid = parts.length > 0 && done === parts.length;

  useEffect(() => {
    if (orderId || started.current) return;
    if (!cart.length || !splitConfig) {
      setView('menu');
      return;
    }
    started.current = true;
    setBusy(true);
    placeOrder({
      id: crypto.randomUUID(),
      customerName,
      whatsapp: customerPhone,
      table: tableNumber,
      voucherCode: appliedVoucher?.code,
      expectedTotal: splitConfig.splits.reduce(
        (sum, part) => sum + part.amount,
        0,
      ),
      cart: cart as any,
      split: splitConfig.splits.map((part) => ({
        amount: part.amount,
        method: part.paymentMethod,
      })),
    })
      .then((created) => {
        sessionStorage.setItem(KEY, created.id);
        setOrderId(created.id);
        setFinalOrderData({
          transaction: created,
          items: created.items,
          paymentMethodName: 'Patungan',
        });
      })
      .catch((error) => {
        toast.error((error as Error).message);
        setView('checkout');
      })
      .finally(() => setBusy(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const leave = useCallback(
    (view: string) => {
      sessionStorage.removeItem(KEY);
      setView(view);
      setSplitConfig(null);
    },
    [setView, setSplitConfig],
  );

  useEffect(() => {
    if (!allPaid || !order) return;
    setFinalOrderData({
      transaction: order,
      items: order.items,
      paymentMethodName: 'Patungan',
    });
    setCart([]);
    const timer = setTimeout(() => leave('success'), 1500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allPaid]);

  const back = async () => {
    if (!orderId) {
      setView('checkout');
      return;
    }
    // Sudah ada yang membayar, jadi pesanannya jalan terus dan sisanya bisa dibayar belakangan.
    if (done > 0) {
      setCart([]);
      leave('tracking');
      return;
    }
    setBusy(true);
    try {
      const result = await cancelOrder(orderId, true);
      if (result.status !== 'batal') {
        setCart([]);
        leave('tracking');
        return;
      }
      sessionStorage.removeItem(KEY);
      toast.success('Patungan dibatalkan.');
      setView('checkout');
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-[100dvh] flex-1 flex-col bg-slate-50 dark:bg-slate-950">
      <PageHeader
        title="Bayar patungan"
        note={order?.receipt_number}
        disabled={busy}
        onBack={() => void back()}
      />
      <div className="flex-1 space-y-4 p-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <section className="rounded-3xl bg-primary p-5 text-center text-white">
          <p className="text-sm">Total tagihan</p>
          <p className="mt-1 text-3xl font-extrabold tabular-nums">
            {FORMAT_IDR(total)}
          </p>
          <div
            role="progressbar"
            aria-label="Bagian yang sudah lunas"
            aria-valuemin={0}
            aria-valuemax={parts.length}
            aria-valuenow={done}
            className="mx-auto mt-4 h-2 max-w-xs overflow-hidden rounded-full bg-white/25"
          >
            <div
              className="h-full rounded-full bg-white transition-[width] duration-500"
              style={{
                width: `${parts.length ? (done / parts.length) * 100 : 0}%`,
              }}
            />
          </div>
          <p role="status" className="mt-2 text-sm">
            {allPaid
              ? 'Semua bagian lunas. Pesanan diproses.'
              : `${done} dari ${parts.length} orang sudah bayar`}
          </p>
        </section>

        <ul className={LIST}>
          {parts.map((part, index) => (
            <li
              key={index}
              className="flex min-h-[5rem] items-center gap-3.5 p-4"
            >
              <span
                className={cn(
                  'grid size-11 shrink-0 place-items-center rounded-2xl',
                  paid[index]
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'bg-primary/10 text-primary',
                )}
              >
                {paid[index] ? (
                  <CheckCircle2 size={22} />
                ) : part.method === 'qris' ? (
                  <QrCode size={20} />
                ) : (
                  <RpIcon size={20} />
                )}
              </span>
              <p className="min-w-0 flex-1">
                <span className="block text-sm text-slate-500 dark:text-slate-400">
                  Orang ke-{index + 1},{' '}
                  {part.method === 'qris' ? 'QRIS' : 'tunai'}
                </span>
                <b className="block text-lg leading-tight tabular-nums text-slate-900 dark:text-white">
                  {FORMAT_IDR(part.amount)}
                </b>
              </p>
              {paid[index] ? (
                <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                  Lunas
                </span>
              ) : (
                <button
                  type="button"
                  disabled={busy || !orderId}
                  onClick={() =>
                    part.method === 'tunai' ? setCash(index) : setOnline(index)
                  }
                  className="flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white active:scale-95 disabled:opacity-50"
                >
                  {!orderId && <Loader2 size={16} className="animate-spin" />}
                  Bayar
                </button>
              )}
            </li>
          ))}
        </ul>
        {!allPaid && (
          <p className="px-2 text-center text-sm text-slate-500 dark:text-slate-400">
            Halaman ini diperbarui sendiri setiap ada pembayaran yang masuk.
          </p>
        )}
      </div>

      <MidtransPaymentModal
        isOpen={online !== null}
        orderId={orderId ?? undefined}
        split={(online ?? 0) + 1}
        amount={online === null ? 0 : (parts[online]?.amount ?? 0)}
        customerName={customerName}
        onPaid={() => {
          toast.success(`Bagian orang ke-${(online ?? 0) + 1} lunas.`);
          setOnline(null);
          setCart([]);
        }}
        onUnpaid={() => {
          setOnline(null);
          toast.info('Pembayaran belum masuk.');
        }}
      />
      <Sheet
        open={cash !== null}
        onClose={() => setCash(null)}
        title="Bayar di kasir"
        note="Tunjukkan nomor ini ke kasir."
        footer={
          <button
            type="button"
            className={BUTTON.main}
            onClick={() => setCash(null)}
          >
            Mengerti
          </button>
        }
      >
        <div className="rounded-2xl bg-slate-100 p-5 text-center dark:bg-slate-800">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Nomor pesanan
          </p>
          <p className="mt-0.5 break-all text-xl font-extrabold">
            {order?.receipt_number ?? '-'}
          </p>
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
            Bagian orang ke-{(cash ?? 0) + 1}
          </p>
          <p className="mt-0.5 text-3xl font-extrabold tabular-nums text-primary">
            {FORMAT_IDR(cash === null ? 0 : (parts[cash]?.amount ?? 0))}
          </p>
        </div>
      </Sheet>
    </div>
  );
}
