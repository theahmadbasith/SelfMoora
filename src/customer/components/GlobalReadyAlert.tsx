import { useEffect, useRef, useState } from 'react';
import { BellRing } from 'lucide-react';
import { BUTTON, Sheet } from '@/components/ui/sheet';
import { askReadyNotice } from '@/data/api';
import { useStore } from '@/data/store';
import { playReadySound, stopReadySound } from '@/lib/ready-sound';
import { useDbQuery, type StoreSettings } from '@/hooks/db-hooks';
import { placeText } from '../../../shared/place';
import { stepsOf } from '../order-status';

const BUZZ = [800, 400, 800, 400, 1200];
/** Chrome menolak getaran sebelum pelanggan menyentuh halaman. */
const buzz = (pattern: number | number[]) => {
  if (
    'vibrate' in navigator &&
    navigator.userActivation?.hasBeenActive !== false
  )
    navigator.vibrate(pattern);
};

/** Pemberitahuan "pesanan siap" di semua halaman. Hanya untuk pesanan yang menjadi siap selama halaman terbuka. */
export default function GlobalReadyAlert() {
  const orders = useDbQuery<any>('transactions');
  const store = useDbQuery<StoreSettings>('storeSettings')[0];
  const loaded = useStore((state) => state.ordersLoaded);
  const [readyId, setReadyId] = useState<string | null>(null);
  const before = useRef(new Map<string, string>());

  useEffect(() => {
    if (!loaded) return;
    for (const order of orders) {
      const old = before.current.get(order.id);
      const now =
        order.status === 'batal' ? 'batal' : (order.kitchenStatus ?? '');
      before.current.set(order.id, now);
      if (old === undefined || old === now || now !== 'siap') continue;
      // Server mengirim notifikasi sekali saja, walau POS juga memintanya.
      askReadyNotice(order.id).catch((error) =>
        console.warn('[siap]', error.message),
      );
      setReadyId(order.id);
    }
  }, [orders, loaded]);

  // Tertutup sendiri setelah pesanan diserahkan.
  const ready = orders.find(
    (order) => order.id === readyId && order.kitchenStatus === 'siap',
  );
  const ringing = !!ready;
  useEffect(() => {
    if (!ringing) return;
    const ring = () => {
      buzz(BUZZ);
      void playReadySound();
    };
    ring();
    let count = 0;
    // Berhenti sendiri setelah semenit supaya ponsel yang ditinggal di meja tidak berbunyi terus.
    const timer = setInterval(() => {
      if (++count > 10) return clearInterval(timer);
      ring();
    }, 6000);
    return () => {
      clearInterval(timer);
      buzz(0);
      stopReadySound();
    };
  }, [ringing]);

  return (
    <Sheet
      open={ringing}
      onClose={() => setReadyId(null)}
      title="Pesanan siap!"
      note={
        ready && stepsOf(ready, store).find((step) => step.id === 'siap')?.note
      }
      className="max-w-md"
      footer={
        <button
          type="button"
          className={BUTTON.main}
          onClick={() => setReadyId(null)}
        >
          Tutup
        </button>
      }
    >
      {ready && (
        <div className="rounded-3xl bg-primary p-6 text-center text-white">
          <BellRing size={36} className="mx-auto motion-safe:animate-shake" />
          <p className="mt-3 text-sm">Nomor antrian</p>
          <p className="text-6xl font-extrabold leading-tight tabular-nums">
            {ready.queueNumber ?? '-'}
          </p>
          <p className="text-sm">{placeText(ready.tableNumber)}</p>
        </div>
      )}
    </Sheet>
  );
}
