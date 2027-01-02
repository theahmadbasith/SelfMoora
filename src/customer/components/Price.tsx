import { FORMAT_IDR } from '@/lib/utils';

/** Harga menu. Saat harga terjadwal berlaku, harga biasanya ikut tampil dicoret. */
export default function Price({
  item,
}: {
  item: { price: number; normalPrice?: number };
}) {
  return (
    <>
      {FORMAT_IDR(item.price)}
      {(item.normalPrice ?? 0) > item.price && (
        <s className="ml-1.5 text-[0.82em] font-medium text-slate-500 dark:text-slate-400">
          <span className="sr-only">Harga biasa </span>
          {FORMAT_IDR(item.normalPrice!)}
        </s>
      )}
    </>
  );
}
