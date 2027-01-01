import React, { useState, useEffect, useRef } from 'react';
import { 
  Plus, MessageCircle,
  ClipboardList, ChefHat, PackageOpen, BellRing, CheckCircle2,
  MapPin, Hash, LucideIcon
} from 'lucide-react';
import { RpIcon } from '@/components/ui/RpIcon';
import { TakeawayIcon } from '@/components/ui/TakeawayIcon';
import { FORMAT_IDR, openWhatsApp } from '@/lib/utils';
import { placeText } from '../../../shared/place';
import { isOpenOrder, useStore } from '@/data/store';
import { toast } from 'sonner';
import ReceiptModal from '../../components/Receipt';
import { useDbQuery } from '@/hooks/db-hooks';

// ==========================================
// Tipe Data & Interfaces (TypeScript)
// ==========================================

export interface StoreSettings {
  phone?: string;
  [key: string]: any;
}

export interface TransactionInfo {
  id?: string | number;
  receipt_number?: string;
  receiptNumber?: string;
  table_number?: string;
  tableNumber?: string;
  kitchen_status?: string;
  kitchenStatus?: string;
  status?: string;
  [key: string]: any;
}

export interface FinalOrderData {
  transaction?: TransactionInfo;
  [key: string]: any;
}

export interface TrackingViewProps {
  setView: (view: string) => void;
  finalOrderData: FinalOrderData | null;
  storeSettings: StoreSettings | null;
  customerName?: string | null;
}

interface Step {
  id: string;
  title: string;
  desc: string;
  icon: LucideIcon;
}




