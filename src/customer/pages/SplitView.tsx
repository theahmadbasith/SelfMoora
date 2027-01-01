import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { ChevronLeft, CheckCircle2, QrCode, X, SplitSquareHorizontal, ArrowRight, Check } from 'lucide-react';
import { RpIcon } from '@/components/ui/RpIcon';
import { FORMAT_IDR } from '@/lib/utils';
import { CartItem } from './CheckoutView';
import { toast } from 'sonner';
import { MidtransPaymentModal } from '../../components/MidtransPaymentModal';
import { cancelOrder, placeOrder } from '@/data/store';
import { useDbQuery } from '../../hooks/db-hooks';

// ============================================================================
// TIPE DATA & INTERFACES
// ============================================================================

export interface SplitItemConfig {
  amount: number;
  paymentMethod: 'qris' | 'tunai';
  [key: string]: any;
}

export interface SplitConfigProps {
  numPeople: number;
  active: boolean;
  splits: SplitItemConfig[];
}

interface SplitViewProps {
  setView: (view: string) => void;
  cart: CartItem[];
  totals: any;
  customerName?: string | null;
  customerPhone?: string;
  appliedVoucher?: any;
  setFinalOrderData: (data: any) => void;
  setCart: (cart: CartItem[]) => void;
  tableNumber?: string | number;
  splitConfig?: SplitConfigProps | null;
  setSplitConfig?: (v: any) => void;
}

// ============================================================================
// MEMOIZED SUB-COMPONENTS (UI HELPERS)
// ============================================================================

