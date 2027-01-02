import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Landmark,
  Loader2,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { startPayment } from '@/data/api';
import { refreshPayment } from '@/data/store';
import { BUTTON, Sheet } from '@/components/ui/sheet';
import { FORMAT_IDR } from '@/lib/utils';

declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        options: Record<string, (result?: unknown) => void>,
      ) => void;
    };
  }
}

interface Choice {
  id: string;
  name: string;
  channel: string;
  icon?: string;
  desc?: string;
}
const WALLETS: Choice[] = [
  {
    id: 'gopay',
    name: 'GoPay',
    channel: 'gopay',
    icon: '/ico/gopay.svg',
    desc: 'Bayar lewat aplikasi Gojek atau GoPay',
  },
  {
    id: 'shopeepay',
    name: 'ShopeePay',
    channel: 'shopeepay',
    icon: '/ico/shopeepay.svg',
    desc: 'Bayar lewat aplikasi Shopee',
  },
  {
    id: 'ovo',
    name: 'OVO',
    channel: 'other_qris',
    icon: '/ico/ovo.svg',
    desc: 'Pindai QRIS dengan aplikasi OVO',
  },
  {
    id: 'dana',
    name: 'DANA',
    channel: 'other_qris',
    icon: '/ico/dana.svg',
    desc: 'Pindai QRIS dengan aplikasi DANA',
  },
  {
    id: 'linkaja',
    name: 'LinkAja',
    channel: 'other_qris',
    icon: '/ico/linkaja.svg',
    desc: 'Pindai QRIS dengan aplikasi LinkAja',
  },
];
const BANKS: Choice[] = [
  { id: 'bca', name: 'BCA', channel: 'bca_va', icon: '/ico/bca.svg' },
  { id: 'bni', name: 'BNI', channel: 'bni_va', icon: '/ico/bni.svg' },
  { id: 'bri', name: 'BRI', channel: 'bri_va', icon: '/ico/bri.svg' },
  {
    id: 'mandiri',
    name: 'Mandiri',
    channel: 'echannel',
    icon: '/ico/mandiri.svg',
  },
  { id: 'permata', name: 'Permata', channel: 'permata_va' },
  { id: 'cimb', name: 'CIMB Niaga', channel: 'cimb_va' },
  {
    id: 'seabank',
    name: 'SeaBank',
    channel: 'other_va',
    icon: '/ico/seabank.svg',
  },
  { id: 'lain', name: 'Bank lain', channel: 'other_va' },
];

let script: Promise<void> | null = null;
function loadSnap(production: boolean, clientKey: string) {
  script ??= new Promise<void>((resolve, reject) => {
    const el = document.createElement('script');
    el.src = `https://app.${production ? '' : 'sandbox.'}midtrans.com/snap/snap.js`;
    el.dataset.clientKey = clientKey;
    el.onload = () => resolve();
    el.onerror = () => {
      script = null;
      el.remove();
      reject(
        new Error('Halaman pembayaran gagal dimuat. Periksa internet Anda.'),
      );
    };
    document.head.append(el);
  });
  return script;
}

export interface MidtransPaymentModalProps {
  isOpen: boolean;
  orderId?: string;
  /** Bagian split bill, mulai dari 1. Nol berarti seluruh tagihan. */
  split?: number;
  paymentType?: string | null;
  amount: number;
  customerName?: string | null;
  onPaid: (order: any) => void;
  /** Halaman pembayaran ditutup sebelum uangnya masuk. */
  onUnpaid: () => void;
}

const isPaid = (order: any, split: number) =>
  order.status === 'lunas' ||
  (split > 0 && order.payments?.some((p: any) => p.split === split));

