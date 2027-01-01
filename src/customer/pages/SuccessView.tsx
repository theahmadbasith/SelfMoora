import React, { useState, useEffect } from 'react';
import { BellRing, Check, Home, ChefHat, MessageCircle } from 'lucide-react';
import { RpIcon } from '@/components/ui/RpIcon';
import Receipt from '../../components/Receipt';
import { useDbQuery, StoreSettings } from '@/hooks/db-hooks';
import { FORMAT_IDR, openWhatsApp } from '@/lib/utils';
import { placeText } from '../../../shared/place';
import { followOrder, pushAllowed, pushAvailable } from '@/lib/fcm';
import { toast } from 'sonner';

// ==========================================
// Tipe Data & Interfaces (TypeScript)
// ==========================================

export interface TransactionData {
  status?: string;
  receipt_number?: string;
  receiptNumber?: string;
  total?: number;
  [key: string]: any; // Untuk mendukung properti lain dari database
}

export interface FinalOrderData {
  transaction?: TransactionData;
  items?: any[]; // Bisa diganti dengan interface CartItem spesifik jika ada
  paymentMethodName?: string;
  [key: string]: any;
}

export interface SuccessViewProps {
  setView: (view: string) => void;
  finalOrderData: FinalOrderData | null;
}

export default function SuccessView({ setView, finalOrderData }: SuccessViewProps) {
  // Diubah ke false agar pengguna bisa melihat layar "Sukses" yang cantik ini
  // sebelum memutuskan untuk membuka popup Struk secara manual.
  const [receiptOpen, setReceiptOpen] = useState<boolean>(false); 
  
  // Mengambil dan menentukan tipe data query dari DB
  const storeSettingsList = (useDbQuery('storeSettings') as StoreSettings[]) ?? [];
  const storeSettings: StoreSettings | undefined = storeSettingsList[0] || undefined;
  
  const orders = useDbQuery<any>('transactions');
  const liveTransaction = orders.find(t => t.id === finalOrderData?.transaction?.id) || finalOrderData?.transaction;
  const orderId = finalOrderData?.transaction?.id as string | undefined;
  const [following, setFollowing] = useState(false);

  const follow = async (ask: boolean) => {
    if (!orderId) return;
    try {
      if (await followOrder(orderId)) { setFollowing(true); if (ask) toast.success('Kami kabari saat pesanan Anda siap.'); }
      else if (ask) toast.info('Notifikasi tidak diizinkan di browser ini.');
    } catch (e) { console.warn('[notifikasi]', e); if (ask) toast.error('Notifikasi gagal diaktifkan.'); }
  };
  useEffect(() => {
    window.scrollTo(0, 0);
    if (orderId && pushAllowed()) void follow(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);
  useEffect(() => { if (!finalOrderData) setView('tracking'); }, [finalOrderData, setView]);

  if (!finalOrderData) return null;

  const isLunas: boolean = liveTransaction?.status === 'lunas' || liveTransaction?.status === 'completed';
  const orderNumber: string = liveTransaction?.receipt_number || liveTransaction?.receiptNumber || 'TX-???';
  const total: number = liveTransaction?.total || 0;
  
  // Deteksi pembayaran manual non-kasir (QRIS manual, E-Wallet manual, Transfer Bank manual)
  const isManualNonCash = !isLunas && liveTransaction?.payment_channel === 'manual';

  // Kirim bukti transfer manual via WhatsApp
  const handleSendWaProof = () => {
    const items = (finalOrderData.items || []).map((i: any) => `- ${i.product_name} x${i.quantity} (${FORMAT_IDR(i.subtotal)})`).join('\n');
    const text = `Halo, saya ingin mengirim bukti pembayaran.\n\n*Pemesan:* ${liveTransaction?.customer_name}\n*Nomor antrian:* ${liveTransaction?.queue_number ?? '-'}\n*Tempat:* ${placeText(liveTransaction?.table_number)}\n*No. pesanan:* ${orderNumber}\n\n${items}\n\n*Total tagihan:* ${FORMAT_IDR(total)}\n*Metode:* ${liveTransaction?.payment_method_name}`;
    if (!openWhatsApp(storeSettings?.phone, text)) toast.error('Nomor WhatsApp outlet belum diatur.');
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-950 min-h-screen items-center justify-center p-6 text-center animate-in fade-in duration-300">
      
      {/* Animated Success Icon */}
      <div className="relative mb-8">
        {/* Background pulsing glow */}
        <div className="absolute inset-0 bg-emerald-500/20 dark:bg-emerald-500/10 rounded-full animate-ping" style={{ animationDuration: '2s' }} />
        
        {/* Main Circle */}
        <div className="relative w-28 h-28 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center text-emerald-500 dark:text-emerald-400 shadow-inner border-4 border-white dark:border-slate-900">
          <Check size={56} strokeWidth={3} className="animate-in zoom-in spin-in-12 duration-500 delay-150" />
        </div>
      </div>

      {/* Typography */}
      <h2 className="text-3xl font-black text-slate-900 dark:text-white mb-3 tracking-tight">
        {isLunas ? 'Pembayaran berhasil' : 'Pesanan tercatat'}
      </h2>
      <p className="text-slate-500 dark:text-slate-400 mb-8 max-w-[320px] mx-auto leading-relaxed text-sm">
        {isLunas 
          ? 'Terima kasih, pembayaran telah diterima dan pesanan Anda segera kami siapkan.' 
          : isManualNonCash
            ? `Silakan selesaikan transfer ${FORMAT_IDR(total)} ke rekening tujuan, lalu tekan tombol kirim bukti pembayaran via WhatsApp di bawah.`
            : `Silakan siapkan uang tunai sebesar ${FORMAT_IDR(total)} dan lakukan pembayaran di kasir agar pesanan Anda dapat diproses.`}
      </p>

      {liveTransaction?.queue_number && <div className="mb-6 w-full max-w-sm rounded-[1.5rem] bg-blue-600 p-5 text-white"><p className="text-sm">Nomor antrian Anda</p><p className="text-6xl font-black leading-tight tabular-nums">{liveTransaction.queue_number}</p><p className="text-sm text-blue-100">{placeText(liveTransaction.table_number)}</p></div>}

      {/* Mini Order Summary Card */}
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-[1.5rem] p-5 shadow-sm border border-slate-100 dark:border-slate-800 mb-8 text-left space-y-4">
        <div className="flex justify-between items-center">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1">
              Nomor pesanan
            </p>
            <p className="font-extrabold text-slate-900 dark:text-white text-base">
              {orderNumber}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1">
              Status
            </p>
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${isLunas ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-400' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/30 dark:text-amber-400'}`}>
              {isLunas ? 'Lunas' : 'Belum Lunas'}
            </span>
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="font-bold text-slate-800 dark:text-slate-200">{FORMAT_IDR(liveTransaction?.subtotal || 0)}</span>
          </div>
          {(liveTransaction?.discount_amount || liveTransaction?.discountAmount) > 0 && (
            <div className="flex justify-between text-red-500">
              <span>Diskon</span>
              <span className="font-bold">-{FORMAT_IDR(liveTransaction?.discount_amount || liveTransaction?.discountAmount || 0)}</span>
            </div>
          )}
          {(liveTransaction?.tax_amount || liveTransaction?.taxAmount) > 0 && (
            <div className="flex justify-between text-blue-600 dark:text-blue-400">
              <span>Pajak</span>
              <span className="font-bold">+{FORMAT_IDR(liveTransaction?.tax_amount || liveTransaction?.taxAmount || 0)}</span>
            </div>
          )}
          {(liveTransaction?.admin_fee || liveTransaction?.adminFee) > 0 && (
            <div className="flex justify-between text-blue-600 dark:text-blue-400">
              <span>Biaya Admin</span>
              <span className="font-bold">+{FORMAT_IDR(liveTransaction?.admin_fee || liveTransaction?.adminFee || 0)}</span>
            </div>
          )}
          <div className="flex justify-between text-sm font-black text-slate-900 dark:text-white border-t border-slate-100 dark:border-slate-800 pt-2">
            <span>Total</span>
            <span className="text-blue-600 dark:text-blue-400">{FORMAT_IDR(total)}</span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="space-y-3 w-full max-w-sm">
        {pushAvailable() && !following && (
          <button onClick={() => void follow(true)} className="w-full flex items-center justify-center gap-2 rounded-[1.2rem] py-3.5 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-bold text-sm hover:bg-blue-50 dark:hover:bg-blue-900/20">
            <BellRing size={18} /> Kabari saya saat siap
          </button>
        )}
        
        {/* Render WA proof submission if manual non-cash */}
        {isManualNonCash ? (
          <>
            <button 
              onClick={handleSendWaProof}
              className="w-full flex items-center justify-center gap-2 rounded-[1.2rem] py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base transition-all active:scale-[0.98] shadow-lg shadow-emerald-600/20"
            >
              <MessageCircle size={20} strokeWidth={2.5} />
              Kirim Bukti via WhatsApp
            </button>
            <div className="w-full text-center py-2 text-xs font-semibold text-amber-500 flex items-center justify-center gap-1.5 bg-amber-500/5 rounded-xl border border-amber-500/10">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              Menunggu verifikasi pembayaran
            </div>
          </>
        ) : (
          /* Tombol Utama (Struk) */
          <button 
            onClick={() => setReceiptOpen(true)}
            disabled={!isLunas}
            className={`w-full flex items-center justify-center gap-2 rounded-[1.2rem] py-4 font-bold text-base transition-all ${
              isLunas 
                ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20 active:scale-[0.98]' 
                : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed border border-slate-200 dark:border-slate-700 shadow-inner'
            }`}
          >
            <RpIcon size={20} strokeWidth={2.5} />
            {isLunas ? 'Lihat Struk Digital' : 'Menunggu konfirmasi kasir'}
          </button>
        )}

        {/* Tombol Sekunder (Split jadi 2) */}
        <div className="grid grid-cols-2 gap-3">
          <button 
            onClick={() => setView('tracking')}
            className="flex items-center justify-center gap-2 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-[1.2rem] py-3.5 font-bold text-sm active:scale-95 transition-all shadow-sm"
          >
            <ChefHat size={18} />
            Lacak pesanan
          </button>
          
          <button 
            onClick={() => setView('landing')}
            className="flex items-center justify-center gap-2 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 rounded-[1.2rem] py-3.5 font-bold text-sm active:scale-95 transition-all shadow-sm"
          >
            <Home size={18} />
            Ke beranda
          </button>
        </div>

      </div>

      {/* Komponen Struk Modal */}
      <Receipt 
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        transaction={liveTransaction as any}
        items={finalOrderData.items}
        storeSettings={storeSettings}
        paymentMethodName={finalOrderData.paymentMethodName}
      />
    </div>
  );
}
