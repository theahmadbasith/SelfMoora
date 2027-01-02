import { Plus } from 'lucide-react';
import { FORMAT_IDR } from '@/lib/utils';
import MenuPhoto from '../components/MenuPhoto';
import { Panel } from '../components/Panel';
import QuantityButtons from '../components/QuantityButtons';

export interface CartLine {
  id: number | string;
  categoryId?: number | string;
  cartId?: string | number;
  name: string;
  qty: number;
  price: number;
  stock?: number;
  selectedVariants?: { optionName: string; price: number }[];
  notes?: string;
  photo?: string;
}

interface Props {
  cart: CartLine[];
  onQuantity: (id: string | number, delta: number) => void;
  onAddMore: () => void;
}

/** Isi keranjang di halaman checkout. */
export default function OrderLines({ cart, onQuantity, onAddMore }: Props) {
  return (
    <Panel
      title="Pesanan Anda"
      action={
        <button
          type="button"
          onClick={onAddMore}
          className="-my-2 -mr-2 flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm font-bold text-primary"
        >
          <Plus size={16} />
          Tambah menu
        </button>
      }
    >
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {cart.map((item) => {
          const variants = item.selectedVariants ?? [];
          const each =
            item.price +
            variants.reduce((sum, variant) => sum + variant.price, 0);
          return (
            <li
              key={item.cartId ?? item.id}
              className="flex gap-3.5 py-3.5 first:pt-1 last:pb-1"
            >
              <MenuPhoto
                item={item}
                className="size-[4.5rem] shrink-0 rounded-2xl"
              />
              <div className="flex min-w-0 flex-1 flex-col">
                <h3 className="font-semibold leading-snug text-slate-900 dark:text-white">
                  {item.name}
                </h3>
                {variants.length > 0 && (
                  <p className="mt-0.5 text-sm leading-snug text-slate-600 dark:text-slate-400">
                    {variants.map((variant) => variant.optionName).join(', ')}
                  </p>
                )}
                {item.notes && (
                  <p className="mt-0.5 text-sm italic leading-snug text-slate-600 dark:text-slate-400">
                    {item.notes}
                  </p>
                )}
                <div className="mt-auto flex items-center justify-between gap-2 pt-1.5">
                  <b className="tabular-nums text-slate-900 dark:text-white">
                    {FORMAT_IDR(each * item.qty)}
                  </b>
                  <span className="-mr-1.5">
                    <QuantityButtons
                      name={item.name}
                      value={item.qty}
                      max={item.stock}
                      onChange={(delta) =>
                        onQuantity(item.cartId ?? item.id, delta)
                      }
                    />
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
