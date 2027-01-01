import { Plus } from 'lucide-react';
import { cn, FORMAT_IDR } from '@/lib/utils';
import MenuPhoto from './MenuPhoto';

export const ROW_TITLE =
  'mb-3 text-lg font-bold text-slate-900 dark:text-white';

interface Props {
  title: string;
  items: any[];
  onOpen: (item: any) => void;
  onAdd: (item: any) => void;
  /** Tombol "Lihat semua" hanya ada bila diisi. */
  onMore?: () => void;
}

/** Sebaris menu di beranda. Digeser di ponsel, menjadi lima kolom di layar lebar. */
export default function MenuRow({
  title,
  items,
  onOpen,
  onAdd,
  onMore,
}: Props) {
  return (
    <section aria-label={title}>
      <div className="flex items-center justify-between">
        <h2 className={ROW_TITLE}>{title}</h2>
        {onMore && (
          <button
            type="button"
            onClick={onMore}
            className="mb-3 min-h-11 text-sm font-bold text-blue-600 dark:text-blue-400"
          >
            Lihat semua
          </button>
        )}
      </div>
      <ul
        className="custom-scrollbar-hide -mx-6 flex snap-x gap-3 overflow-x-auto px-6 pb-4 lg:mx-0 lg:grid lg:grid-cols-5 lg:px-0"
        style={{ scrollbarWidth: 'none', scrollPaddingInline: '1.5rem' }}
      >
        {items.map((item) => {
          const empty = item.stock <= 0;
          return (
            <li
              key={item.id}
              className={cn(
                'relative w-40 shrink-0 snap-start rounded-2xl border border-slate-100 bg-white p-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:w-48 lg:w-auto',
                empty && 'opacity-60',
              )}
            >
              <button
                type="button"
                disabled={empty}
                onClick={() => onOpen(item)}
                className="block w-full text-left"
              >
                <MenuPhoto
                  item={item}
                  className="aspect-[4/3] w-full rounded-xl"
                />
                <span className="mt-2.5 block truncate px-0.5 text-sm font-bold text-slate-900 dark:text-white">
                  {item.name}
                </span>
                <span className="block px-0.5 pb-2 pt-1.5 text-sm font-bold text-blue-600 dark:text-blue-400">
                  {empty ? 'Habis' : FORMAT_IDR(item.price)}
                </span>
              </button>
              {!empty && (
                <button
                  type="button"
                  aria-label={`Tambah ${item.name}`}
                  onClick={() => onAdd(item)}
                  className="absolute bottom-1.5 right-1.5 grid size-11 place-items-center"
                >
                  <span className="grid size-9 place-items-center rounded-full bg-blue-600 text-white">
                    <Plus size={18} />
                  </span>
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
