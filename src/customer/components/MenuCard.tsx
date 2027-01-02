import { memo } from 'react';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import FavoriteButton from './FavoriteButton';
import MenuPhoto from './MenuPhoto';
import Price from './Price';
import QuantityButtons from './QuantityButtons';

/** Stok di bawah angka ini diberitahukan ke pelanggan. */
const FEW = 5;

interface Props {
  item: any;
  /** Jumlah di keranjang. Untuk menu dengan pilihan, jumlah semua variannya. */
  quantity: number;
  onOpen: (item: any) => void;
  onAdd: (item: any) => void;
  onRemove?: (item: any) => void;
}

/** Kartu satu menu. Ketuk kartunya untuk rincian, tombolnya untuk langsung menambah. */
function MenuCard({ item, quantity, onOpen, onAdd, onRemove }: Props) {
  const empty = item.stock <= 0;
  const plain = !item.variants?.length;
  return (
    <li
      className={cn(
        'relative flex flex-col overflow-hidden rounded-3xl border bg-white shadow-[0_1px_2px_rgb(15_23_42/0.05)] transition-shadow dark:bg-slate-900',
        quantity > 0
          ? 'border-primary/50'
          : 'border-slate-200/80 dark:border-slate-800',
        !empty && 'hover:shadow-md',
      )}
    >
      <button
        type="button"
        disabled={empty}
        onClick={() => onOpen(item)}
        className="flex flex-1 flex-col text-left"
      >
        <span className="relative block w-full">
          <MenuPhoto
            item={item}
            className={cn(
              'aspect-[4/3] w-full',
              empty && 'opacity-50 grayscale',
            )}
          />
          {empty ? (
            <span className="absolute left-2.5 top-2.5 rounded-full bg-slate-900/85 px-3 py-1 text-[13px] font-semibold text-white">
              Habis
            </span>
          ) : (
            item.stock <= FEW && (
              <span className="absolute left-2.5 top-2.5 rounded-full bg-amber-100 px-2.5 py-1 text-[13px] font-semibold text-amber-900">
                Sisa {item.stock}
              </span>
            )
          )}
          {!plain && quantity > 0 && (
            <span className="absolute bottom-2.5 right-2.5 grid h-7 min-w-7 place-items-center rounded-full bg-primary px-2 text-[13px] font-bold text-white">
              {quantity}
            </span>
          )}
        </span>
        <span className="block px-3.5 pb-14 pt-3">
          <span
            className={cn(
              'line-clamp-2 text-[15px] font-semibold leading-snug',
              empty
                ? 'text-slate-600 dark:text-slate-400'
                : 'text-slate-900 dark:text-white',
            )}
          >
            {item.name}
          </span>
        </span>
      </button>
      <FavoriteButton item={item} className="absolute right-1 top-1" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-14 items-center justify-between pb-1 pl-3.5 pr-1">
        <span
          className={cn(
            'font-bold tabular-nums',
            empty
              ? 'text-slate-600 dark:text-slate-400'
              : 'text-slate-900 dark:text-white',
            plain && quantity > 0 && 'max-sm:hidden',
          )}
        >
          <Price item={item} stacked />
        </span>
        {!empty && (
          <span className="pointer-events-auto ml-auto">
            {plain && quantity > 0 && onRemove ? (
              <QuantityButtons
                name={item.name}
                value={quantity}
                max={item.stock}
                onChange={(delta) => (delta > 0 ? onAdd(item) : onRemove(item))}
              />
            ) : (
              <button
                type="button"
                aria-label={`Tambah ${item.name}`}
                onClick={() => onAdd(item)}
                className="grid size-11 place-items-center active:scale-95"
              >
                <span className="grid size-9 place-items-center rounded-full bg-primary text-white">
                  <Plus size={19} strokeWidth={2.5} />
                </span>
              </button>
            )}
          </span>
        )}
      </div>
    </li>
  );
}
export default memo(MenuCard);