const SectionSpacer = React.memo(() => (
  <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-950/50 border-y border-slate-200/50 dark:border-slate-800/50" />
));
SectionSpacer.displayName = 'SectionSpacer';

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function SplitView({ 
  setView, 
  cart, 
  customerName, 
  customerPhone,
  appliedVoucher,
  setFinalOrderData, 
  setCart, 
  tableNumber,
  splitConfig,
  setSplitConfig
}: SplitViewProps) {
  
  // State Pengelolaan Transaksi
  const [isProcessing, setIsProcessing] = useState(false);
  const started = useRef(false);
  const [txId, setTxId] = useState<string | null>(() => sessionStorage.getItem('moora_split_tx_id'));
  const order = useDbQuery<any>('transactions').find(t => t.id === txId);

  const [activeSplitIndex, setActiveSplitIndex] = useState<number | null>(null);
  const [cashInstructionOpen, setCashInstructionOpen] = useState(false);
  const [cashInstructionAmount, setCashInstructionAmount] = useState(0);

  useEffect(() => { window.scrollTo(0, 0); }, []);

  const itemsList = useMemo(() => (order?.split ?? splitConfig?.splits?.map(s => ({ amount: s.amount, method: s.paymentMethod })) ?? [])
    .map((s: any, i: number) => ({ id: i + 1, name: `Tagihan ke-${i + 1}`, amount: s.amount, paymentMethod: s.method })), [order, splitConfig]);
  const actualTotal = order?.total ?? itemsList.reduce((sum: number, i: any) => sum + i.amount, 0);

  // Pembayaran online membawa nomor bagian. Pembayaran di kasir dicocokkan dari nominalnya.
  const paidSplits = useMemo<boolean[]>(() => {
    if (order?.status === 'lunas') return itemsList.map(() => true);
    const payments = [...(order?.payments ?? [])];
    const take = (match: (p: any) => boolean) => { const i = payments.findIndex(match); return i >= 0 && !!payments.splice(i, 1); };
    const online = itemsList.map((_: any, i: number) => take(p => p.split === i + 1));
    return itemsList.map((item: any, i: number) => online[i] || take(p => !p.split && Math.abs(p.amount - item.amount) <= 2));
  }, [order, itemsList]);

  useEffect(() => {
    if (txId || started.current) return;
    if (!cart.length || !splitConfig?.splits?.length) { setView('menu'); return; }
    started.current = true;
    setIsProcessing(true);
    placeOrder({
      id: crypto.randomUUID(), customerName: customerName ?? '', customerPhone: customerPhone ?? '', table: String(tableNumber ?? ''), voucherCode: appliedVoucher?.code,
      expectedTotal: splitConfig.splits.reduce((sum, s) => sum + s.amount, 0), cart, split: splitConfig.splits.map(s => ({ amount: s.amount, method: s.paymentMethod })),
    }).then(created => {
      sessionStorage.setItem('moora_split_tx_id', created.id);
      setTxId(created.id);
      setFinalOrderData({ transaction: created, items: created.items, paymentMethodName: 'Split bill' });
    }).catch(e => { toast.error((e as Error).message); setView('checkout'); }).finally(() => setIsProcessing(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const leave = useCallback((view: string) => {
    sessionStorage.removeItem('moora_split_tx_id');
    setView(view);
    setSplitConfig?.(null);
  }, [setView, setSplitConfig]);

  const allPaid = paidSplits.length > 0 && paidSplits.every(Boolean);
  useEffect(() => {
    if (!allPaid) return;
    setFinalOrderData({ transaction: order, items: order.items, paymentMethodName: 'Split bill' });
    setCart([]);
    const timer = setTimeout(() => leave('success'), 1500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allPaid]);

  const handlePayClick = (index: number) => {
    const portion = itemsList[index];
    if (portion?.paymentMethod === 'tunai') {
      setCashInstructionAmount(portion.amount);
      setCashInstructionOpen(true);
    } else setActiveSplitIndex(index);
  };

  const handleBackOrCancel = async () => {
    if (!txId) return setView('checkout');
    if (paidSplits.some(Boolean)) { setCart([]); return leave('tracking'); }
    setIsProcessing(true);
    try {
      const result = await cancelOrder(txId, true);
      if (result.status !== 'batal') { setCart([]); return leave('tracking'); }
      toast.success('Split bill dibatalkan.');
      sessionStorage.removeItem('moora_split_tx_id');
      setView('checkout');
    } catch (e) { toast.error((e as Error).message); }
    finally { setIsProcessing(false); }
  };

  // ============================================================================
  // RENDER UI UTAMA
  // ============================================================================

  return (
    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-950 min-h-screen font-sans animate-in fade-in duration-300">
      
      {/* 1. STICKY HEADER */}
      <div className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 py-3.5 flex items-center justify-between shadow-sm">
        <button 
          onClick={handleBackOrCancel} 
          disabled={isProcessing}
          className="w-8 h-8 flex items-center justify-center text-slate-700 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/50 dark:hover:bg-slate-800 rounded-full transition-colors disabled:opacity-50"
          aria-label="Kembali"
        >
          <ChevronLeft size={20} strokeWidth={2.5} />
        </button>
        <h1 className="font-bold text-[16px] text-slate-900 dark:text-white tracking-tight absolute left-1/2 -translate-x-1/2">
          Bayar split bill
        </h1>
        <div className="w-8 h-8" />
      </div>

      {/* 2. KONTEN UTAMA */}
      <div className="flex-1 flex flex-col pb-[120px]">
        
        {/* Blok Rangkuman */}
        <div className="bg-white dark:bg-slate-900 px-5 pt-8 pb-6 flex flex-col items-center justify-center">
          <div className="w-14 h-14 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-4 border border-blue-100 dark:border-blue-800/50">
            <SplitSquareHorizontal size={26} strokeWidth={2} />
          </div>
          <p className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1.5">
            Total Tagihan Keseluruhan
          </p>
          <p className="text-[32px] font-black text-slate-900 dark:text-white leading-none tracking-tight">
            {FORMAT_IDR(actualTotal)}
          </p>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-4 text-center max-w-[280px]">
            Total order Anda telah dibagi menjadi {itemsList.length} tagihan terpisah. 
          </p>
        </div>
        
        <SectionSpacer />

        {/* Blok Daftar Tagihan */}
        <div className="bg-white dark:bg-slate-900 px-5 py-6">
          <h3 className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-5 flex items-center gap-2">
            <RpIcon size={16} /> Rincian Bagian
          </h3>

          <div className="space-y-4">
            {itemsList.map((portion: any, idx: number) => {
              const isPaid = paidSplits[idx];
              
              return (
                <div 
                  key={portion.id} 
                  className={`relative overflow-hidden rounded-2xl border-2 transition-all duration-300 ${
                    isPaid 
                      ? 'bg-blue-50/50 border-blue-200 dark:bg-blue-950/20 dark:border-blue-900/40' 
                      : 'bg-white border-slate-100 dark:bg-slate-900 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 shadow-sm'
                  }`}
                >
                  <div className="p-5 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2.5 mb-1.5">
                        <span className="text-xs font-extrabold text-slate-500 dark:text-slate-400 tracking-wide uppercase">
                          {portion.name}
                        </span>
                        
                        <span className="px-2 py-0.5 rounded-md text-[9px] font-extrabold uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 flex items-center gap-1.5 border border-slate-200/60 dark:border-slate-700/60">
                          {portion.paymentMethod === 'qris' ? (
                            <><QrCode size={11} /> QRIS</>
                          ) : (
                            <><RpIcon size={11} /> Tunai</>
                          )}
                        </span>
                      </div>
                      <p className={`text-[19px] font-black tracking-tight ${isPaid ? 'text-slate-400 dark:text-slate-500 line-through' : 'text-slate-900 dark:text-white'}`}>
                        {FORMAT_IDR(portion.amount)}
                      </p>
                    </div>

                    <div>
                      {isPaid ? (
                        <div className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 bg-blue-100/50 dark:bg-blue-900/30 px-3 py-1.5 rounded-lg font-bold text-xs">
                          <CheckCircle2 size={16} /> Lunas
                        </div>
                      ) : (
                        <button
                          onClick={() => handlePayClick(idx)}
                          disabled={isProcessing || !txId}
                          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 disabled:shadow-none text-white px-5 py-2.5 rounded-xl font-bold text-sm active:scale-95 transition-all shadow-md shadow-blue-600/20"
                        >
                          {!txId ? (
                            <div className="flex items-center gap-1.5">
                              <div className="w-3.5 h-3.5 border-2 border-slate-400 border-t-slate-600 dark:border-slate-600 dark:border-t-slate-400 rounded-full animate-spin" />
                              <span>Memuat...</span>
                            </div>
                          ) : isProcessing && activeSplitIndex === idx ? (
                            <div className="flex items-center gap-1.5">
                              <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                              <span>Memproses...</span>
                            </div>
                          ) : (
                            <>
                              Bayar
                              <ArrowRight size={16} strokeWidth={3} />
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {paidSplits.every(Boolean) && (
            <div className="mt-8 animate-in fade-in zoom-in slide-in-from-bottom-4 duration-500">
              <div className="w-full bg-blue-600 text-white p-4.5 rounded-2xl font-bold text-center text-sm shadow-lg shadow-blue-600/20 flex flex-col items-center justify-center gap-2 border border-blue-500">
                <div className="w-10 h-10 rounded-full bg-white text-blue-600 flex items-center justify-center mb-1 shadow-sm">
                  <Check strokeWidth={3} size={22} />
                </div>
                Semua tagihan lunas
                <span className="text-[11px] font-medium opacity-90">Memproses pesanan Anda...</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ============================================================================ */}
      {/* AREA MODALS & DIALOGS */}
      {/* ============================================================================ */}
      
      {/* Modal Midtrans Online */}
      <MidtransPaymentModal
        isOpen={activeSplitIndex !== null}
        orderId={txId ?? undefined}
        split={(activeSplitIndex ?? 0) + 1}
        amount={activeSplitIndex !== null ? itemsList[activeSplitIndex]?.amount ?? 0 : 0}
        customerName={customerName}
        onPaid={() => { toast.success(`Tagihan ke-${(activeSplitIndex ?? 0) + 1} lunas.`); setActiveSplitIndex(null); setCart([]); }}
        onUnpaid={() => { setActiveSplitIndex(null); toast.info('Pembayaran belum masuk.'); }}
      />

      {/* Centered Modal Instruksi Pay Tunai (Bukan Bottom Sheet) */}
      {cashInstructionOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-6">
          {/* Backdrop Blur */}
          <div 
            className="absolute inset-0 bg-slate-900/60 dark:bg-black/60 backdrop-blur-sm animate-in fade-in duration-300" 
            onClick={() => setCashInstructionOpen(false)} 
          />
          
          {/* Kontainer Utama Dialog */}
          <div className="bg-slate-50 dark:bg-slate-950 w-full max-w-sm rounded-[1.5rem] shadow-2xl relative z-10 animate-in fade-in zoom-in-95 duration-300 flex flex-col overflow-hidden border border-slate-100 dark:border-slate-800">
            
            {/* Header Dialog */}
            <div className="bg-white dark:bg-slate-900 px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">Bayar tunai</h3>
                <p className="text-[11px] font-medium text-slate-500 mt-0.5">Selesaikan di meja kasir</p>
              </div>
              <button 
                onClick={() => setCashInstructionOpen(false)} 
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 flex items-center justify-center text-slate-500 transition-colors shrink-0"
              >
                <X size={18} />
              </button>
            </div>
            
            {/* Konten Utama Dialog */}
            <div className="p-6 bg-white dark:bg-slate-900 space-y-4">
              <div className="w-14 h-14 rounded-full bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center mx-auto mb-2 border border-blue-100 dark:border-blue-800/50">
                <RpIcon className="w-7 h-7 text-blue-600 dark:text-blue-400" />
              </div>
              
              <p className="text-center text-sm font-medium text-slate-500 dark:text-slate-400 px-2">
                Tunjukkan Nomor Referensi ini ke kasir untuk proses pembayaran bagian Anda:
              </p>
              
              {/* Kartu Informasi Nominal */}
              <div className="bg-slate-50 dark:bg-slate-950 p-4.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-1.5 h-full bg-blue-500" />
                <p className="text-[10px] uppercase font-extrabold text-slate-400 tracking-wider">Nomor Referensi</p>
                <p className="text-[20px] font-black text-slate-900 dark:text-white tracking-tight">{order?.receipt_number ?? '-'}</p>
                <div className="h-[1px] w-full bg-slate-200 dark:bg-slate-800 my-2" />
                <p className="text-sm font-bold text-slate-500 dark:text-slate-400">
                  Total Pay: <span className="text-blue-600 dark:text-blue-400 font-black ml-1">{FORMAT_IDR(cashInstructionAmount)}</span>
                </p>
              </div>
              
              <p className="text-[11px] text-center italic text-slate-400 font-medium pt-1">
                Tampilan web Anda akan otomatis diperbarui begitu kasir mengonfirmasi pembayaran uang tunai ini.
              </p>
            </div>
            
            {/* Footer Aksi Dialog */}
            <div className="p-5 bg-slate-50 dark:bg-slate-950 border-t border-slate-100 dark:border-slate-800 shrink-0">
              <button 
                onClick={() => setCashInstructionOpen(false)} 
                className="w-full h-[48px] bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm shadow-md shadow-blue-600/20 transition-all active:scale-[0.98]"
              >
                Saya Mengerti
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
