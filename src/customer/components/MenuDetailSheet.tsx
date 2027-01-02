import { useState } from 'react';
import { Check } from 'lucide-react';
import { BUTTON, Sheet } from '@/components/ui/sheet';
import type { ProductVariantGroup } from '@/hooks/db-hooks';
import { cn, FORMAT_IDR } from '@/lib/utils';
import FavoriteButton from './FavoriteButton';
import MenuPhoto from './MenuPhoto';
import Price from './Price';
import QuantityButtons from './QuantityButtons';

interface Chosen {
  groupName: string;
  optionName: string;
  price: number;
}
type Submit = (
  item: any,
  quantity: number,
  notes: string,
  variants: any[],
) => void;
interface Props {
  item: any;
  onClose: () => void;
  onAdd: Submit;
  onDirectBuy: Submit;
}

/** Rincian satu menu beserta pilihan, catatan, dan jumlahnya. */
export default function MenuDetailSheet({
  item,
  onClose,
  onAdd,
  onDirectBuy,
}: Props) {
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [chosen, setChosen] = useState<Chosen[]>([]);
  const groups: ProductVariantGroup[] = item.variants ?? [];

  const has = (group: string, option: string) =>
    chosen.some(
      (pick) => pick.groupName === group && pick.optionName === option,
    );
  const toggle = (
    group: ProductVariantGroup,
    option: { name: string; price: number },
  ) => {
    const pick = {
      groupName: group.name,
      optionName: option.name,
      price: Number(option.price) || 0,
    };
    // Pilihan tunggal yang tidak wajib bisa dilepas lagi dengan mengetuknya dua kali.
    if (has(group.name, option.name)) {
      if (group.type === 'single' && group.required) return;
      setChosen(
        chosen.filter(
          (old) =>
            !(old.groupName === group.name && old.optionName === option.name),
        ),
      );
    } else
      setChosen([
        ...chosen.filter(
          (old) => group.type !== 'single' || old.groupName !== group.name,
        ),
        pick,
      ]);
  };
  const missing = groups.find(
    (group) =>
      group.required && !chosen.some((pick) => pick.groupName === group.name),
  );
  const total =
    (item.price + chosen.reduce((sum, pick) => sum + pick.price, 0)) * quantity;
  // Urutannya mengikuti daftar pilihan, supaya pesanan yang sama digabung di keranjang.
  const variants = groups.flatMap((group) =>
    group.options.flatMap((option) =>
      chosen.filter(
        (pick) =>
          pick.groupName === group.name && pick.optionName === option.name,
      ),
    ),
  );
  const submit = (send: Submit) => {
    send(item, quantity, notes.trim(), variants);
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={item.name}
      note={<Price item={item} />}
      footer={
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {missing ? `Pilih ${missing.name.toLowerCase()} dulu` : 'Total'}
              <b className="block text-xl leading-tight tabular-nums text-slate-900 dark:text-white">
                {FORMAT_IDR(total)}
              </b>
            </p>
            <QuantityButtons
              name={item.name}
              value={quantity}
              max={item.stock}
              onChange={(delta) => setQuantity(Math.max(1, quantity + delta))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={!!missing}
              className={`${BUTTON.quiet} !bg-primary/10 !text-primary`}
              onClick={() => submit(onDirectBuy)}
            >
              Pesan langsung
            </button>
            <button
              type="button"
              disabled={!!missing}
              className={BUTTON.main}
              onClick={() => submit(onAdd)}
            >
              + Keranjang
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-6 pt-1">
        {item.photo && (
          <div className="relative">
            <MenuPhoto
              item={item}
              className="aspect-[4/3] w-full rounded-2xl"
            />
            <FavoriteButton item={item} className="absolute right-2 top-2" />
          </div>
        )}
        {item.description && (
          <p className="leading-relaxed text-slate-600 dark:text-slate-300">
            {item.description}
          </p>
        )}
        {groups.map((group) => (
          <fieldset key={group.name}>
            <legend className="mb-2.5 flex w-full items-baseline justify-between gap-3">
              <span className="font-bold">{group.name}</span>
              <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                {group.required
                  ? 'Wajib, pilih satu'
                  : group.type === 'single'
                    ? 'Pilih satu'
                    : 'Boleh lebih dari satu'}
              </span>
            </legend>
            <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
              {group.options.map((option) => {
                const active = has(group.name, option.name);
                return (
                  <button
                    key={option.name}
                    type="button"
                    role={group.type === 'single' ? 'radio' : 'checkbox'}
                    aria-checked={active}
                    onClick={() => toggle(group, option)}
                    className={cn(
                      'flex min-h-[3.25rem] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors',
                      active
                        ? 'bg-primary/5'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'grid size-6 shrink-0 place-items-center border-2',
                        group.type === 'single' ? 'rounded-full' : 'rounded-lg',
                        active
                          ? 'border-primary bg-primary text-white'
                          : 'border-slate-300 dark:border-slate-600',
                      )}
                    >
                      {active && <Check size={14} strokeWidth={3} />}
                    </span>
                    <span className="min-w-0 flex-1 font-medium">
                      {option.name}
                    </span>
                    {option.price > 0 && (
                      <span className="text-sm tabular-nums text-slate-500 dark:text-slate-400">
                        +{FORMAT_IDR(option.price)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
        <label className="block font-bold">
          Catatan
          <textarea
            rows={2}
            maxLength={200}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Misalnya: gulanya sedikit saja"
            className="mt-2.5 block w-full resize-none rounded-2xl border border-slate-200 bg-transparent p-4 text-base font-normal outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 dark:border-slate-700"
          />
        </label>
      </div>
    </Sheet>
  );
}
