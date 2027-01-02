import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  Loader2,
  Trash2,
  UserRound,
  Users,
  WalletCards,
} from 'lucide-react';
import { toast } from 'sonner';
import { MidtransPaymentModal } from '@/components/MidtransPaymentModal';
import { BUTTON, ConfirmSheet } from '@/components/ui/sheet';
import { findVoucher, type RequestError } from '@/data/api';
import { camel, placeOrder } from '@/data/store';
import { useDbQuery, type StoreSettings, type Voucher } from '@/hooks/db-hooks';
import { FORMAT_IDR } from '@/lib/utils';
import { isOnline, orderTotals, type PriceLine } from '../../../shared/pricing';
import ManualPaySheet from '../checkout/ManualPaySheet';
import MethodSheet from '../checkout/MethodSheet';
import OrderLines, { type CartLine } from '../checkout/OrderLines';
import PriceSummary from '../checkout/PriceSummary';
import SplitSheet, { type SplitConfig } from '../checkout/SplitSheet';
import VoucherPanel from '../checkout/VoucherPanel';
import { LIST, ListRow, PageHeader, Panel } from '../components/Panel';
import PlacePicker from '../components/PlacePicker';
import { proofMessage } from '../order-status';
import { howItWorks, PaymentLogo, type PaymentMethod } from '../payment-logo';

const CASH: PaymentMethod = {
  id: 'tunai',
  name: 'Bayar di kasir',
  category: 'tunai',
  provider: 'manual',
};
type Dialog = 'kosongkan' | 'metode' | 'patungan' | 'transfer' | null;

interface Props {
  setView: (view: string) => void;
  cart: CartLine[];
  setCart: (cart: CartLine[]) => void;
  updateCartQty: (cartId: string | number, delta: number) => void;
  customerName: string;
  customerPhone: string;
  onEditCustomer: () => void;
  tableNumber: string;
  setTableNumber: (place: string) => void;
  places: string[];
  appliedVoucher: Voucher | null;
  setAppliedVoucher: (voucher: Voucher | null) => void;
  splitConfig: SplitConfig | null;
  setSplitConfig: (config: SplitConfig | null) => void;
  setFinalOrderData: (data: {
    transaction: any;
    items: any[];
    paymentMethodName: string;
  }) => void;
}

