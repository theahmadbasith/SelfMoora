import { useCallback, useEffect, useMemo, useRef } from 'react';
import { ChevronLeft, Search, SearchX, X } from 'lucide-react';
import { useDbQuery, type Category } from '@/hooks/db-hooks';
import { cn } from '@/lib/utils';
import MenuCard from '../components/MenuCard';
import { useFavorites } from '../favorites';

interface Props {
  setView: (view: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedCategory: string;
  setSelectedCategory: (category: string) => void;
  setSelectedItem: (item: any) => void;
  addToCart: (
    item: any,
    quantity: number,
    notes: string,
    variants: any[],
  ) => void;
  cart: any[];
  updateCartQty: (cartId: any, delta: number) => void;
}
const GRID =
  'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6';
const OTHER = { id: 'lain', name: 'Lainnya', icon: '' };
const FAVORITE = { id: 'favorit', name: 'Favorit', icon: '' };

/** Daftar menu outlet, dikelompokkan per kategori. */
export default function MenuView({
  setView,
  searchQuery,
  setSearchQuery,
  selectedCategory,
  setSelectedCategory,
  setSelectedItem,
  addToCart,
  cart,
  updateCartQty,
}: Props) {
  const saved = useDbQuery<Category & { order?: number }>('categories');
  const products = useDbQuery<any>('products');
  const favorites = useFavorites();
  const liked = products.some((item) => favorites.includes(String(item.id)));
  // Favorit terakhir baru saja dihapus, jadi kembali ke semua menu.
  const shownCategory =
    selectedCategory === FAVORITE.id && !liked ? 'all' : selectedCategory;
  const tabs = useRef<HTMLDivElement>(null);
  const categories = useMemo(
    () =>
      [...saved].sort(
        (a, b) =>
          (a.order ?? 999) - (b.order ?? 999) || a.name.localeCompare(b.name),
      ),
    [saved],
  );

  const groups = useMemo(() => {
    const word = searchQuery.trim().toLowerCase();
    const known = new Set(categories.map((category) => String(category.id)));
    const found = products.filter(
      (item) => !word || item.name.toLowerCase().includes(word),
    );
    // Menu yang habis tetap terlihat, tetapi di urutan belakang.
    const order = (items: any[]) =>
      [...items].sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0));
    if (shownCategory === FAVORITE.id) {
      const items = found.filter((item) => favorites.includes(String(item.id)));
      return items.length ? [{ category: FAVORITE, items: order(items) }] : [];
    }
    return [
      ...categories.map((category) => ({
        category,
        items: order(
          found.filter(
            (item) => String(item.categoryId) === String(category.id),
          ),
        ),
      })),
      {
        category: OTHER,
        items: order(
          found.filter((item) => !known.has(String(item.categoryId))),
        ),
      },
    ].filter(
      ({ category, items }) =>
        items.length &&
        (shownCategory === 'all' || String(category.id) === shownCategory),
    );
  }, [products, categories, favorites, searchQuery, shownCategory]);

  const quantity = useMemo(() => {
    const map = new Map<string, number>();
    for (const line of cart)
      map.set(String(line.id), (map.get(String(line.id)) ?? 0) + line.qty);
    return map;
  }, [cart]);

  // Dibaca lewat ref supaya kartu yang tidak berubah tidak digambar ulang.
  const latest = useRef({ cart, addToCart, updateCartQty });
  latest.current = { cart, addToCart, updateCartQty };
  const add = useCallback(
    (item: any) => {
      if (item.variants?.length) setSelectedItem(item);
      else latest.current.addToCart(item, 1, '', []);
    },
    [setSelectedItem],
  );
  const remove = useCallback((item: any) => {
    const line = [...latest.current.cart]
      .reverse()
      .find((row) => String(row.id) === String(item.id));
    if (line) latest.current.updateCartQty(line.cartId, -1);
  }, []);

  useEffect(() => {
    tabs.current
      ?.querySelector('[aria-pressed=true]')
      ?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [shownCategory]);

  const tab = (id: string, name: string, icon?: string) => (
    <button
      key={id}
      type="button"
      aria-pressed={shownCategory === id}
      onClick={() => setSelectedCategory(id)}
      className={cn(
        'flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold',
        shownCategory === id
          ? 'border-primary bg-primary text-white'
          : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
      )}
    >
      {icon && <span aria-hidden="true">{icon}</span>}
      {name}
    </button>
  );

  return (
    <div className="flex flex-1 flex-col bg-slate-50 dark:bg-slate-950">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 pt-2 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto max-w-7xl">
          <div className="flex items-center gap-1 px-2 pr-4">
            <button
              type="button"
              aria-label="Kembali ke beranda"
              onClick={() => setView('landing')}
              className="grid size-11 shrink-0 place-items-center rounded-full text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ChevronLeft size={24} />
            </button>
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Cari menu</span>
              <Search
                aria-hidden="true"
                size={18}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                type="search"
                enterKeyHint="search"
                placeholder="Cari menu"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="h-12 w-full rounded-2xl border border-transparent bg-slate-100 pl-11 pr-12 text-base text-slate-900 outline-none placeholder:text-slate-500 focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/20 dark:bg-slate-900 dark:text-white dark:focus:bg-slate-950 [&::-webkit-search-cancel-button]:hidden"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Hapus pencarian"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-0.5 top-0.5 grid size-11 place-items-center rounded-xl text-slate-500"
                >
                  <X size={18} />
                </button>
              )}
            </label>
          </div>
          <div
            ref={tabs}
            role="group"
            aria-label="Kategori"
            className="scrollbar-hide flex gap-2 overflow-x-auto px-4 py-3"
          >
            {tab('all', 'Semua')}
            {liked && tab(FAVORITE.id, FAVORITE.name, '❤️')}
            {categories.map((category) =>
              tab(String(category.id), category.name, category.icon),
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-7xl flex-1 space-y-7 p-4 pb-44">
        {groups.map(({ category, items }) => (
          <section key={String(category.id)} aria-label={category.name}>
            <h2 className="mb-3 flex items-baseline gap-2 px-0.5 text-lg font-bold text-slate-900 dark:text-white">
              {category.name}
              <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                {items.length} menu
              </span>
            </h2>
            <ul className={GRID}>
              {items.map((item) => (
                <MenuCard
                  key={item.id}
                  item={item}
                  quantity={quantity.get(String(item.id)) ?? 0}
                  onOpen={setSelectedItem}
                  onAdd={add}
                  onRemove={remove}
                />
              ))}
            </ul>
          </section>
        ))}
        {!groups.length && (
          <div className="px-6 py-20 text-center">
            <SearchX
              size={44}
              strokeWidth={1.25}
              className="mx-auto text-slate-400"
            />
            <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
              {products.length ? 'Menu tidak ditemukan' : 'Menu belum tersedia'}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {products.length
                ? 'Coba kata lain atau lihat semua kategori.'
                : 'Outlet ini belum memasang menunya.'}
            </p>
            {products.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                }}
                className="mt-5 h-12 rounded-2xl bg-primary px-6 font-bold text-white"
              >
                Lihat semua menu
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
