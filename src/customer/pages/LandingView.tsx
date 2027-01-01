import { useMemo } from 'react';
import { ArrowRight, MapPin, Moon, Navigation, Store, Sun } from 'lucide-react';
import { toast } from 'sonner';
import type { Target } from '@/banner/model';
import { safeLink } from '@/banner/text';
import PromoCarousel from '@/components/PromoCarousel';
import { useStore } from '@/data/store';
import { useDbQuery, type StoreSettings } from '@/hooks/db-hooks';
import { cldThumb } from '@/lib/cld';
import MenuRow, { ROW_TITLE } from '../components/MenuRow';
import { placeText } from '../../../shared/place';
import { usualMenu } from '../../../shared/reorder';

interface Props {
  setView: (view: string) => void;
  customerName: string;
  isDarkMode: boolean;
  setIsDarkMode: (dark: boolean) => void;
  tableNumber: string;
  setSelectedItem: (item: any) => void;
  addToCart: (item: any, qty: number, notes: string, variants: any[]) => void;
  setSelectedCategory: (category: string) => void;
}

export default function LandingView({
  setView,
  customerName,
  isDarkMode,
  setIsDarkMode,
  tableNumber,
  setSelectedItem,
  addToCart,
  setSelectedCategory,
}: Props) {
  const settings = useDbQuery<StoreSettings & Record<string, any>>(
    'storeSettings',
  )[0];
  const products = useDbQuery<any>('products');
  const categories = [...useDbQuery<any>('categories')].sort(
    (a, b) => (a.order ?? 999) - (b.order ?? 999),
  );
  const banners = [...useDbQuery<any>('banners')].sort(
    (a, b) => (a.order ?? 999) - (b.order ?? 999),
  );
  const sales = useStore((s) => s.sales);
  const sold = Object.keys(sales).length > 0;
  const orders = useDbQuery<any>('transactions');
  const usual = useMemo(() => usualMenu(orders, products), [orders, products]);
  const popular = useMemo(
    () =>
      [...products]
        .sort(
          (a, b) =>
            Number(b.stock > 0) - Number(a.stock > 0) ||
            (sales[b.id] ?? 0) - (sales[a.id] ?? 0),
        )
        .slice(0, 10),
    [products, sales],
  );
  const add = (item: any) => {
    if (item.variants?.length) setSelectedItem(item);
    else {
      addToCart(item, 1, '', []);
      toast.success(`${item.name} ditambahkan.`);
    }
  };
  const openMenu = (category: string) => {
    setSelectedCategory(category);
    setView('menu');
  };
  const openTarget = (target: Target) => {
    const url = target.to === 'web' ? safeLink(target.url) : null;
    if (url) {
      window.open(url, '_blank', 'noopener');
      return;
    }
    if (target.to === 'kategori') {
      openMenu(target.id);
      return;
    }
    // Produk yang sudah tidak dijual di outlet ini membuka daftar menu.
    const product =
      target.to === 'produk'
        ? products.find((item: any) => String(item.id) === target.id)
        : null;
    if (product) setSelectedItem(product);
    else setView('menu');
  };
  const map =
    settings?.latitude != null && settings?.longitude != null
      ? `https://www.google.com/maps/dir/?api=1&destination=${settings.latitude},${settings.longitude}`
      : '';

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 pb-32 font-sans dark:bg-slate-950">
      <header className="rounded-b-[2rem] bg-gradient-to-br from-blue-600 to-indigo-700 text-white">
        <div className="mx-auto flex max-w-6xl items-start gap-4 p-6 pb-14">
          {settings?.logo && (
            <img
              src={cldThumb(settings.logo)}
              alt=""
              className="size-14 shrink-0 rounded-2xl bg-white object-contain p-1"
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm text-blue-100">
              Halo, {customerName || 'Tamu'}
            </p>
            <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl">
              {settings?.storeName || settings?.outletName}
            </h1>
            {settings?.address && (
              <p className="mt-1 text-sm text-blue-100">{settings.address}</p>
            )}
            {map && (
              <a
                href={map}
                target="_blank"
                rel="noopener noreferrer"
                className="-ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-sm font-semibold underline underline-offset-4"
              >
                <Navigation size={16} />
                Buka di peta
              </a>
            )}
          </div>
          <button
            type="button"
            aria-label="Ganti tema"
            onClick={() => setIsDarkMode(!isDarkMode)}
            className="grid size-12 shrink-0 place-items-center rounded-full bg-white/15 hover:bg-white/25"
          >
            {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
          </button>
        </div>
      </header>

      <div className="mx-auto -mt-8 max-w-6xl space-y-7 px-6">
        <button
          type="button"
          onClick={() => setView('menu')}
          className="flex w-full items-center gap-4 rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-lg dark:border-slate-800 dark:bg-slate-900 md:max-w-md"
        >
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
            <MapPin size={22} />
          </span>
          <span className="flex-1">
            <span className="block font-bold text-slate-900 dark:text-white">
              {placeText(tableNumber)}
            </span>
            <span className="text-sm text-slate-500 dark:text-slate-400">
              Mulai pesan
            </span>
          </span>
          <ArrowRight size={20} className="text-slate-500" />
        </button>
        {settings?.selfOrderOpen === false && (
          <p
            role="status"
            className="rounded-2xl bg-amber-100 p-4 text-sm font-medium text-amber-950"
          >
            Outlet sedang tidak menerima pesanan lewat web. Menunya tetap bisa
            dilihat.
          </p>
        )}
        <PromoCarousel banners={banners} onOpen={openTarget} />

        {categories.length > 0 && (
          <section>
            <h2 className={ROW_TITLE}>Kategori</h2>
            <div
              className="custom-scrollbar-hide -mx-6 flex gap-3 overflow-x-auto px-6 pb-2"
              style={{ scrollbarWidth: 'none' }}
            >
              {[...categories, { id: 'all', name: 'Semua' }].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => openMenu(String(c.id))}
                  className="w-20 shrink-0 text-center"
                >
                  <span className="mx-auto grid size-[4.5rem] place-items-center rounded-2xl border border-slate-100 bg-white text-3xl text-slate-500 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    {c.icon || <Store size={26} strokeWidth={1.5} />}
                  </span>
                  <span className="mt-2 block truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {c.name}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {usual.length > 0 && (
          <MenuRow
            title="Biasa Anda pesan"
            items={usual}
            onOpen={setSelectedItem}
            onAdd={add}
          />
        )}
        {popular.length > 0 && (
          <MenuRow
            title={sold ? 'Paling sering dipesan' : 'Menu'}
            items={popular}
            onOpen={setSelectedItem}
            onAdd={add}
            onMore={() => openMenu('all')}
          />
        )}
      </div>
    </div>
  );
}
