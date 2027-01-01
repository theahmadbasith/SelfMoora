import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Landmark, Loader2, RefreshCw, XCircle } from 'lucide-react';
import { startPayment } from '@/data/api';
import { refreshPayment } from '@/data/store';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FORMAT_IDR } from '@/lib/utils';

declare global { interface Window { snap?: { pay: (token: string, options: Record<string, (result?: unknown) => void>) => void } } }

interface Choice { id: string; name: string; channel: string; icon?: string; desc?: string }
const WALLETS: Choice[] = [
  { id: 'gopay', name: 'GoPay', channel: 'gopay', icon: '/ico/gopay.svg', desc: 'Bayar lewat aplikasi Gojek atau GoPay' },
  { id: 'shopeepay', name: 'ShopeePay', channel: 'shopeepay', icon: '/ico/shopeepay.svg', desc: 'Bayar lewat aplikasi Shopee' },
  { id: 'ovo', name: 'OVO', channel: 'other_qris', icon: '/ico/ovo.svg', desc: 'Pindai QRIS dengan aplikasi OVO' },
  { id: 'dana', name: 'DANA', channel: 'other_qris', icon: '/ico/dana.svg', desc: 'Pindai QRIS dengan aplikasi DANA' },
  { id: 'linkaja', name: 'LinkAja', channel: 'other_qris', icon: '/ico/linkaja.svg', desc: 'Pindai QRIS dengan aplikasi LinkAja' },
];
const BANKS: Choice[] = [
  { id: 'bca', name: 'BCA', channel: 'bca_va', icon: '/ico/bca.svg' },
  { id: 'bni', name: 'BNI', channel: 'bni_va', icon: '/ico/bni.svg' },
  { id: 'bri', name: 'BRI', channel: 'bri_va', icon: '/ico/bri.svg' },
  { id: 'mandiri', name: 'Mandiri', channel: 'echannel', icon: '/ico/mandiri.svg' },
  { id: 'permata', name: 'Permata', channel: 'permata_va' },
  { id: 'cimb', name: 'CIMB Niaga', channel: 'cimb_va' },
  { id: 'seabank', name: 'SeaBank', channel: 'other_va', icon: '/ico/seabank.svg' },
  { id: 'lain', name: 'Bank lain', channel: 'other_va' },
];

