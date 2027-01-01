import React, { useState, useEffect, useRef } from 'react';
import { BellRing, PartyPopper, X } from 'lucide-react';
import { TakeawayIcon } from '@/components/ui/TakeawayIcon';
import { useDbQuery } from '@/hooks/db-hooks';
import { askReadyNotice } from '@/data/api';
import { useStore } from '@/data/store';


interface GlobalReadyAlertProps { storeSettings?: any }

/** Pemberitahuan "pesanan siap" di semua halaman. Hanya untuk pesanan yang menjadi siap selama halaman terbuka. */
export default function GlobalReadyAlert({ storeSettings }: GlobalReadyAlertProps) {
  const isAmbil = storeSettings?.deliveryMode === 'ambil';
  const allTxs = useDbQuery<any>('transactions');
  const ordersLoaded = useStore(s => s.ordersLoaded);
  const [activeReadyTx, setActiveReadyTx] = useState<any | null>(null);

  const vibrationIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastStatus = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    if (!ordersLoaded) return;
    for (const tx of allTxs) {
      const before = lastStatus.current.get(tx.id);
      const now = tx.status === 'batal' ? 'batal' : tx.kitchen_status ?? '';
      lastStatus.current.set(tx.id, now);
      if (before === undefined || before === now || now !== 'siap') continue;
      (window as any).playReadyNotificationSound?.();
      // Server mengirim WhatsApp dan notifikasi sekali saja, walau POS juga memintanya.
      askReadyNotice(tx.id).catch(e => console.warn('[siap]', e.message));
      setActiveReadyTx(tx);
    }
  }, [allTxs, ordersLoaded]);

  // Tertutup sendiri setelah pesanan diserahkan.
  const ready = activeReadyTx && allTxs.find(t => t.id === activeReadyTx.id);
  useEffect(() => { if (ready && ready.kitchen_status !== 'siap') setActiveReadyTx(null); }, [ready]);

  // Getaran berulang selama modal tampil
  useEffect(() => {
    if (activeReadyTx) {
      const runVibration = () => {
        if ('vibrate' in navigator) {
          navigator.vibrate([800, 400, 800, 400, 1200]);
        }
      };
      runVibration();
      vibrationIntervalRef.current = setInterval(runVibration, 4000);
    } else {
      if (vibrationIntervalRef.current) {
        clearInterval(vibrationIntervalRef.current);
        vibrationIntervalRef.current = null;
      }
      if ('vibrate' in navigator) navigator.vibrate(0);
    }

    return () => {
      if (vibrationIntervalRef.current) {
        clearInterval(vibrationIntervalRef.current);
        vibrationIntervalRef.current = null;
      }
      if ('vibrate' in navigator) navigator.vibrate(0);
    };
  }, [activeReadyTx]);

  const handleDismiss = () => {
    if (activeReadyTx) {
      setActiveReadyTx(null);
      if ('vibrate' in navigator) navigator.vibrate(0);
    }
  };

  if (!activeReadyTx) return null;

  const orderNum = activeReadyTx.receipt_number || activeReadyTx.receiptNumber || '-';
  const tableNum = activeReadyTx.table_number || activeReadyTx.tableNumber;
  const isTakeaway = !tableNum || String(tableNum) === 'Bawa Pulang';

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center p-5 bg-black/70 backdrop-blur-md animate-in fade-in duration-300"
      onClick={handleDismiss}
    >
      {/* Efek kilat merah di latar */}
      <div className="absolute inset-0 pointer-events-none animate-flash-overlay" />

      <div
        className="relative z-10 w-full max-w-sm bg-white dark:bg-slate-900 rounded-[2rem] overflow-hidden shadow-2xl shadow-black/40 animate-in zoom-in-90 duration-300"
        onClick={e => e.stopPropagation()}
      >
        {/* Banner merah atas */}
        <div className="bg-gradient-to-br from-red-500 to-rose-600 p-6 pb-8 text-center relative overflow-hidden">
          {/* Dekorasi */}
          <div className="absolute -top-6 -right-6 w-28 h-28 bg-white/10 rounded-full blur-2xl" />
          <div className="absolute -bottom-4 -left-4 w-20 h-20 bg-white/10 rounded-full blur-xl" />

          {/* Tombol tutup sudut kanan atas */}
          <button
            onClick={handleDismiss}
            className="absolute top-4 right-4 w-8 h-8 bg-white/20 hover:bg-white/30 rounded-full flex items-center justify-center transition-colors"
            aria-label="Tutup"
          >
            <X size={16} className="text-white" />
          </button>

          {/* Icon bergetar */}
          <div className="relative inline-block mb-3">
            <div className="absolute inset-0 bg-white rounded-full animate-ping opacity-30" style={{ animationDuration: '1.2s' }} />
            <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center relative z-10 border-2 border-white/30">
              <BellRing size={40} className="text-white animate-shake" />
            </div>
          </div>

          <h2 className="text-2xl font-black text-white tracking-tight flex items-center justify-center gap-2">
            Orders Ready! <PartyPopper size={24} className="text-yellow-300" />
          </h2>
          <p className="text-white/80 text-sm mt-1 font-medium">
            {isAmbil
              ? 'Silakan ambil pesanan Anda di kasir'
              : `Pesanan akan segera diantar ke meja`}
          </p>
        </div>

        {/* Body info */}
        <div className="p-6 space-y-4">
          <div className="bg-slate-50 dark:bg-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Nomor pesanan</span>
              <span className="font-black text-slate-900 dark:text-white text-sm">{orderNum}</span>
            </div>
            <div className="h-px bg-slate-200 dark:bg-slate-700" />
            <div className="flex justify-between items-center">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                {isTakeaway ? 'Tipe' : 'Meja'}
              </span>
              <span className="font-black text-slate-900 dark:text-white text-sm">
                {isTakeaway ? <span className="flex items-center gap-1.5"><TakeawayIcon className="w-4 h-4" /> Bawa pulang</span> : `Meja ${tableNum}`}
              </span>
            </div>
            <div className="h-px bg-slate-200 dark:bg-slate-700" />
            <div className="flex justify-between items-center">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Penyerahan</span>
              <span className="font-black text-sm text-emerald-600 dark:text-emerald-400">
                {isAmbil ? '📍 Ambil di Kasir' : '🛵 Diantar ke Meja'}
              </span>
            </div>
          </div>

          <button
            onClick={handleDismiss}
            className="w-full bg-slate-900 dark:bg-white hover:bg-slate-700 dark:hover:bg-slate-100 text-white dark:text-slate-900 font-bold text-base px-6 py-4 rounded-[1.2rem] active:scale-[0.98] transition-all shadow-lg"
          >
            Tutup
          </button>
        </div>
      </div>

      
    </div>
  );
}
