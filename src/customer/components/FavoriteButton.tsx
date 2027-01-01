import { Heart } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toggleFavorite, useFavorites } from '../favorites';

/** Tombol hati untuk menandai menu kesukaan. */
export default function FavoriteButton({
  item,
  className,
}: {
  item: { id: string | number; name: string };
  className?: string;
}) {
  const active = useFavorites().includes(String(item.id));
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={`${active ? 'Hapus' : 'Jadikan'} ${item.name} ${active ? 'dari favorit' : 'favorit'}`}
      onClick={() => toggleFavorite(item.id)}
      className={cn(
        'grid size-11 place-items-center transition-transform active:scale-90',
        className,
      )}
    >
      <span className="grid size-9 place-items-center rounded-full bg-white/90 shadow-sm dark:bg-slate-900/90">
        <Heart
          size={18}
          className={
            active
              ? 'fill-rose-600 text-rose-600'
              : 'text-slate-600 dark:text-slate-300'
          }
        />
      </span>
    </button>
  );
}