let script: Promise<void> | null = null;
function loadSnap(production: boolean, clientKey: string) {
  script ??= new Promise<void>((resolve, reject) => {
    const el = document.createElement('script');
    el.src = `https://app.${production ? '' : 'sandbox.'}midtrans.com/snap/snap.js`;
    el.dataset.clientKey = clientKey;
    el.onload = () => resolve();
    el.onerror = () => { script = null; el.remove(); reject(new Error('Halaman pembayaran gagal dimuat. Periksa internet Anda.')); };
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

const isPaid = (order: any, split: number) => order.status === 'lunas' || (split > 0 && order.payments?.some((p: any) => p.split === split));

/** Lunas hanya ditentukan server setelah bertanya ke Midtrans, bukan dari jawaban halaman pembayaran. */
export function MidtransPaymentModal({ isOpen, orderId, split = 0, paymentType, amount, customerName, onPaid, onUnpaid }: MidtransPaymentModalProps) {
  const choices = paymentType === 'e-wallet' ? WALLETS : paymentType === 'transfer' ? BANKS : null;
  const [step, setStep] = useState<'choose' | 'loading' | 'snap' | 'checking' | 'paid' | 'error'>('loading');
  const [error, setError] = useState('');
  const callbacks = useRef({ onPaid, onUnpaid });
  callbacks.current = { onPaid, onUnpaid };
  const lastChannel = useRef<string | null>(null);

  const check = useCallback(async (expected: boolean) => {
    setStep('checking');
    for (let i = 0; i < (expected ? 6 : 1); i++) {
      try {
        const { order } = await refreshPayment(orderId!);
        if (isPaid(order, split)) {
          setStep('paid');
          setTimeout(() => callbacks.current.onPaid(order), 1000);
          return;
        }
      } catch (e) { console.warn('[bayar]', (e as Error).message); }
      if (expected) await new Promise(r => setTimeout(r, 2500));
    }
    callbacks.current.onUnpaid();
  }, [orderId, split]);

  const pay = useCallback(async (channel: string | null) => {
    lastChannel.current = channel;
    setStep('loading');
    setError('');
    try {
      const { token, clientKey, production } = await startPayment(orderId!, split, channel);
      await loadSnap(production, clientKey);
      if (!window.snap) throw new Error('Halaman pembayaran belum siap. Coba lagi.');
      setStep('snap');
      window.snap.pay(token, {
        onSuccess: () => void check(true),
        onPending: () => void check(false),
        onClose: () => void check(false),
        onError: () => { setError('Pembayaran ditolak. Coba lagi atau pilih metode lain.'); setStep('error'); },
      });
    } catch (e) { setError((e as Error).message); setStep('error'); }
  }, [orderId, split, check]);

  useEffect(() => {
    if (!isOpen || !orderId) return;
    if (choices) setStep('choose'); else void pay(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, orderId, split]);

  const busy = step === 'loading' || step === 'checking' || step === 'paid';
  const close = () => { if (!busy) void check(false); };

  return (
    // Dialog ditutup selama halaman Midtrans terbuka supaya tidak menghalangi sentuhan.
    <Dialog open={isOpen && step !== 'snap'} onOpenChange={open => { if (!open) close(); }}>
      <DialogContent className="max-w-[92vw] sm:max-w-[400px] rounded-2xl p-0 overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-2xl">
        <div className="bg-gradient-to-br from-primary to-primary/80 p-5 text-white">
          <DialogHeader>
            <DialogTitle className="text-white text-base font-bold text-left">Pembayaran online</DialogTitle>
            <DialogDescription className="text-white/80 text-xs text-left">{choices ? (paymentType === 'transfer' ? 'Pilih bank tujuan transfer' : 'Pilih dompet digital') : 'Selesaikan pembayaran di halaman berikutnya'}</DialogDescription>
          </DialogHeader>
          <div className="mt-3 bg-white/15 rounded-xl p-3 text-center border border-white/10">
            <p className="text-[11px] text-white/80 font-semibold">Total tagihan</p>
            <p className="text-2xl font-black mt-0.5 tracking-tight">{FORMAT_IDR(amount)}</p>
            {customerName && <p className="text-xs text-white/80 mt-1 truncate">{customerName}</p>}
          </div>
        </div>
        <div className="p-4 max-h-[55vh] overflow-y-auto">
          {step === 'choose' && choices && (
            <div className="space-y-2.5">
              {choices.map(c => (
                <button key={c.id} onClick={() => void pay(c.channel)} className="w-full flex items-center gap-3.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-primary text-left active:scale-[0.99] transition-all">
                  <span className="w-11 h-11 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 p-1">{c.icon ? <img src={c.icon} alt="" className="w-full h-full object-contain" /> : <Landmark className="w-5 h-5 text-slate-500" />}</span>
                  <span><span className="block text-sm font-bold text-slate-900 dark:text-white">{c.name}</span>{c.desc && <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{c.desc}</span>}</span>
                </button>
              ))}
              <Button variant="ghost" className="w-full rounded-xl" onClick={close}>Bayar nanti</Button>
            </div>
          )}
          {(step === 'loading' || step === 'checking') && (
            <div className="flex flex-col items-center py-8 gap-3" role="status">
              <Loader2 className="w-9 h-9 text-primary animate-spin" />
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{step === 'loading' ? 'Membuka halaman pembayaran...' : 'Memeriksa pembayaran...'}</p>
            </div>
          )}
          {step === 'paid' && (
            <div className="flex flex-col items-center py-8 gap-3" role="status">
              <CheckCircle2 className="w-14 h-14 text-emerald-500" />
              <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">Pembayaran berhasil</p>
            </div>
          )}
          {step === 'error' && (
            <div className="flex flex-col items-center py-5 gap-4 text-center" role="alert">
              <XCircle className="w-11 h-11 text-red-500" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{error}</p>
              <div className="flex gap-2 w-full">
                <Button variant="outline" className="flex-1 rounded-xl" onClick={close}>Bayar nanti</Button>
                <Button className="flex-1 rounded-xl gap-1.5" onClick={() => void pay(lastChannel.current)}><RefreshCw className="w-4 h-4" />Coba lagi</Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
