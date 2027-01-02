import { useState } from 'react';
import { Check, Copy, Download, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { QrisCard } from '@/components/payment/QrisCard';
import { BUTTON, Sheet } from '@/components/ui/sheet';
import WhatsAppIcon from '@/components/ui/WhatsAppIcon';
import { convertQRIS } from '@/lib/qris-dinamis';
import { FORMAT_IDR } from '@/lib/utils';
import type { PaymentMethod } from '../payment-logo';

interface Props {
  open: boolean;
  method: PaymentMethod | null;
  total: number;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** QRIS toko dengan nominal terisi, atau kosong bila kodenya tidak bisa dibaca. */
function qrisFor(method: PaymentMethod, total: number): string {
  if (method.category !== 'qris' || !method.qrisString) return '';
  try {
    return convertQRIS(method.qrisString, { amount: total });
  } catch {
    return '';
  }
}

/** Pembayaran yang diperiksa kasir: QRIS toko, transfer bank, atau dompet digital. */
export default function ManualPaySheet({
  open,
  method,
  total,
  busy,
  onConfirm,
  onClose,
}: Props) {
  const [image, setImage] = useState('');
  const [copied, setCopied] = useState('');
  if (!method) return null;
  const qris = qrisFor(method, total);

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(''), 2000);
    } catch {
      toast.error('Browser ini tidak mengizinkan salin otomatis.');
    }
  };
  const download = () => {
    const link = document.createElement('a');
    link.download = `QRIS-${total}.png`;
    link.href = image;
    link.click();
  };
  const copyRow = (label: string, value: string, text: string) => (
    <div className="flex items-center justify-between gap-3 p-3 pl-4">
      <p className="min-w-0">
        <span className="block text-sm text-slate-600 dark:text-slate-400">
          {label}
        </span>
        <b className="block break-all text-lg leading-snug tabular-nums">
          {value}
        </b>
      </p>
      <button
        type="button"
        aria-label={`Salin ${label.toLowerCase()}`}
        onClick={() => void copy(text, label)}
        className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-primary/10 px-3.5 text-sm font-bold text-primary"
      >
        {copied === label ? (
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
    </div>
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      locked={busy}
      title={method.name}
      note="Bayar sesuai nominal, lalu kirim buktinya."
      footer={
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className={`${BUTTON.main} !bg-[#128C4B] hover:!bg-[#0f7a41]`}
        >
          {busy ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              Menyimpan pesanan
            </>
          ) : (
            <>
              <WhatsAppIcon className="size-5" />
              Sudah bayar, kirim bukti
            </>
          )}
        </button>
      }
    >
      <div className="space-y-4">
        {qris && (
          <div className="text-center">
            <QrisCard
              qrisString={qris}
              onCanvasRendered={setImage}
              className="mx-auto aspect-[400/580] h-auto w-full max-w-[17rem] rounded-2xl border border-slate-200"
            />
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
              Pindai dengan aplikasi bank atau dompet digital. Nominalnya sudah
              terisi.
            </p>
            <button
              type="button"
              disabled={!image}
              onClick={download}
              className="mx-auto mt-2 flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold text-primary disabled:opacity-50"
            >
              <Download size={18} />
              Simpan gambar QRIS
            </button>
          </div>
        )}
        {method.category === 'qris' && !qris && (
          <p
            role="alert"
            className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-500/15 dark:text-amber-200"
          >
            QRIS outlet belum siap. Pilih cara bayar lain atau tanyakan ke
            kasir.
          </p>
        )}
        <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 dark:divide-slate-700 dark:border-slate-700">
          {copyRow('Nominal', FORMAT_IDR(total), String(total))}
          {method.category !== 'qris' &&
            method.accountNumber &&
            copyRow(
              method.category === 'e-wallet'
                ? 'Nomor tujuan'
                : 'Nomor rekening',
              method.accountNumber,
              method.accountNumber,
            )}
          {method.category !== 'qris' &&
            (method.bankName || method.accountName) && (
              <p className="p-3 pl-4 text-sm text-slate-600 dark:text-slate-400">
                {method.bankName}
                <b className="block text-base text-slate-900 dark:text-white">
                  {method.accountName}
                </b>
              </p>
            )}
        </div>
      </div>
    </Sheet>
  );
}
