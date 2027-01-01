import { Coffee } from 'lucide-react';
import { useDbQuery, type Category } from '@/hooks/db-hooks';
import { cldThumb } from '@/lib/cld';
import { cn } from '@/lib/utils';

/** Foto menu. Menu tanpa foto memakai lambang dan warna kategorinya. */
export default function MenuPhoto({
  item,
  className,
}: {
  item: { photo?: string; categoryId?: string | number };
  className?: string;
}) {
  const category = useDbQuery<Category>('categories').find(
    (row) => String(row.id) === String(item.categoryId),
  );
  if (item.photo)
    return (
      <img
        src={cldThumb(item.photo)}
        alt=""
        loading="lazy"
        decoding="async"
        className={cn('bg-slate-100 object-cover dark:bg-slate-800', className)}
      />
    );
  const color = /^#[0-9a-f]{6}$/i.test(category?.color ?? '')
    ? category!.color
    : '#2563eb';
  return (
    <span
      aria-hidden="true"
      className={cn('grid place-items-center text-4xl', className)}
      style={{
        background: `linear-gradient(140deg, ${color}2e, ${color}12)`,
        color,
      }}
    >
      {category?.icon || <Coffee size={30} strokeWidth={1.5} />}
    </span>
  );
}