/** Lunas hanya ditentukan server setelah bertanya ke Midtrans, bukan dari jawaban halaman pembayaran. */
export function MidtransPaymentModal({
  isOpen,
  orderId,
  split = 0,
  paymentType,
  amount,
  customerName,
  onPaid,
  onUnpaid,
}: MidtransPaymentModalProps) {
  const choices =
    paymentType === 'e-wallet'
      ? WALLETS
      : paymentType === 'transfer'
        ? BANKS
        : null;
  const [step, setStep] = useState<
    'choose' | 'loading' | 'snap' | 'checking' | 'paid' | 'error'
  >('loading');
  const [error, setError] = useState('');
  const callbacks = useRef({ onPaid, onUnpaid });
  callbacks.current = { onPaid, onUnpaid };
  const lastChannel = useRef<string | null>(null);

  const check = useCallback(
    async (expected: boolean) => {
      setStep('checking');
      for (let i = 0; i < (expected ? 6 : 1); i++) {
        try {
          const { order } = await refreshPayment(orderId!);
          if (isPaid(order, split)) {
            setStep('paid');
            setTimeout(() => callbacks.current.onPaid(order), 1000);
            return;
          }
        } catch (e) {
          console.warn('[bayar]', (e as Error).message);
        }
        if (expected) await new Promise((r) => setTimeout(r, 2500));
      }
      callbacks.current.onUnpaid();
    },
    [orderId, split],
  );

  const pay = useCallback(
    async (channel: string | null) => {
      lastChannel.current = channel;
      setStep('loading');
      setError('');
      try {
        const { token, clientKey, production } = await startPayment(
          orderId!,
          split,
          channel,
        );
        await loadSnap(production, clientKey);
        if (!window.snap)
          throw new Error('Halaman pembayaran belum siap. Coba lagi.');
        setStep('snap');
        window.snap.pay(token, {
          onSuccess: () => void check(true),
          onPending: () => void check(false),
          onClose: () => void check(false),
          onError: () => {
            setError('Pembayaran ditolak. Coba lagi atau pilih metode lain.');
            setStep('error');
          },
        });
      } catch (e) {
        setError((e as Error).message);
        setStep('error');
      }
    },
    [orderId, split, check],
  );

  useEffect(() => {
    if (!isOpen || !orderId) return;
    if (choices) setStep('choose');
    else void pay(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, orderId, split]);

  const busy = step === 'loading' || step === 'checking' || step === 'paid';
  const close = () => {
    if (!busy) void check(false);
  };

  const wallet = paymentType === 'e-wallet';
  return (
    // Lembar ditutup selama halaman Midtrans terbuka supaya tidak menghalangi sentuhan.
    <Sheet
      open={isOpen && step !== 'snap'}
      onClose={close}
      locked={busy}
      title="Pembayaran online"
      note={
        choices && step === 'choose'
          ? wallet
            ? 'Pilih dompet digital.'
            : 'Pilih bank tujuan transfer.'
          : customerName
            ? `Atas nama ${customerName}`
            : undefined
      }
      footer={
        step === 'choose' ? (
          <button type="button" className={BUTTON.quiet} onClick={close}>
            Bayar nanti
          </button>
        ) : step === 'error' ? (
          <div className="grid grid-cols-2 gap-3">
            <button type="button" className={BUTTON.quiet} onClick={close}>
              Bayar nanti
            </button>
            <button
              type="button"
              className={BUTTON.main}
              onClick={() => void pay(lastChannel.current)}
            >
              <RefreshCw size={18} />
              Coba lagi
            </button>
          </div>
        ) : undefined
      }
    >
      <div className="rounded-2xl bg-primary/10 p-4 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Total tagihan
        </p>
        <p className="text-2xl font-extrabold tabular-nums">
          {FORMAT_IDR(amount)}
        </p>
      </div>
      {step === 'choose' && choices && (
        <ul
          className={
            wallet ? 'mt-4 space-y-2.5' : 'mt-4 grid grid-cols-2 gap-2.5'
          }
        >
          {choices.map((choice) => (
            <li key={choice.id}>
              <button
                type="button"
                onClick={() => void pay(choice.channel)}
                className="flex min-h-[4.25rem] w-full items-center gap-3 rounded-2xl border border-slate-200 p-3 text-left hover:bg-slate-50 active:scale-[0.99] dark:border-slate-700 dark:hover:bg-slate-800/60"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white p-1 text-slate-600">
                  {choice.icon ? (
                    <img
                      src={choice.icon}
                      alt=""
                      className="size-full object-contain"
                    />
                  ) : (
                    <Landmark size={20} />
                  )}
                </span>
                <span className="min-w-0">
                  <b className="block font-semibold">{choice.name}</b>
                  {choice.desc && (
                    <span className="block text-sm leading-snug text-slate-600 dark:text-slate-400">
                      {choice.desc}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {(step === 'loading' || step === 'checking') && (
        <div
          role="status"
          className="flex flex-col items-center gap-3 py-12 text-slate-600 dark:text-slate-300"
        >
          <Loader2 size={36} className="animate-spin text-primary" />
          {step === 'loading'
            ? 'Membuka halaman pembayaran'
            : 'Memeriksa pembayaran'}
        </div>
      )}
      {step === 'paid' && (
        <div
          role="status"
          className="flex flex-col items-center gap-3 py-12 text-lg font-bold text-emerald-700 dark:text-emerald-400"
        >
          <CheckCircle2 size={56} />
          Pembayaran berhasil
        </div>
      )}
      {step === 'error' && (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 px-2 py-8 text-center"
        >
          <XCircle size={44} className="text-red-600 dark:text-red-400" />
          <p>{error}</p>
        </div>
      )}
    </Sheet>
  );
}
