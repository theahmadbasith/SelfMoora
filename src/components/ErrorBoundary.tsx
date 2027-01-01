import { Component, type ErrorInfo, type ReactNode } from 'react';
import { CloudOff, RefreshCw } from 'lucide-react';

const RELOADED = 'chunk_reload';
/** Terjadi bila halaman masih terbuka saat versi baru dipasang: berkas lamanya sudah tidak ada. */
const isOldFile = (error: Error) =>
  /dynamically imported module|Importing a module script failed|error loading dynamically/i.test(
    error.message,
  );

/** Menggantikan layar putih saat ada galat yang tidak tertangani. */
export default class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[galat]', error, info.componentStack);
    if (!isOldFile(error) || sessionStorage.getItem(RELOADED)) return;
    sessionStorage.setItem(RELOADED, '1');
    window.location.reload();
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div
        role="alert"
        className="grid min-h-[100dvh] place-content-center justify-items-center bg-slate-50 p-8 text-center font-sans dark:bg-slate-950"
      >
        <CloudOff size={52} strokeWidth={1.25} className="text-slate-400" />
        <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
          Halaman gagal dibuka
        </h1>
        <p className="mt-1.5 max-w-xs text-slate-600 dark:text-slate-300">
          Keranjang dan pesanan Anda tetap tersimpan. Muat ulang untuk
          melanjutkan.
        </p>
        <button
          type="button"
          onClick={() => window.location.replace('/')}
          className="mt-6 flex h-12 items-center gap-2 rounded-2xl bg-primary px-7 font-bold text-white"
        >
          <RefreshCw size={18} />
          Muat ulang
        </button>
      </div>
    );
  }
}
