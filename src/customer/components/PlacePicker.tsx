import { Armchair, ShoppingBag } from 'lucide-react';
import { TAKEAWAY, placeOf } from '../../../shared/place';
import { cn } from '@/lib/utils';

/** Pilihan makan di tempat atau bawa pulang. Meja hanya muncul bila QR-nya sudah dipindai. */
export default function PlacePicker({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (place: string) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Tipe pesanan"
      className={cn('grid gap-2', options.length > 1 && 'grid-cols-2')}
    >
      {options.map((o) => {
        const { label, area } = placeOf(o);
        const Icon = o === TAKEAWAY ? ShoppingBag : Armchair;
        return (
          <button
            key={o}
            type="button"
            aria-pressed={value === o}
            onClick={() => onChange(o)}
            className={cn(
              'flex min-h-14 items-center gap-3 rounded-2xl border px-4 py-2.5 text-left text-sm font-semibold text-slate-700 dark:text-slate-200',
              value === o
                ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600 dark:bg-blue-500/15'
                : 'border-slate-200 dark:border-slate-700',
            )}
          >
            <Icon
              size={20}
              className="shrink-0 text-blue-600 dark:text-blue-400"
            />
            <span>
              {label}
              {area && (
                <span className="block text-xs font-normal text-slate-500 dark:text-slate-400">
                  {area}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
