import { closeSplash, nameSplash, splashLeft } from '@/lib/splash';
import type { AskPhone } from '../../shared/phone';
import React, {
  lazy,
  Suspense,
  useState,
  useEffect,
  useMemo,
  useCallback,
} from 'react';
import { ShoppingBag, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';

// Pastikan module-module ini sudah mendukung atau memiliki deklarasi TypeScript
import { useDbQuery, type StoreSettings } from '@/hooks/db-hooks';
import { startSync, useStore } from '@/data/store';
import OutletGate from './OutletGate';
import { FORMAT_IDR, base64Decode, generateTableId } from '@/lib/utils';
import { setThemeHue } from '@/lib/theme';
import { DINE_IN, TAKEAWAY, isQueue } from '../../shared/place';
import { reorder, reorderText } from '../../shared/reorder';

// Pages - Code-split
//
// Hanya layar pertama (Splash + Landing) dimuat eager. All halaman lain
// (Menu, Checkout, Tracking, Others, History, Success, Split) beserta BottomNav,
// MenuDetailSheet, dan CustomerInfoModal di-lazy-load: pelanggan yang baru membuka
// aplikasi hanya butuh splash lalu landing, jadi memuat semuanya di awal hanya
// menambah ratusan kB yang tidak pernah dipakai.
import LandingView from './pages/LandingView';

const MenuView = lazy(() => import('./pages/MenuView'));
const CheckoutView = lazy(() => import('./pages/CheckoutView'));
const TrackingView = lazy(() => import('./pages/TrackingView'));
const OthersView = lazy(() => import('./pages/OthersView'));
const HistoryView = lazy(() => import('./pages/HistoryView'));
const SuccessView = lazy(() => import('./pages/SuccessView'));
const SplitView = lazy(() => import('./pages/SplitView'));

const BottomNav = lazy(() => import('./components/BottomNav'));
const MenuDetailSheet = lazy(() => import('./components/MenuDetailSheet'));
const CustomerInfoModal = lazy(() => import('./components/CustomerInfoModal'));

// Notifikasi "order siap" berjalan terus lintas halaman, jadi tetap eager.
import GlobalReadyAlert from './components/GlobalReadyAlert';

/** Kerangka halaman selama berkasnya diunduh. */
const PageSkeleton = () => (
  <div
    role="status"
    aria-label="Memuat halaman"
    className="mx-auto w-full max-w-2xl flex-1 animate-pulse space-y-4 p-4"
  >
    <div className="h-12 w-2/3 rounded-2xl bg-slate-200 dark:bg-slate-800" />
    {[1, 2, 3].map((index) => (
      <div
        key={index}
        className="h-32 rounded-3xl bg-slate-200 dark:bg-slate-800"
      />
    ))}
  </div>
);

// ==========================================
// Tipe Data & Interfaces
// ==========================================

export interface Variant {
  id: string | number;
  name: string;
  price: number;
}

export interface MenuItem {
  id: string | number;
  name: string;
  price: number;
  image?: string;
  description?: string;
  stock?: number;
  [key: string]: unknown; // Menggunakan unknown untuk menghindari 'any' yang tidak aman
}

export interface CartItem extends MenuItem {
  cartId: number;
  qty: number;
  notes: string;
  selectedVariants: Variant[];
}

// Format final data transaksi untuk dikirim antar page
export interface FinalOrderData {
  transaction: {
    id?: string | number;
    receipt_number?: string;
    [key: string]: unknown;
  };
  items: unknown[];
  paymentMethodName: string;
}

export default function CustomerApp() {
  // Ambil view awal dari URL jika ada
  const getInitialView = (): string => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('view') || 'splash';
    }
    return 'splash';
  };

  // ==========================================
  // States
  // ==========================================
  const [viewState, setViewState] = useState<string>(getInitialView);
  const [customerName, setCustomerName] = useState<string>(() => {
    if (typeof window !== 'undefined')
      return localStorage.getItem('moora_customerName') || '';
    return '';
  });
  const [customerPhone, setCustomerPhone] = useState(
    () => localStorage.getItem('moora_customerPhone') || '',
  );
  const [tableNumber, setTableNumber] = useState<string>(() => {
    if (typeof window !== 'undefined')
      return localStorage.getItem('moora_tableNumber') || '';
    return '';
  });

  useEffect(startSync, []);

  // Global audio instances for notification sounds & context unlocker (Chrome / Android Autoplay bypass)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const notifAudio = new Audio('/notif.mp3');
    const siapAudio = new Audio('/siap.mp3');

    notifAudio.preload = 'auto';
    siapAudio.preload = 'auto';

    let unlocked = false;
    let lastPlayedTime = 0;
    // Grace period 4 seconds setelah mount agar suara tidak dimainkan
    // akibat FCM foreground listener atau data Firestore yang dimuat awal.
    const audioMountTime = Date.now();

    const unlock = () => {
      if (unlocked) return;

      // Play a short silent/paused cycle to unlock the browser AudioContext
      notifAudio
        .play()
        .then(() => {
          notifAudio.pause();
          notifAudio.currentTime = 0;
        })
        .catch((err) => console.debug('[Audio] Unlock notifAudio failed', err));

      siapAudio
        .play()
        .then(() => {
          siapAudio.pause();
          siapAudio.currentTime = 0;
          unlocked = true;
          cleanup();
          console.info('[Audio] Browser AudioContext unlocked successfully');
        })
        .catch((err) => console.debug('[Audio] Unlock siapAudio failed', err));
    };

    const cleanup = () => {
      document.removeEventListener('click', unlock);
      document.removeEventListener('touchstart', unlock);
      document.removeEventListener('keydown', unlock);
    };

    document.addEventListener('click', unlock);
    document.addEventListener('touchstart', unlock);
    document.addEventListener('keydown', unlock);

    // Expose global play function with built-in 5s throttle to prevent overlapping double-plays
    (window as any).playReadyNotificationSound = () => {
      const now = Date.now();
      // Cegah suara diputar dalam 4 seconds pertama setelah mount (startup grace period)
      if (now - audioMountTime < 4000) {
        return;
      }
      if (now - lastPlayedTime < 5000) {
        return;
      }
      lastPlayedTime = now;

      notifAudio.currentTime = 0;
      siapAudio.currentTime = 0;

      notifAudio
        .play()
        .then(() => {
          setTimeout(() => {
            siapAudio
              .play()
              .catch((e) => console.warn('[Audio] siapAudio.play blocked:', e));
          }, 500);
        })
        .catch((e) => {
          console.warn(
            '[Audio] notifAudio.play blocked, trying fallback...',
            e,
          );
          siapAudio
            .play()
            .catch((err) =>
              console.warn('[Audio] siapAudio fallback blocked:', err),
            );
        });
    };

    return () => {
      cleanup();
      delete (window as any).playReadyNotificationSound;
    };
  }, []);

  // Modals
  const [showCustomerModal, setShowCustomerModal] = useState<boolean>(false);

  // Data States
  const [cart, setCart] = useState<CartItem[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const savedCart = localStorage.getItem('moora_cart');
        return savedCart ? JSON.parse(savedCart) : [];
      } catch {
        return [];
      }
    }
    return [];
  });

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);

  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const saved = localStorage.getItem('moora_darkMode');
    if (saved !== null) return saved === 'true';
    return (
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    );
  });
  const [finalOrderData, setFinalOrderData] = useState<FinalOrderData | null>(
    null,
  );
  const [appliedVoucher, setAppliedVoucher] = useState<any>(null);
  const [splitConfig, setSplitConfig] = useState<any>(null);

  const storeSettings: StoreSettings | null =
    useDbQuery<StoreSettings>('storeSettings')[0] ?? null;
  const queue = isQueue((storeSettings as any)?.serviceMode);
  // Meja yang terakhir dipindai diingat supaya pelanggan bisa kembali dari pilihan bawa pulang.
  const [myTable, setMyTable] = useState<string>(
    () => localStorage.getItem('moora_myTable') || '',
  );
  useEffect(() => {
    localStorage.setItem('moora_myTable', myTable);
  }, [myTable]);
  const places = queue
    ? [DINE_IN, TAKEAWAY]
    : myTable
      ? [myTable, TAKEAWAY]
      : [TAKEAWAY];
  const products = useDbQuery<any>('products');
  const status = useStore((s) => s.status);

  // Keranjang tersimpan mengikuti menu terbaru: harga diperbarui, menu yang tidak dijual lagi dikeluarkan.
  useEffect(() => {
    if (status !== 'ready') return;
    setCart((old) => {
      let changed = false;
      const next = old.flatMap((item) => {
        const product = products.find((p) => String(p.id) === String(item.id));
        if (!product) {
          changed = true;
          return [];
        }
        const groups: any[] = product.variants ?? [];
        const variants = ((item.selectedVariants as any[]) ?? []).map((v) => {
          const option = groups
            .find((g) => g.name === v.groupName)
            ?.options?.find((o: any) => o.name === v.optionName);
          return option && { ...v, price: Number(option.price) || 0 };
        });
        if (variants.some((v) => !v)) {
          changed = true;
          return [];
        }
        if (
          product.price === item.price &&
          product.stock === item.stock &&
          JSON.stringify(variants) ===
            JSON.stringify(item.selectedVariants ?? [])
        )
          return [item];
        changed = true;
        return [
          {
            ...item,
            price: product.price,
            stock: product.stock,
            selectedVariants: variants,
          },
        ];
      });
      return changed ? next : old;
    });
  }, [products, status]);

  useEffect(() => {
    document.documentElement.dataset.theme =
      storeSettings?.selfOrderTheme || 'standar';
  }, [storeSettings?.selfOrderTheme]);
  useEffect(() => {
    if (storeSettings) setThemeHue(storeSettings.themeColor);
  }, [storeSettings?.themeColor]);

  // ==========================================
  // Custom Navigation & History Management
  // ==========================================
  const setView = useCallback(
    (newView: string, replace: boolean = false) => {
      if (newView === viewState) return;

      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('view', newView);

        if (replace) {
          window.history.replaceState({ view: newView }, '', url.toString());
        } else {
          window.history.pushState({ view: newView }, '', url.toString());
        }
      }

      setViewState(newView);
      // Stabil: reset scroll saat pindah menu/view
      try {
        window.scrollTo({
          top: 0,
          left: 0,
          behavior: 'instant' as ScrollBehavior,
        });
      } catch {
        try {
          window.scrollTo(0, 0);
        } catch {}
      }
    },
    [viewState],
  );

  // Handle PopState (Back/Forward browser/device button)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePopState = (event: PopStateEvent) => {
      // Close modal detail menu jika sedang terbuka saat user menekan back
      if (selectedItem) {
        setSelectedItem(null);
        return;
      }
      // Close modal customer info jika terbuka
      if (showCustomerModal) {
        setShowCustomerModal(false);
        return;
      }

      if (event.state && event.state.view) {
        setViewState(event.state.view);
      } else {
        const params = new URLSearchParams(window.location.search);
        setViewState(params.get('view') || 'landing');
      }
    };

    window.addEventListener('popstate', handlePopState);

    // Setup initial state di history
    if (!window.history.state) {
      const url = new URL(window.location.href);
      url.searchParams.set('view', viewState);
      window.history.replaceState({ view: viewState }, '', url.toString());
    }

    return () => window.removeEventListener('popstate', handlePopState);
  }, [viewState, selectedItem, showCustomerModal]);

  // ==========================================
  // Effect Syncs
  // ==========================================
  useEffect(() => {
    if (typeof window !== 'undefined')
      localStorage.setItem('moora_customerName', customerName);
  }, [customerName]);

  useEffect(() => {
    localStorage.setItem('moora_customerPhone', customerPhone);
  }, [customerPhone]);

  useEffect(() => {
    if (typeof window !== 'undefined')
      localStorage.setItem('moora_tableNumber', tableNumber);
  }, [tableNumber]);

  useEffect(() => {
    if (typeof window !== 'undefined')
      localStorage.setItem('moora_cart', JSON.stringify(cart));
  }, [cart]);

  // Sync dark mode to document root for desktop/global styles and persist
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (isDarkMode) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      localStorage.setItem('moora_darkMode', String(isDarkMode));
    } catch (e) {
      console.warn('Storage write error', e);
    }
  }, [isDarkMode]);

  // Handle URL Query Params and path segments for direct table scan
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const getTableFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      // Check query parameter 'table' or 'tabble'
      const tableVal = params.get('table') || params.get('tabble');
      if (tableVal) return tableVal.trim();

      // Check pathname (e.g. /table=3 or /tabble=3 or /table/3 or /tabble/3)
      const urlPath = window.location.pathname;
      const match =
        urlPath.match(/(?:table|tabble)=([^&#/]+)/i) ||
        urlPath.match(/(?:table|tabble)\/([^&#/]+)/i);
      if (match && match[1]) {
        return decodeURIComponent(match[1]);
      }
      return null;
    };

    const urlTable = getTableFromUrl();
    if (urlTable) {
      setTableNumber(urlTable);
    }
  }, []);

  // Validate table selection against Firestore active tables when storeSettings is loaded
  useEffect(() => {
    // Only validate if storeSettings is successfully loaded from Firestore
    if (!storeSettings) return;

    // Check if tableNumber is active in storeSettings.tables
    const activeTables = Array.isArray((storeSettings as any)?.tables)
      ? (storeSettings as any).tables
      : [];

    if (queue) {
      if (tableNumber !== TAKEAWAY && tableNumber !== DINE_IN)
        setTableNumber(DINE_IN);
      return;
    }
    if (tableNumber === TAKEAWAY) return;
    if (!tableNumber || tableNumber === DINE_IN) {
      setTableNumber(myTable || TAKEAWAY);
      return;
    }

    // Resolve tableNumber from hash ID to raw table name if possible
    let resolvedTable = activeTables.find(
      (t: any) =>
        generateTableId(String(t)) === tableNumber ||
        String(t).trim().toLowerCase() ===
          String(tableNumber).trim().toLowerCase(),
    );

    // Fallback: check base64 decoded match
    if (!resolvedTable) {
      try {
        const decoded = base64Decode(tableNumber);
        resolvedTable = activeTables.find(
          (t: any) =>
            String(t).trim().toLowerCase() === decoded.trim().toLowerCase(),
        );
      } catch (e) {}
    }

    if (resolvedTable) {
      setMyTable(String(resolvedTable));
      if (resolvedTable !== tableNumber) {
        setTableNumber(resolvedTable);
      }
      return;
    }

    // Invalid or inactive table: redirect to takeaway ("Bawa Pulang")
    setMyTable('');
    setTableNumber(TAKEAWAY);

    // Clean up URL query params and pathname if necessary to avoid persistent invalid state in URL
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('table');
      url.searchParams.delete('tabble');

      // If the pathname was "/table=X" or "/tabble=X", reset to "/"
      if (
        url.pathname.toLowerCase().includes('table=') ||
        url.pathname.toLowerCase().includes('tabble=')
      ) {
        url.pathname = '/';
      }

      window.history.replaceState(window.history.state, '', url.toString());
    }

    toast.error(
      'QR meja ini sudah tidak berlaku. Minta bantuan kasir, atau pesan untuk dibawa pulang.',
      {
        id: 'table-validation-error', // Prevent duplicate toasts
      },
    );
  }, [storeSettings, tableNumber, queue, myTable]);

  const askPhone: AskPhone = storeSettings?.askWhatsapp ?? 'tidak';
  const unknown =
    !customerName.trim() ||
    customerName.trim().toLowerCase() === 'tamu' ||
    (askPhone === 'wajib' && !customerPhone);

  // Layar pembuka ada di index.html, jadi animasinya sudah berjalan sebelum aplikasi ini siap.
  useEffect(() => {
    nameSplash(storeSettings?.storeName);
  }, [storeSettings?.storeName]);
  useEffect(() => {
    if (viewState !== 'splash') return closeSplash();
    if (status === 'loading') return;
    const timer = setTimeout(() => setView('landing', true), splashLeft());
    return () => clearTimeout(timer);
  }, [viewState, status, setView]);

  // Nama, dan nomor bila diwajibkan outlet, ditanyakan sebelum pelanggan memesan.
  useEffect(() => {
    if (viewState !== 'splash' && status === 'ready' && unknown)
      setShowCustomerModal(true);
  }, [viewState, status, unknown, showCustomerModal]);

  // ==========================================
  // Business Logic
  // ==========================================
  const addToCart = (
    item: MenuItem,
    qty: number,
    notes: string,
    selectedVariants: Variant[],
  ) => {
    const already = cart
      .filter((c) => c.id === item.id)
      .reduce((sum, c) => sum + c.qty, 0);
    if (item.stock !== undefined && already + qty > item.stock) {
      toast.error(
        item.stock > already
          ? `Stok ${item.name} tinggal ${item.stock}.`
          : `Stok ${item.name} tidak cukup.`,
      );
      return;
    }
    const existingIndex = cart.findIndex(
      (c) =>
        c.id === item.id &&
        JSON.stringify(c.selectedVariants) ===
          JSON.stringify(selectedVariants) &&
        c.notes === notes,
    );

    if (existingIndex >= 0) {
      const newCart = [...cart];
      newCart[existingIndex] = {
        ...newCart[existingIndex],
        qty: newCart[existingIndex].qty + qty,
      };
      setCart(newCart);
    } else {
      setCart([
        ...cart,
        { ...item, cartId: Date.now(), qty, notes, selectedVariants },
      ]);
    }
    setSelectedItem(null);
  };

  /** Pesanan lama masuk keranjang dengan harga dan stok sekarang, lalu pelanggan memeriksanya. */
  const orderAgain = (order: any) => {
    const result = reorder(order.items ?? [], products, cart as any[]);
    const note = reorderText(result);
    if (!result.added) {
      toast.error(note || 'Menu di pesanan ini sedang tidak tersedia.');
      return;
    }
    setCart(result.cart as unknown as CartItem[]);
    if (note) toast.info(note);
    setView('checkout');
  };

  const directBuy = (
    item: MenuItem,
    qty: number,
    notes: string,
    selectedVariants: Variant[],
  ) => {
    addToCart(item, qty, notes, selectedVariants);
    setTimeout(() => setView('checkout'), 100);
  };

  const handleCustomerInfoSubmit = (
    name: string,
    table: string,
    phone: string,
  ) => {
    setCustomerName(name);
    setCustomerPhone(phone);
    setTableNumber(table);
    setShowCustomerModal(false);
  };

  const updateCartQty = (cartId: number, delta: number) => {
    setCart((prevCart) => {
      const newCart = prevCart
        .map((item) => {
          if (item.cartId === cartId) {
            const newQty = Math.max(0, item.qty + delta);
            return { ...item, qty: newQty };
          }
          return item;
        })
        .filter((item) => item.qty > 0);

      if (newCart.length === 0 && viewState === 'checkout') {
        setTimeout(() => setView('menu'), 0);
      }
      return newCart;
    });
  };

  const subtotal = cart.reduce(
    (sum, item) =>
      sum +
      (item.price +
        (item.selectedVariants ?? []).reduce(
          (extra, variant) => extra + variant.price,
          0,
        )) *
        item.qty,
    0,
  );

  // ==========================================
  // Render
  // ==========================================
  if (status !== 'ready' && viewState !== 'splash') return <OutletGate />;

  return (
    // Background utama selaras tema; darkmode diterapkan hingga ke akar
    <div
      className={`min-h-[100dvh] font-sans flex flex-col transition-colors duration-300 bg-slate-50 dark:bg-slate-950`}
    >
      {/* Halaman & komponen di bawah ini lazy-loaded; satu Suspense di sini
          cukup untuk semuanya. */}
      <Suspense fallback={<PageSkeleton />}>
        {/* Di layar lebar, hanya beranda dan menu yang melebar. */}
        <div
          className={`app-shell w-full ${['landing', 'menu', 'splash'].includes(viewState) ? 'max-w-[1920px]' : 'max-w-2xl'} mx-auto bg-white dark:bg-slate-950 flex-1 relative flex flex-col md:border-x border-slate-200 dark:border-slate-800 shadow-sm md:shadow-none overflow-hidden transition-all`}
        >
          <GlobalReadyAlert />

          {viewState === 'landing' && (
            <LandingView
              setView={setView}
              customerName={customerName}
              isDarkMode={isDarkMode}
              setIsDarkMode={setIsDarkMode}
              tableNumber={tableNumber}
              setSelectedItem={setSelectedItem}
              addToCart={addToCart as any}
              setSelectedCategory={setSelectedCategory}
            />
          )}

          {viewState === 'menu' && (
            <MenuView
              setView={setView}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              selectedCategory={selectedCategory}
              setSelectedCategory={setSelectedCategory}
              setSelectedItem={setSelectedItem}
              addToCart={addToCart as any}
              cart={cart}
              updateCartQty={updateCartQty}
            />
          )}

          {viewState === 'checkout' && (
            <CheckoutView
              setView={setView}
              cart={cart as any}
              updateCartQty={updateCartQty}
              setCart={setCart as any}
              appliedVoucher={appliedVoucher}
              setAppliedVoucher={setAppliedVoucher}
              onEditCustomer={() => setShowCustomerModal(true)}
              customerPhone={askPhone === 'tidak' ? '' : customerPhone}
              customerName={customerName}
              setFinalOrderData={setFinalOrderData as any}
              tableNumber={tableNumber}
              setTableNumber={setTableNumber}
              places={places}
              splitConfig={splitConfig}
              setSplitConfig={setSplitConfig}
            />
          )}
          {viewState === 'tracking' && (
            <TrackingView
              setView={setView}
              focusId={finalOrderData?.transaction?.id as string | undefined}
            />
          )}
          {viewState === 'others' && (
            <OthersView
              setView={setView}
              isDarkMode={isDarkMode}
              setIsDarkMode={setIsDarkMode}
              tableNumber={tableNumber}
              customerName={customerName}
              setCustomerName={setCustomerName}
            />
          )}
          {viewState === 'history' && (
            <HistoryView
              onReorder={orderAgain}
              setView={setView}
              customerName={customerName}
            />
          )}
          {viewState === 'success' && (
            <SuccessView
              setView={setView}
              orderId={finalOrderData?.transaction?.id as string | undefined}
              created={finalOrderData?.transaction}
            />
          )}
          {viewState === 'split' && (
            <SplitView
              setView={setView}
              cart={cart as any}
              customerPhone={askPhone === 'tidak' ? '' : customerPhone}
              customerName={customerName}
              appliedVoucher={appliedVoucher}
              setFinalOrderData={setFinalOrderData as any}
              setCart={setCart as any}
              tableNumber={tableNumber}
              splitConfig={splitConfig}
              setSplitConfig={setSplitConfig}
            />
          )}

          {/* Modal / Sheet Component */}
          {selectedItem && (
            <MenuDetailSheet
              item={selectedItem}
              onClose={() => setSelectedItem(null)}
              onAdd={addToCart}
              onDirectBuy={directBuy}
            />
          )}

          {showCustomerModal && status === 'ready' && tableNumber && (
            <CustomerInfoModal
              name={customerName}
              phone={customerPhone}
              ask={askPhone}
              place={tableNumber}
              places={places}
              onSubmit={handleCustomerInfoSubmit}
            />
          )}

          {/* Floating Cart & Navigation */}
          {['menu', 'tracking', 'others', 'landing'].includes(viewState) &&
            tableNumber && (
              <>
                {cart.length > 0 &&
                  viewState !== 'tracking' &&
                  viewState !== 'landing' &&
                  viewState !== 'others' && (
                    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 px-4 duration-300 animate-in fade-in slide-in-from-bottom-6 md:bottom-24">
                      <button
                        type="button"
                        onClick={() => setView('checkout')}
                        className="pointer-events-auto mx-auto flex h-16 w-full max-w-lg items-center gap-3.5 rounded-3xl bg-primary px-4 text-white shadow-[0_12px_30px_-10px_hsl(var(--primary)/0.7)] active:scale-[0.99]"
                      >
                        <span className="relative grid size-11 shrink-0 place-items-center rounded-2xl bg-white/20">
                          <ShoppingBag size={21} />
                          <span className="absolute -right-1.5 -top-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-white px-1.5 text-[13px] font-bold text-primary">
                            {cart.reduce((sum, item) => sum + item.qty, 0)}
                          </span>
                        </span>
                        <b className="flex-1 text-left text-lg tabular-nums">
                          {FORMAT_IDR(subtotal)}
                        </b>
                        <span className="flex items-center gap-1 font-bold">
                          Checkout
                          <ChevronRight size={20} />
                        </span>
                      </button>
                    </div>
                  )}

                <BottomNav currentView={viewState} setView={setView} />
              </>
            )}
        </div>
      </Suspense>
    </div>
  );
}
