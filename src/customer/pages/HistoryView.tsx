import React, { useState } from 'react';
import { 
  ChevronLeft, Clock, 
  ChevronRight, CheckCircle2, Package, XCircle, FileText,
  LucideIcon, MessageCircle
} from 'lucide-react';
import { RpIcon } from '@/components/ui/RpIcon';
import { FORMAT_IDR, formatReceiptTable, openWhatsApp } from '@/lib/utils';
import { cancelOrder, useStore } from '@/data/store';
import { useDbQuery } from '@/hooks/db-hooks';
import { toast } from 'sonner';
import ReceiptModal from '../../components/Receipt';
import { MidtransPaymentModal } from '../../components/MidtransPaymentModal';

// 2. Definisikan tipe untuk Props Komponen
interface HistoryViewProps {
  setView: (view: string) => void;
  customerName?: string | null;
  storeSettings?: any;
}

// 3. Definisikan tipe untuk return value dari fungsi getStatusDisplay
interface StatusDisplay {
  bg: string;
  text: string;
  label: string;
  Icon: LucideIcon;
}

export default function HistoryView({ setView, customerName, storeSettings }: HistoryViewProps) {
  const loading = !useStore(s => s.ordersLoaded);
  const [visibleCount, setVisibleCount] = useState<number>(10);

  // States untuk Struk Modal
  const [selectedTx, setSelectedTx] = useState<any | null>(null);
  const [selectedItems, setSelectedItems] = useState<any[]>([]);
  const [selectedPmName, setSelectedPmName] = useState<string>('Pembayaran');
  const [receiptOpen, setReceiptOpen] = useState<boolean>(false);

  const [paying, setPaying] = useState<{ tx: any; split: number; amount: number } | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const allTxs = useDbQuery<any>('transactions');
  const methods = useDbQuery<any>('paymentMethods');
  const history: any[] = React.useMemo(() => [...allTxs].sort((a, b) => Date.parse(b.date) - Date.parse(a.date)), [allTxs]);

  // Helper untuk styling status order
  const getStatusDisplay = (status?: string): StatusDisplay => {
    const s = (status || '').toLowerCase();
    if (s === 'completed' || s === 'selesai' || s === 'lunas') {
      return { 
        bg: 'bg-emerald-50 dark:bg-emerald-500/10', 
        text: 'text-emerald-600 dark:text-emerald-400', 
        label: 'Lunas', 
        Icon: CheckCircle2 
      };
    }
    if (s === 'processing' || s === 'diproses') {
      return { 
        bg: 'bg-blue-50 dark:bg-blue-500/10', 
        text: 'text-blue-600 dark:text-blue-400', 
        label: 'Diproses', 
        Icon: Package 
      };
    }
    if (s === 'cancelled' || s === 'batal') {
      return { 
        bg: 'bg-rose-50 dark:bg-rose-500/10', 
        text: 'text-rose-600 dark:text-rose-400', 
        label: 'Batal', 
        Icon: XCircle 
      };
    }
    if (s === 'belum lunas') {
      return { 
        bg: 'bg-amber-50 dark:bg-amber-500/10', 
        text: 'text-amber-600 dark:text-amber-400', 
        label: 'Belum Lunas', 
        Icon: Clock 
      };
    }
    // Default / Pending
    return { 
      bg: 'bg-slate-100 dark:bg-slate-800', 
      text: 'text-slate-600 dark:text-slate-400', 
      label: status || 'Menunggu', 
      Icon: Clock 
    };
  };

  const unpaidOnline = (tx: any) => tx.status === 'belum lunas' && (!!tx.split || tx.payment_channel === 'online');
  const canCancel = (tx: any) => tx.status === 'belum lunas' && tx.kitchen_status === 'pending' && !tx.payments?.length;

  const handleSendWaProof = (tx: any) => {
    const text = `Halo, saya ingin mengirim bukti pembayaran.\n\n*Pemesan:* ${tx.customer_name}\n*Meja:* ${formatReceiptTable(tx.table_number)}\n*No. pesanan:* ${tx.receipt_number}\n*Total tagihan:* ${FORMAT_IDR(tx.total)}\n*Metode:* ${tx.payment_method_name}`;
    if (!openWhatsApp(storeSettings?.phone, text)) toast.error('Nomor WhatsApp outlet belum diatur.');
  };

  /** Split bill dibayar per bagian, pesanan biasa sekaligus. */
  const continuePayment = (tx: any) => {
    if (!tx.split) return setPaying({ tx, split: 0, amount: tx.total - (tx.payment_amount || 0) });
    const index = tx.split.findIndex((_: any, i: number) => !tx.payments?.some((p: any) => p.split === i + 1));
    const portion = tx.split[index];
    if (!portion || portion.method === 'tunai' || portion.amount > tx.total - (tx.payment_amount || 0)) return toast.info('Sisa tagihan dibayar di kasir.');
    setPaying({ tx, split: index + 1, amount: portion.amount });
  };

  const handleCancel = async (tx: any) => {
    if (!window.confirm(`Batalkan pesanan ${tx.receipt_number}?`)) return;
    setCancelling(tx.id);
    try {
      const result = await cancelOrder(tx.id, true);
      if (result.status === 'batal') toast.success('Pesanan dibatalkan.');
      else toast.info('Pembayarannya sudah masuk, jadi pesanan tetap diproses.');
    } catch (e) { toast.error((e as Error).message); }
    finally { setCancelling(null); }
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-950 h-screen animate-in fade-in duration-300">
      
      {/* Sticky Header */}
      <div className="sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl px-4 pt-6 pb-4 border-b border-slate-200/60 dark:border-slate-800/60 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center">
        <button 
          onClick={() => setView('others')} 
          className="w-11 h-11 flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-full active:scale-95 transition-all shrink-0"
        >
          <ChevronLeft size={22} className="text-slate-700 dark:text-slate-300" />
        </button>
        <h1 className="flex-1 text-center font-bold text-lg text-slate-900 dark:text-white pr-11">
          Riwayat pesanan
        </h1>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 p-4 pb-[180px] overflow-y-auto">
        {loading ? (
          /* Skeleton Loading */
          <div className="space-y-3 sm:space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-100 dark:border-slate-800 shadow-sm relative overflow-hidden">
                {/* Bagian Atas: Tanggal & Nomor Orders (SKELETON) */}
                <div className="flex justify-between items-start mb-3 gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <div className="w-3 h-3 sm:w-3.5 sm:h-3.5 bg-slate-200 dark:bg-slate-800 rounded-full animate-pulse" />
                      <div className="h-3 w-32 bg-slate-200 dark:bg-slate-800 animate-pulse rounded-sm" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 bg-slate-200 dark:bg-slate-800 rounded-full animate-pulse" />
                      <div className="h-4 sm:h-[18px] w-28 sm:w-36 bg-slate-200 dark:bg-slate-800 animate-pulse rounded-sm" />
                    </div>
                  </div>
                  
                  {/* Badge Status (SKELETON) */}
                  <div className="px-2 py-1 sm:px-2.5 sm:py-1 rounded-md mt-0.5 bg-slate-200 dark:bg-slate-800 animate-pulse w-16 h-[22px] sm:h-6 flex-shrink-0" />
                </div>
                
                {/* Pemisah Struk (Dashed Line) */}
                <div className="relative h-0 border-t-2 border-dashed border-slate-100 dark:border-slate-800 my-4">
                  <div className="absolute -left-[26px] -top-2 w-4 h-4 bg-slate-50 dark:bg-slate-950 rounded-full border border-slate-100 dark:border-slate-800 animate-in fade-in slide-in-from-bottom-2 duration-300" />
                  <div className="absolute -right-[26px] -top-2 w-4 h-4 bg-slate-50 dark:bg-slate-950 rounded-full border border-slate-100 dark:border-slate-800 animate-in fade-in slide-in-from-bottom-2 duration-300" />
                </div>

                {/* Bagian Bawah: Total & Info Table (SKELETON) */}
                <div className="flex justify-between items-end relative z-10 gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="h-2.5 sm:h-3 w-20 bg-slate-200 dark:bg-slate-800 animate-pulse rounded-sm mb-1 sm:mb-1.5" />
                    <div className="h-5 sm:h-6 w-24 sm:w-32 bg-slate-200 dark:bg-slate-800 animate-pulse rounded-sm" />
                  </div>
                  
                  <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
                    <div className="text-right border-r border-slate-200 dark:border-slate-700 pr-2 sm:pr-4 flex flex-col items-end">
                      <div className="h-2.5 sm:h-3 w-10 bg-slate-200 dark:bg-slate-800 animate-pulse rounded-sm mb-1 sm:mb-1.5" />
                      <div className="h-4 sm:h-5 w-14 bg-slate-200 dark:bg-slate-800 animate-pulse rounded-sm" />
                    </div>
                    
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-slate-200 dark:bg-slate-800 animate-pulse flex-shrink-0" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : history.length === 0 ? (
          /* Empty State */
          <div className="flex flex-col items-center justify-center h-full text-center px-6 mt-10">
            <div className="w-24 h-24 bg-blue-50 dark:bg-slate-800 rounded-full flex items-center justify-center mb-6 shadow-inner">
              <FileText size={40} strokeWidth={1.5} className="text-blue-500 dark:text-slate-400" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
              Belum Ada Transaksi
            </h2>
            <p className="text-slate-500 dark:text-slate-400 text-sm max-w-[260px] leading-relaxed">
              Kelihatannya Anda belum membuat pesanan. Yuk, lihat katalog dan mulai belanja!
            </p>
            <button 
              onClick={() => setView('menu')} 
              className="mt-8 bg-blue-600 text-white px-8 py-3.5 rounded-full font-semibold shadow-lg shadow-blue-600/20 active:scale-95 transition-all hover:bg-blue-700"
            >
              Lihat Katalog
            </button>
          </div>
        ) : (
          /* Transaction List */
          <div className="space-y-3 sm:space-y-4">
            {history.slice(0, visibleCount).map((tx: any) => {
              const statusInfo = getStatusDisplay(tx.status);
              const txDate = new Date(tx.date || tx.created_at || new Date());
              
              return (
                <div 
                  key={tx.id} 
                  className="group bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-md transition-all relative overflow-hidden active:scale-[0.98] cursor-pointer"
                  onClick={() => {
                    setSelectedTx(tx);
                    setSelectedItems(tx.items);
                    setSelectedPmName(tx.payments?.[0]?.method_name || tx.payment_method_name || 'Pembayaran');
                    setReceiptOpen(true);
                  }}
                >
                  {/* Bagian Atas: Tanggal & Nomor Orders */}
                  <div className="flex justify-between items-start mb-3 gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-1 text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5 flex-wrap">
                        <Clock size={12} className="sm:w-3.5 sm:h-3.5" />
                        <span>
                          {txDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                          <span className="mx-1">•</span>
                          {txDate.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <RpIcon size={14} className="text-slate-400 sm:w-4 sm:h-4" />
                        <p className="font-extrabold text-[14px] sm:text-[15px] text-slate-900 dark:text-white truncate">
                          {tx.receipt_number || `ORD-${tx.id.toString().slice(-5).toUpperCase()}`}
                        </p>
                      </div>
                    </div>

                    {/* Badge Status */}
                    <div className={`flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-2.5 sm:py-1 text-[9px] sm:text-[10px] font-bold uppercase rounded-md tracking-wider border border-transparent flex-shrink-0 mt-0.5 ${statusInfo.bg} ${statusInfo.text}`}>
                      <statusInfo.Icon size={12} strokeWidth={3} className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      {statusInfo.label}
                    </div>
                  </div>
                  
                  {/* Pemisah Struk (Dashed Line) */}
                  <div className="relative h-0 border-t-2 border-dashed border-slate-100 dark:border-slate-800 my-4">
                    {/* Lubang pinggir struk (opsional, detail UI estetik) */}
                    <div className="absolute -left-[26px] -top-2 w-4 h-4 bg-slate-50 dark:bg-slate-950 rounded-full border border-slate-100 dark:border-slate-800 animate-in fade-in slide-in-from-bottom-2 duration-300" />
                    <div className="absolute -right-[26px] -top-2 w-4 h-4 bg-slate-50 dark:bg-slate-950 rounded-full border border-slate-100 dark:border-slate-800 animate-in fade-in slide-in-from-bottom-2 duration-300" />
                  </div>

                  {/* Bagian Bawah: Total & Info Table */}
                  <div className="flex justify-between items-end relative z-10 gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-0.5 sm:mb-1">
                        Total Belanja
                      </p>
                      <p className="font-black text-lg sm:text-xl text-blue-600 dark:text-blue-400 truncate">
                        {FORMAT_IDR(tx.total)}
                      </p>
                    </div>
                    
                    <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
                      {tx.table_number && (
                        <div className="text-right border-r border-slate-200 dark:border-slate-700 pr-2 sm:pr-4">
                          <p className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-0.5 sm:mb-1">
                            {String(tx.table_number) === 'Bawa Pulang' ? 'Tipe' : 'Meja'}
                          </p>
                          <p className="font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate max-w-[80px] sm:max-w-[120px]">
                            {String(tx.table_number) === 'Bawa Pulang' ? 'Bawa pulang' : tx.table_number}
                          </p>
                        </div>
                      )}
                      
                      {/* Chevron Detail Indicator */}
                      <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-slate-50 dark:bg-slate-800 group-hover:bg-blue-50 dark:group-hover:bg-slate-700 flex items-center justify-center text-slate-400 group-hover:text-blue-600 transition-colors flex-shrink-0">
                        <ChevronRight size={16} className="sm:w-[18px] sm:h-[18px]" strokeWidth={2.5} />
                      </div>
                    </div>
                  </div>

                  {/* WA Send Proof Button for unpaid manual web orders */}
                  {(tx as any).status === 'belum lunas' && (tx as any).payment_channel === 'manual' && (
                    <button
                      onClick={(e) => { e.stopPropagation(); handleSendWaProof(tx as any); }}
                      className="mt-3 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-xs font-bold active:scale-[0.98] transition-all"
                    >
                      <MessageCircle size={14} />
                      Kirim Bukti Pembayaran via WhatsApp
                    </button>
                  )}

                  {/* Continue Split Bill Button */}
                  {unpaidOnline(tx) && (
                    <button
                      onClick={(e) => { e.stopPropagation(); continuePayment(tx); }}
                      className="mt-3 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-500/10 dark:hover:bg-blue-500/20 border border-blue-200 dark:border-blue-500/30 text-blue-700 dark:text-blue-400 text-xs font-bold active:scale-[0.98] transition-all"
                    >
                      <RpIcon size={14} />
                      Lanjutkan pembayaran
                    </button>
                  )}
                  {canCancel(tx) && (
                    <button
                      onClick={(e) => { e.stopPropagation(); void handleCancel(tx); }}
                      disabled={cancelling === tx.id}
                      className="mt-2 w-full py-2.5 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-xs font-bold disabled:opacity-50"
                    >
                      {cancelling === tx.id ? 'Membatalkan...' : 'Batalkan pesanan'}
                    </button>
                  )}

                  {/* Efek Cahaya / Glow Latar Belakang (Samar) */}
                  <div className="absolute -right-10 -bottom-10 w-32 h-32 bg-blue-500/5 rounded-full blur-2xl pointer-events-none" />
                </div>
              );
            })}
            
            {history.length > visibleCount && (
              <button 
                onClick={() => setVisibleCount(c => c + 10)} 
                className="w-full bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-blue-600 dark:text-blue-400 font-bold py-3.5 rounded-2xl transition-all shadow-sm active:scale-95"
              >
                Lihat Selanjutnya
              </button>
            )}
          </div>
        )}
      </div>

      {/* Receipt Modal */}
      {selectedTx && (
        <ReceiptModal
          open={receiptOpen}
          onClose={() => {
            setReceiptOpen(false);
            setSelectedTx(null);
          }}
          transaction={selectedTx}
          items={selectedItems}
          storeSettings={storeSettings || undefined}
          paymentMethodName={selectedPmName}
        />
      )}

      {/* Midtrans Modal for Continuing Split Bill */}
      <MidtransPaymentModal
        isOpen={!!paying}
        orderId={paying?.tx.id}
        split={paying?.split}
        paymentType={paying?.tx.split ? 'qris' : methods.find((m: any) => m.id === paying?.tx.payment_method_id)?.category}
        amount={paying?.amount ?? 0}
        customerName={customerName}
        onPaid={() => { setPaying(null); toast.success('Pembayaran berhasil.'); }}
        onUnpaid={() => { setPaying(null); toast.info('Pembayaran belum masuk.'); }}
      />
    </div>
  );
}
