import { useEffect, useRef, useState } from 'react';
import { Download, Loader2, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { BUTTON, Sheet } from '@/components/ui/sheet';
import { useDbQuery, type StoreSettings } from '@/hooks/db-hooks';
import { readReceiptConfig } from './config';
import { PAPER_PX, ReceiptPaper } from './ReceiptPaper';

/** Struk atau rincian tagihan. Bentuknya sama dengan struk dari kasir. */
export default function ReceiptSheet({
  order,
  onClose,
}: {
  order: any | null;
  onClose: () => void;
}) {
  const store = useDbQuery<StoreSettings>('storeSettings')[0];
  const paper = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [busy, setBusy] = useState<'simpan' | 'bagikan' | null>(null);
  const config = readReceiptConfig(store);
  const width = PAPER_PX[config.paper];

  // Kertas 80 mm dikecilkan agar pas di ponsel. Gambar yang disimpan tetap ukuran penuh.
  useEffect(() => {
    if (!order) return;
    const fit = () =>
      setScale(
        Math.min(1, ((frame.current?.clientWidth ?? width + 32) - 32) / width),
      );
    const timer = setTimeout(fit);
    window.addEventListener('resize', fit);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', fit);
    };
  }, [order, width]);

  const share =
    typeof navigator.canShare === 'function' &&
    navigator.canShare({
      files: [new File([], 'struk.png', { type: 'image/png' })],
    });
  const run = async (action: 'simpan' | 'bagikan') => {
    setBusy(action);
    try {
      const { default: capture } = await import('html2canvas');
      const canvas = await capture(paper.current!, {
        backgroundColor: '#ffffff',
        scale: 3,
        useCORS: true,
        logging: false,
      });
      const blob = await new Promise<Blob | null>((done) =>
        canvas.toBlob(done, 'image/png'),
      );
      if (!blob) throw new Error('Gambar struk gagal dibuat.');
      const name = `Struk-${order.receiptNumber}.png`;
      if (action === 'bagikan')
        await navigator.share({
          files: [new File([blob], name, { type: 'image/png' })],
        });
      else {
        const link = document.createElement('a');
        link.download = name;
        link.href = URL.createObjectURL(blob);
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      }
    } catch (error) {
      if ((error as Error).name !== 'AbortError')
        toast.error('Gambar struk gagal dibuat. Coba lagi.');
    } finally {
      setBusy(null);
    }
  };
  const icon = (action: 'simpan' | 'bagikan') =>
    busy === action ? (
      <Loader2 size={18} className="animate-spin" />
    ) : action === 'simpan' ? (
      <Download size={18} />
    ) : (
      <Share2 size={18} />
    );

  return (
    <Sheet
      open={!!order}
      onClose={onClose}
      title={order?.status === 'lunas' ? 'Struk' : 'Rincian tagihan'}
      note={order?.receiptNumber}
      footer={
        <div className={share ? 'grid grid-cols-2 gap-3' : undefined}>
          <button
            type="button"
            disabled={!!busy}
            className={share ? BUTTON.quiet : BUTTON.main}
            onClick={() => void run('simpan')}
          >
            {icon('simpan')}Simpan gambar
          </button>
          {share && (
            <button
              type="button"
              disabled={!!busy}
              className={BUTTON.main}
              onClick={() => void run('bagikan')}
            >
              {icon('bagikan')}Bagikan
            </button>
          )}
        </div>
      }
    >
      {order && (
        <div
          ref={frame}
          className="overflow-hidden rounded-2xl bg-slate-100 p-4 dark:bg-slate-800"
        >
          <div
            className="mx-auto"
            style={{ width: width * scale, zoom: scale }}
          >
            <ReceiptPaper
              ref={paper}
              config={config}
              store={store}
              order={order}
              items={order.items ?? []}
              methodName={order.paymentMethodName ?? 'Pembayaran'}
            />
          </div>
        </div>
      )}
    </Sheet>
  );
}
