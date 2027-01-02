import { cn, FORMAT_IDR } from '@/lib/utils';

/** Harga menu. Saat harga terjadwal berlaku, harga biasanya ikut tampil dicoret. */
export default function Price({
  item,
  stacked,
}: {
  item: { price: number; normalPrice?: number };
  /** Harga coret di atas harga jual, untuk kartu sempit yang berbagi baris dengan tombol. */
  stacked?: boolean;
}) {
  const before = (item.normalPrice ?? 0) > item.price && (
    <s
      className={cn(
        'whitespace-nowrap text-[0.82em] font-medium text-slate-600 dark:text-slate-400',
        stacked ? 'block leading-tight' : 'ml-1.5',
      )}
    >
      <span className="sr-only">Harga biasa </span>
      {FORMAT_IDR(item.normalPrice!)}
    </s>
  );
  return (
    <>
      {stacked && before}
      <span className="whitespace-nowrap">{FORMAT_IDR(item.price)}</span>
      {!stacked && before}
    </>
  );
}