export default function TrackingView({ 
  setView, 
  finalOrderData, 
  storeSettings,
  customerName
}: TrackingViewProps) {
  
  const [receiptOpen, setReceiptOpen] = useState<boolean>(false);
  const [chosen, setChosen] = useState<string | undefined>(finalOrderData?.transaction?.id as string | undefined);
  const loadingActive = !useStore(s => s.ordersLoaded);
  const orders = useDbQuery<any>('transactions');
  const activeTxs = React.useMemo<TransactionInfo[]>(() => orders.filter(isOpenOrder).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)), [orders]);
  const liveTx: TransactionInfo | undefined = activeTxs.find(t => t.id === chosen) ?? activeTxs[0];
  const activeItems = liveTx?.items ?? [];
  const paymentMethodName = liveTx?.payments?.[0]?.method_name || liveTx?.payment_method_name || 'Pembayaran';
  const isPaid = liveTx?.status === 'lunas';
  // Kasir bisa menerima pesanan sebelum dibayar. Statusnya tetap perlu terlihat.
  const accepted = isPaid || (!!liveTx?.kitchen_status && liveTx.kitchen_status !== 'pending');
  const currentStatus = (liveTx?.kitchen_status || 'pending').toLowerCase();

  const wasPaid = useRef<Record<string, boolean>>({});
  useEffect(() => {
    if (!liveTx?.id) return;
    const id = String(liveTx.id);
    if (wasPaid.current[id] === false && isPaid) toast.success('Pembayaran dikonfirmasi. Pesanan sedang diproses.');
    wasPaid.current[id] = isPaid;
  }, [liveTx?.id, isPaid]);

  // Steps definition
  const stepsList: Step[] = React.useMemo(() => {
    const isAmbil = storeSettings?.deliveryMode === 'ambil';
    const isKitchenEnabled = storeSettings?.enableKitchen !== false && storeSettings?.enable_kitchen !== false;
    const hasKitchen = liveTx?.needs_kitchen !== false && liveTx?.needsKitchen !== false;

    if (!isKitchenEnabled) {
      // Simplified 3-stage flow
      const steps: Step[] = [
        { id: 'diproses', title: 'Pesanan Diterima', desc: 'Kasir telah menerima pesanan Anda', icon: ClipboardList },
        { id: 'siap', title: 'Pesanan siap', desc: isAmbil ? 'Pesanan Anda sudah siap, silakan ke kasir' : 'Pesanan Anda sudah siap dan sedang diantar ke meja', icon: BellRing },
        { id: 'diantarkan', title: 'Selesai', desc: 'Pesanan telah selesai disajikan. Terima kasih!', icon: CheckCircle2 }
      ];
      return steps;
    }

    if (hasKitchen) {
      const steps: Step[] = [
        { id: 'diproses', title: 'Pesanan Diterima', desc: 'Kasir telah menerima pesanan Anda', icon: ClipboardList },
        { id: 'dimasak', title: 'Sedang Dimasak', desc: 'Koki kami sedang menyiapkan pesanan', icon: ChefHat },
        { id: 'disiapkan', title: 'Sedang Disiapkan', desc: 'Pesanan sedang dikemas atau disiapkan', icon: PackageOpen },
      ];
      if (isAmbil) {
        steps.push({ id: 'siap', title: 'Pesanan siap', desc: 'Pesanan Anda sudah siap, silakan ke kasir', icon: BellRing });
        steps.push({ id: 'diantarkan', title: 'Selesai', desc: 'Pesanan telah Anda ambil. Terima kasih!', icon: CheckCircle2 });
      } else {
        steps.push({ id: 'siap', title: 'Pesanan siap', desc: 'Menunggu pelayan mengantar ke meja', icon: BellRing });
        steps.push({ id: 'diantarkan', title: 'Selesai', desc: 'Sedang diantar ke meja. Selamat menikmati!', icon: CheckCircle2 });
      }
      return steps;
    } else {
      // Retail only flow (matches ActiveOrders.tsx)
      const steps: Step[] = [
        { id: 'diproses', title: 'Pesanan Diterima', desc: 'Pesanan Anda telah diterima kasir', icon: ClipboardList },
        { id: 'disiapkan', title: 'Sedang Disiapkan', desc: 'Pesanan ritel Anda sedang disiapkan', icon: PackageOpen }
      ];
      if (isAmbil) {
        steps.push({ id: 'siap', title: 'Pesanan siap', desc: 'Pesanan ritel Anda sudah siap diambil', icon: BellRing });
        steps.push({ id: 'diantarkan', title: 'Selesai', desc: 'Pesanan telah Anda ambil. Terima kasih!', icon: CheckCircle2 });
      } else {
        steps.push({ id: 'siap', title: 'Pesanan siap', desc: 'Pesanan ritel Anda segera diantar ke meja', icon: BellRing });
        steps.push({ id: 'diantarkan', title: 'Selesai', desc: 'Sedang diantar ke meja. Selamat menikmati!', icon: CheckCircle2 });
      }
      return steps;
    }
  }, [storeSettings?.deliveryMode, storeSettings?.enableKitchen, storeSettings?.enable_kitchen, liveTx?.needs_kitchen, liveTx?.needsKitchen]);

  const currentStatusRaw = (liveTx?.kitchenStatus || liveTx?.kitchen_status || (liveTx?.needs_kitchen === false ? 'pending' : 'diproses')).toLowerCase();
  
  let currentStepIndex = stepsList.findIndex(s => s.id === currentStatusRaw);
  if (currentStepIndex === -1) {
    const isKitchenEnabled = storeSettings?.enableKitchen !== false && storeSettings?.enable_kitchen !== false;
    if (!isKitchenEnabled) {
      if (['pending', 'diproses', 'dimasak', 'disiapkan'].includes(currentStatusRaw)) {
        currentStepIndex = 0;
      } else if (currentStatusRaw === 'siap') {
        currentStepIndex = 1;
      } else if (['diantarkan', 'selesai'].includes(currentStatusRaw)) {
        currentStepIndex = 2;
      } else {
        currentStepIndex = 0;
      }
    } else {
      if (currentStatusRaw === 'diproses' && stepsList[0].id === 'pending') currentStepIndex = 0;
      else if (currentStatusRaw === 'null' || currentStatusRaw === '') currentStepIndex = 0;
      else currentStepIndex = 0;
    }
  }



  const handleTabClick = (tx: TransactionInfo) => setChosen(String(tx.id));

  // --- CONDITIONAL RENDERS (safe — all hooks already called above) ---

  if (loadingActive) {
    if (liveTx || finalOrderData?.transaction) {
      return (
        <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-950 min-h-screen animate-in fade-in duration-300">
          {/* Skeleton Header */}
          <div className="sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 px-4 pt-6 pb-4 border-b border-slate-200/60 dark:border-slate-800/60">
            <div className="h-6 w-40 bg-slate-200 dark:bg-slate-800 rounded-md animate-pulse mx-auto" />
          </div>

          <div className="flex-1 p-5 overflow-y-auto pb-[180px] custom-scrollbar-hide">
            {/* Skeleton Hero Card */}
            <div className="bg-slate-200 dark:bg-slate-800 rounded-[1.5rem] h-32 mb-6 animate-pulse" />
            
            {/* Skeleton Timeline */}
            <div className="bg-white dark:bg-slate-900 rounded-[1.5rem] p-6 shadow-sm border border-slate-100 dark:border-slate-800 mb-6">
               <div className="h-5 w-32 bg-slate-200 dark:bg-slate-800 rounded-md animate-pulse mb-6" />
               <div className="relative pl-2 space-y-6">
                 {[1, 2, 3, 4].map(i => (
                   <div key={i} className="flex items-start gap-4">
                     <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-800 animate-pulse shrink-0" />
                     <div className="pt-1.5 w-full">
                       <div className="h-4 w-32 bg-slate-200 dark:bg-slate-800 rounded-md animate-pulse mb-2" />
                       <div className="h-3 w-48 bg-slate-200 dark:bg-slate-800 rounded-md animate-pulse" />
                     </div>
                   </div>
                 ))}
               </div>
            </div>

            {/* Skeleton Buttons */}
            <div className="space-y-3">
               <div className="h-14 bg-slate-200 dark:bg-slate-800 rounded-[1.2rem] animate-pulse" />
               <div className="h-14 bg-slate-200 dark:bg-slate-800 rounded-[1.2rem] animate-pulse" />
            </div>
          </div>
        </div>
      );
    } else {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-6 bg-slate-50 dark:bg-slate-950 min-h-screen animate-in fade-in duration-300">
          <div className="w-24 h-24 bg-slate-200 dark:bg-slate-800 rounded-full flex items-center justify-center mb-6 animate-pulse" />
          <div className="h-6 w-48 bg-slate-200 dark:bg-slate-800 rounded-md animate-pulse mb-3" />
          <div className="space-y-2 mb-8">
            <div className="h-4 w-56 bg-slate-200 dark:bg-slate-800 rounded-md animate-pulse mx-auto" />
            <div className="h-4 w-40 bg-slate-200 dark:bg-slate-800 rounded-md animate-pulse mx-auto" />
          </div>
          <div className="w-48 h-12 bg-slate-200 dark:bg-slate-800 rounded-full animate-pulse" />
        </div>
      );
    }
  }

  if (!liveTx) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 bg-slate-50 dark:bg-slate-950 min-h-screen animate-in fade-in duration-300">
        <div className="w-24 h-24 bg-blue-50 dark:bg-slate-800 rounded-full flex items-center justify-center mb-6 shadow-inner">
          <PackageOpen size={40} strokeWidth={1.5} className="text-blue-500 dark:text-slate-400" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2 text-center">Belum Ada Pesanan</h2>
        <p className="text-slate-500 dark:text-slate-400 mb-8 text-center text-sm max-w-[250px] leading-relaxed">
          Anda tidak memiliki pesanan aktif yang sedang dilacak saat ini.
        </p>
        <button 
          onClick={() => setView('menu')} 
          className="bg-blue-600 text-white px-8 py-3.5 rounded-full font-bold shadow-lg shadow-blue-600/20 active:scale-95 transition-all hover:bg-blue-700"
        >
          Lihat Katalog Menu
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-950 min-h-screen animate-in fade-in duration-300">
      
      {/* Sticky Header */}
      <div className="sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border-b border-slate-200/60 dark:border-slate-800/60 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
        <div className="px-4 pt-6 pb-4">
          <h1 className="text-center font-bold text-lg text-slate-900 dark:text-white">
            Pelacakan Langsung
          </h1>
        </div>
        
        {/* Tabs Orders Aktif */}
        {activeTxs.length > 1 && (
          <div className="flex overflow-x-auto gap-3 px-4 pb-4 custom-scrollbar-hide snap-x">
            {activeTxs.map((tx, idx) => {
              const isSelected = liveTx?.id === tx.id;
              return (
                <button
                  key={tx.id}
                  onClick={() => handleTabClick(tx)}
                  className={`snap-center shrink-0 px-5 py-2.5 rounded-full font-bold text-sm transition-all border ${
                    isSelected 
                      ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-600/20' 
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  Order #{tx.receipt_number?.split('-').pop() || (idx + 1)}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex-1 p-5 overflow-y-auto pb-[180px] custom-scrollbar-hide">
        
        <div className="mb-6 flex items-center justify-between gap-4 rounded-[1.5rem] bg-gradient-to-br from-blue-600 to-indigo-700 p-5 text-white">
          <div><p className="text-sm text-blue-100">Nomor antrian</p><p className="text-4xl font-black leading-tight tabular-nums">{liveTx?.queue_number ?? '-'}</p></div>
          <div className="min-w-0 text-right"><p className="font-bold">{placeText(liveTx?.table_number)}</p><p className="break-words text-sm text-blue-100">{liveTx?.receipt_number}</p></div>
        </div>

        {/* Timeline Status / Payment Notice */}
        {!accepted ? (
          /* Tampilan Khusus Belum Lunas (Pay Ke Kasir) */
          <div className="bg-white dark:bg-slate-900 rounded-[1.5rem] p-6 shadow-sm border border-slate-100 dark:border-slate-800 text-center space-y-6 mb-6">
            <div className="w-16 h-16 bg-amber-50 dark:bg-amber-500/10 rounded-full flex items-center justify-center mx-auto text-amber-500 animate-pulse">
              <RpIcon size={32} />
            </div>
            
            <div className="space-y-2">
              <h3 className="font-extrabold text-slate-900 dark:text-white text-lg">
                {liveTx?.payment_channel === 'online' ? 'Menunggu pembayaran' : liveTx?.payment_channel === 'manual' ? 'Menunggu konfirmasi pembayaran' : 'Bayar di kasir'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-xs mx-auto">
                {liveTx?.payment_channel === 'online' ? 'Selesaikan pembayaran dari Riwayat agar pesanan Anda diproses.' : liveTx?.payment_channel === 'manual' ? 'Kirim bukti transfer ke outlet. Pesanan diproses setelah kasir mengonfirmasi.' : 'Tunjukkan nomor pesanan ini ke kasir dan bayar agar pesanan Anda diproses.'}
              </p>
            </div>
            
            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4 border border-slate-100 dark:border-slate-800/80">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">
                Total tagihan
              </p>
              <p className="font-black text-2xl text-blue-600 dark:text-blue-400">
                {FORMAT_IDR(liveTx?.total || 0)}
              </p>
            </div>

            <div className="pt-2 text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center justify-center gap-1.5 animate-pulse">
              <span className="w-2 h-2 rounded-full bg-amber-500"></span>
              <span>{liveTx?.payment_channel === 'online' ? 'Belum dibayar' : 'Menunggu konfirmasi kasir'}</span>
            </div>
            {liveTx?.payment_channel === 'online' && <button onClick={() => setView('history')} className="w-full h-12 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold">Buka Riwayat</button>}
          </div>
        ) : (
          /* Timeline Status (Tampilan Standar saat sudah Lunas) */
          <div className="bg-white dark:bg-slate-900 rounded-[1.5rem] p-6 shadow-sm border border-slate-100 dark:border-slate-800 relative mb-6">
            <h3 className="font-extrabold text-slate-900 dark:text-white text-base mb-6">
              Status pesanan
            </h3>
            
            {/* Timeline Container */}
            <div className="relative pl-2">
              {/* The vertical connector line */}
              <div className="absolute top-4 bottom-8 left-[1.3rem] w-0.5 bg-slate-100 dark:bg-slate-800 rounded-full" />
              
              <div className="space-y-6">
                {stepsList.map((step, index) => {
                  const isDone = index < currentStepIndex || currentStatus === 'diantarkan';
                  const isActive = index === currentStepIndex && currentStatus !== 'diantarkan';

                  return (
                    <div key={step.id} className="relative flex items-start gap-4 group">
                      
                      {/* Circle Indicator */}
                      <div className="relative z-10 flex flex-col items-center">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-500 shadow-sm
                          ${isDone ? 'bg-emerald-500 text-white border-2 border-emerald-500' : 
                            isActive ? 'bg-blue-600 text-white border-4 border-blue-100 dark:border-slate-800' : 
                            'bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 text-slate-400'}
                        `}>
                          <step.icon size={18} strokeWidth={isDone || isActive ? 2.5 : 2} />
                        </div>
                        
                        {/* Pulsing ring for active state */}
                        {isActive && (
                          <div className="absolute inset-0 w-10 h-10 rounded-full border-2 border-blue-500/50 animate-ping" />
                        )}
                      </div>
                      
                      {/* Text Content */}
                      <div className="pt-1.5 w-full">
                        <h4 className={`font-bold text-sm transition-colors duration-300 ${
                          isDone ? 'text-slate-900 dark:text-white' : 
                          isActive ? 'text-blue-600 dark:text-blue-400' : 
                          'text-slate-400 dark:text-slate-600'
                        }`}>
                          {step.title}
                        </h4>
                        <p className={`text-xs mt-1 transition-colors duration-300 leading-relaxed ${
                          isDone || isActive ? 'text-slate-500 dark:text-slate-400' : 'text-slate-300 dark:text-slate-700'
                        }`}>
                          {step.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
        
        {/* Additional Actions */}
        <div className="space-y-3">
          {/* Tombol Lihat Struk Digital / Detail Tagihan */}
          <button
            onClick={() => setReceiptOpen(true)}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white rounded-[1.2rem] py-4 font-bold flex items-center justify-center text-sm shadow-lg shadow-blue-600/20 active:scale-[0.98] transition-all mb-1"
          >
            <RpIcon size={18} className="mr-2" /> {isPaid ? 'Lihat Struk Digital' : 'Lihat Detail Tagihan'}
          </button>

          {/* Contact WhatsApp */}
          <button
            onClick={() => {
              const orderNum = liveTx?.receipt_number || liveTx?.receiptNumber || '';
              const text = `Halo, saya ingin menanyakan status pesanan saya dengan nomor pesanan *${orderNum}* (${placeText(liveTx?.table_number)}). Terima kasih.`;
              if (!openWhatsApp(storeSettings?.phone, text)) toast.error('Nomor WhatsApp outlet belum diatur.');
            }}
            className="w-full bg-[#25D366] hover:bg-[#20bd5a] text-white rounded-[1.2rem] py-4 font-bold flex items-center justify-center text-sm shadow-lg shadow-[#25D366]/20 active:scale-[0.98] transition-all"
          >
            <MessageCircle size={20} className="mr-2" /> Hubungi outlet
          </button>

          {/* Secondary Action Buttons */}
          <button 
            onClick={() => setView('menu')} 
            className="w-full bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-500/20 rounded-[1.2rem] py-4 font-bold flex items-center justify-center text-sm active:scale-[0.98] transition-all shadow-sm"
          >
            <Plus size={18} strokeWidth={2.5} className="mr-2" /> Pesan Lagi
          </button>
        </div>

      </div>

      {/* Komponen Struk Modal */}
      <ReceiptModal 
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        transaction={liveTx as any}
        items={activeItems}
        storeSettings={storeSettings as any}
        paymentMethodName={paymentMethodName}
      />

      
    </div>
  );
}