export default function CheckoutView({
  setView,
  cart,
  setCart,
  updateCartQty,
  customerName,
  customerPhone,
  onEditCustomer,
  tableNumber,
  setTableNumber,
  places,
  appliedVoucher,
  setAppliedVoucher,
  splitConfig,
  setSplitConfig,
  setFinalOrderData,
}: Props) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [methodId, setMethodId] = useState('');
  const [processing, setProcessing] = useState(false);
  const [paying, setPaying] = useState<any>(null);

  const saved = useDbQuery<PaymentMethod>('paymentMethods');
  const vouchers = useDbQuery<Voucher>('vouchers');
  const store = useDbQuery<StoreSettings & Record<string, any>>(
    'storeSettings',
  )[0];
  const methods = useMemo(() => {
    const active = saved
      .filter((method) => method.isActive !== false)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    return active.length ? active : [CASH];
  }, [saved]);
  const method =
    methods.find((item) => String(item.id) === methodId) ??
    (methods.length === 1 ? methods[0] : null);

  const canSplit = store?.enableSplitBill !== false;
  const split = canSplit && splitConfig?.active ? splitConfig : null;
  const lines = useMemo<PriceLine[]>(
    () =>
      cart.map((item) => ({
        productId: String(item.id),
        quantity: item.qty,
        price: item.price,
        variants: (item.selectedVariants ?? []).reduce(
          (sum, variant) => sum + variant.price,
          0,
        ),
      })),
    [cart],
  );
  const sums = useMemo(
    () => orderTotals(lines, appliedVoucher, store, split ? null : method),
    [lines, appliedVoucher, store, split, method],
  );
  const total = sums.total;

  useEffect(() => {
    if (!cart.length && !processing && !paying) setView('menu');
  }, [cart.length, processing, paying, setView]);
  /** Voucher bisa diubah atau dihentikan admin setelah dipasang, jadi aturannya diambil lagi. */
  const checkVoucher = async () => {
    const code = appliedVoucher?.code;
    if (!code) return;
    try {
      setAppliedVoucher(camel((await findVoucher(code)).voucher));
    } catch (error) {
      if (!(error as RequestError).status) return;
      setAppliedVoucher(null);
      toast.info(`Voucher ${code} dilepas. ${(error as Error).message}`);
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- sengaja hanya saat kunci ini berubah
  useEffect(() => void checkVoucher(), []);
  // Pembagian lama tidak berlaku bila total tagihannya berubah.
  useEffect(() => {
    if (
      !split ||
      split.splits.reduce((sum, part) => sum + part.amount, 0) === total
    )
      return;
    setSplitConfig(null);
    toast.info('Total tagihan berubah. Atur ulang patungannya.');
  }, [split, total, setSplitConfig]);

  const submit = () =>
    placeOrder({
      customerName,
      whatsapp: customerPhone,
      table: tableNumber,
      methodId: String(method!.id),
      voucherCode: appliedVoucher?.code,
      expectedTotal: total,
      cart: cart as any,
    }).catch((error: RequestError) => {
      if (error.status === 409) void checkVoucher();
      throw error;
    });
  const finish = (order: any, view: string) => {
    setFinalOrderData({
      transaction: order,
      items: order.items,
      paymentMethodName: order.payment_method_name,
    });
    setAppliedVoucher(null);
    setView(view);
  };

  const pay = async () => {
    if (split) {
      setView('split');
      return;
    }
    if (!method) {
      setDialog('metode');
      return;
    }
    const online = isOnline(method);
    if (!online && method.category !== 'tunai') {
      setDialog('transfer');
      return;
    }
    setProcessing(true);
    try {
      const order = await submit();
      if (online) setPaying(order);
      setCart([]);
      if (!online) finish(order, 'success');
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setProcessing(false);
    }
  };
  const sendProof = async () => {
    setProcessing(true);
    // Dibuka sebelum menunggu server, karena browser memblokir jendela yang dibuka belakangan.
    const phone = String(store?.phone ?? '')
      .replace(/\D/g, '')
      .replace(/^0/, '62');
    const chat = phone ? window.open('', '_blank') : null;
    try {
      const order = await submit();
      if (chat)
        chat.location.href = `https://wa.me/${phone}?text=${encodeURIComponent(proofMessage(order))}`;
      setCart([]);
      setDialog(null);
      finish(order, 'success');
    } catch (error) {
      chat?.close();
      toast.error((error as Error).message);
    } finally {
      setProcessing(false);
    }
  };

  const items = cart.reduce((sum, item) => sum + item.qty, 0);
  return (
    <div className="flex min-h-[100dvh] flex-1 flex-col bg-slate-50 dark:bg-slate-950">
      <PageHeader
        title="Checkout"
        note={store?.outletName}
        onBack={() => setView('menu')}
      >
        <button
          type="button"
          aria-label="Kosongkan keranjang"
          onClick={() => setDialog('kosongkan')}
          className="grid size-11 place-items-center rounded-full text-slate-600 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-500/10"
        >
          <Trash2 size={20} />
        </button>
      </PageHeader>

      <div className="flex-1 space-y-3.5 p-4">
        <Panel>
          <div className="mb-3 flex items-center gap-3">
            <UserRound size={20} className="shrink-0 text-primary" />
            <p className="min-w-0 flex-1 truncate text-slate-900 dark:text-white">
              Atas nama <b>{customerName || 'Tamu'}</b>
            </p>
            <button
              type="button"
              onClick={onEditCustomer}
              className="-my-2 -mr-2 min-h-11 rounded-xl px-2 text-sm font-bold text-primary"
            >
              Ubah data
            </button>
          </div>
          <PlacePicker
            options={places}
            value={tableNumber}
            onChange={setTableNumber}
          />
        </Panel>

        <OrderLines
          cart={cart}
          onQuantity={updateCartQty}
          onAddMore={() => setView('menu')}
        />
        <VoucherPanel
          lines={lines}
          vouchers={vouchers}
          applied={appliedVoucher}
          onApply={setAppliedVoucher}
        />

        <section aria-label="Pembayaran" className={LIST}>
          {!split && (
            <button
              type="button"
              onClick={() => setDialog('metode')}
              className="flex min-h-[4.5rem] w-full items-center gap-3.5 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              {method ? (
                <PaymentLogo method={method} className="size-11" />
              ) : (
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
                  <WalletCards size={20} />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-slate-900 dark:text-white">
                  {method?.name ?? 'Pilih cara bayar'}
                </span>
                <span className="mt-0.5 block text-sm leading-snug text-slate-600 dark:text-slate-400">
                  {method ? howItWorks(method) : 'Tunai, QRIS, atau transfer'}
                </span>
              </span>
              <ChevronRight size={18} className="shrink-0 text-slate-400" />
            </button>
          )}
          {canSplit && (
            <ListRow
              icon={<Users />}
              title="Patungan"
              note={
                split
                  ? `Dibagi ${split.numPeople} orang`
                  : 'Bagi tagihan dengan teman'
              }
              onClick={() => setDialog('patungan')}
            />
          )}
          {split && (
            <button
              type="button"
              onClick={() => setSplitConfig(null)}
              className="flex min-h-12 w-full items-center justify-center text-sm font-bold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
            >
              Batalkan patungan
            </button>
          )}
        </section>

        <PriceSummary
          sums={sums}
          items={items}
          taxPercentage={store?.taxPercentage}
        />
      </div>

      <div className="sticky bottom-0 z-30 border-t border-slate-200/80 bg-white/95 px-4 pb-[calc(0.875rem+env(safe-area-inset-bottom))] pt-3.5 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95">
        <div className="flex items-center gap-4">
          <p className="shrink-0 text-sm text-slate-600 dark:text-slate-400">
            Total
            <b className="block text-lg leading-tight tabular-nums text-slate-900 dark:text-white">
              {FORMAT_IDR(total)}
            </b>
          </p>
          <button
            type="button"
            disabled={processing || !cart.length}
            onClick={() => void pay()}
            className={BUTTON.main}
          >
            {processing ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Memproses
              </>
            ) : (
              <>
                {split ? 'Lanjut ke patungan' : 'Pesan sekarang'}
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </div>
      </div>

      {dialog === 'kosongkan' && (
        <ConfirmSheet
          title="Kosongkan keranjang?"
          note="Semua menu yang sudah dipilih akan dihapus."
          action="Kosongkan"
          onConfirm={() => {
            setDialog(null);
            setCart([]);
          }}
          onClose={() => setDialog(null)}
        />
      )}
      <MethodSheet
        open={dialog === 'metode'}
        onClose={() => setDialog(null)}
        methods={methods}
        value={String(method?.id ?? '')}
        onChange={setMethodId}
      />
      <SplitSheet
        open={dialog === 'patungan'}
        onClose={() => setDialog(null)}
        // Patungan dihitung tanpa biaya pembayaran online, sama seperti di server.
        total={orderTotals(lines, appliedVoucher, store, null).total}
        current={split}
        qris={methods.some(
          (item) => item.category === 'qris' && isOnline(item),
        )}
        onSave={setSplitConfig}
      />
      <ManualPaySheet
        open={dialog === 'transfer'}
        method={method}
        total={total}
        busy={processing}
        onConfirm={() => void sendProof()}
        onClose={() => setDialog(null)}
      />
      <MidtransPaymentModal
        isOpen={!!paying}
        orderId={paying?.id}
        paymentType={method?.category}
        amount={paying?.total ?? 0}
        customerName={customerName}
        onPaid={(order) => {
          setPaying(null);
          finish({ ...paying, ...order }, 'success');
        }}
        onUnpaid={() => {
          setPaying(null);
          finish(paying, 'history');
          toast.info(
            'Pesanan tersimpan. Selesaikan pembayarannya dari Riwayat dalam 30 menit.',
          );
        }}
      />
    </div>
  );
}
