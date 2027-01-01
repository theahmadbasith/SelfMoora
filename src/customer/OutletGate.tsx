import { MapPin, RefreshCw, Store } from 'lucide-react';
import { chooseOutlet } from '@/data/outlet';
import { loadMenu, useStore } from '@/data/store';

/** Tampil sebelum menu siap: memuat, memilih outlet, atau outlet sedang tidak melayani. */
export default function OutletGate() {
  const status = useStore((s) => s.status);
  const message = useStore((s) => s.message);
  const outlets = useStore((s) => s.outlets);

  if (status === 'loading')
    return (
      <div className="min-h-[100dvh] bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <RefreshCw
          className="w-7 h-7 animate-spin text-blue-600"
          aria-label="Memuat menu"
        />
      </div>
    );

  return (
    <div className="min-h-[100dvh] bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-5 font-sans">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm p-6 sm:p-8">
        <img src="/logo.svg" alt="Moora" className="w-14 h-14 mx-auto mb-5" />
        {status === 'choose' && outlets.length > 0 ? (
          <>
            <h1 className="text-xl font-bold text-center text-slate-900 dark:text-white">
              Pilih outlet
            </h1>
            <p className="text-sm text-center text-slate-500 dark:text-slate-400 mt-1 mb-6">
              Menu dan harga bisa berbeda di tiap outlet.
            </p>
            <div className="space-y-3">
              {outlets.map((o) => (
                <button
                  key={o.id}
                  onClick={() => chooseOutlet(o.id)}
                  className="w-full flex items-center gap-4 text-left p-4 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-blue-500 active:scale-[0.99] transition-all"
                >
                  <span className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <Store size={20} />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-bold text-slate-900 dark:text-white truncate">
                      {o.name}
                    </span>
                    {o.address && (
                      <span className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        <MapPin size={12} className="shrink-0" />
                        <span className="truncate">{o.address}</span>
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="text-center">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Menu belum bisa dibuka
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 mb-6">
              {message ||
                'Belum ada outlet yang melayani pesanan lewat web. Silakan pesan di kasir.'}
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => chooseOutlet(null)}
                className="flex-1 h-12 rounded-2xl border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-700 dark:text-slate-200"
              >
                Pilih outlet
              </button>
              <button
                onClick={() => void loadMenu()}
                className="flex-1 h-12 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
              >
                Coba lagi
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
