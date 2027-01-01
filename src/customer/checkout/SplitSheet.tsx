import { useEffect, useState } from 'react';
import { Minus, Plus, QrCode } from 'lucide-react';
import { RpIcon } from '@/components/ui/RpIcon';
import { BUTTON, Sheet } from '@/components/ui/sheet';
import { cn, FORMAT_IDR } from '@/lib/utils';
import { changePortion, evenSplit, MAX_PEOPLE } from '../../../shared/split';
import SplitSlider from './SplitSlider';

export type SplitMethod = 'qris' | 'tunai';
export interface SplitConfig {
  active: true;
  numPeople: number;
  splits: { amount: number; paymentMethod: SplitMethod }[];
}

interface Props {
  open: boolean;
  onClose: () => void;
  total: number;
  current: SplitConfig | null;
  /** QRIS hanya ditawarkan bila outlet menerima pembayaran online. */
  qris: boolean;
  onSave: (config: SplitConfig) => void;
}

/** Mengatur berapa orang yang patungan, bagian masing-masing, dan cara bayarnya. */
export default function SplitSheet({
  open,
  onClose,
  total,
  current,
  qris,
  onSave,
}: Props) {
  const first: SplitMethod = qris ? 'qris' : 'tunai';
  const [even, setEven] = useState(true);
  const [portions, setPortions] = useState<number[]>([]);
  const [methods, setMethods] = useState<SplitMethod[]>([]);

  useEffect(() => {
    if (!open) return;
    const amounts =
      current?.splits.map((split) => split.amount) ?? evenSplit(total, 2);
    setPortions(amounts);
    setMethods(
      current?.splits.map((split) => split.paymentMethod) ??
        amounts.map(() => first),
    );
    setEven(
      amounts.every(
        (amount, index) => amount === evenSplit(total, amounts.length)[index],
      ),
    );
    // Hanya dimuat saat dibuka, supaya perubahan yang sedang diketik tidak tertimpa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const people = portions.length;
  const setPeople = (count: number) => {
    setPortions(evenSplit(total, count));
    setMethods((now) =>
      Array.from({ length: count }, (_, index) => now[index] ?? first),
    );
  };
  const empty = portions.findIndex((portion) => portion <= 0);
  const save = () => {
    onSave({
      active: true,
      numPeople: people,
      splits: portions.map((amount, index) => ({
        amount,
        paymentMethod: methods[index],
      })),
    });
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Patungan"
      note={`Total ${FORMAT_IDR(total)}`}
      footer={
        <>
          {empty >= 0 && (
            <p
              role="alert"
              className="mb-3 text-center text-sm font-medium text-red-600 dark:text-red-400"
            >
              Bagian orang ke-{empty + 1} masih kosong.
            </p>
          )}
          <button
            type="button"
            disabled={empty >= 0}
            className={BUTTON.main}
            onClick={save}
          >
            Simpan pembagian
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <p className="font-semibold">Jumlah orang</p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Kurangi orang"
              disabled={people <= 2}
              onClick={() => setPeople(people - 1)}
              className="grid size-11 place-items-center rounded-full border border-slate-300 disabled:opacity-35 dark:border-slate-600"
            >
              <Minus size={18} />
            </button>
            <b
              aria-live="polite"
              className="w-11 text-center text-xl tabular-nums"
            >
              {people}
            </b>
            <button
              type="button"
              aria-label="Tambah orang"
              disabled={people >= MAX_PEOPLE}
              onClick={() => setPeople(people + 1)}
              className="grid size-11 place-items-center rounded-full bg-primary text-white disabled:opacity-35"
            >
              <Plus size={18} />
            </button>
          </div>
        </div>

        <div
          role="group"
          aria-label="Cara membagi"
          className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800"
        >
          {(
            [
              [true, 'Sama rata'],
              [false, 'Atur sendiri'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={even === value}
              onClick={() => {
                setEven(value);
                if (value) setPortions(evenSplit(total, people));
              }}
              className={cn(
                'h-11 rounded-xl text-sm font-bold',
                even === value
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300',
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {!even && (
          <SplitSlider
            total={total}
            portions={portions}
            onChange={setPortions}
          />
        )}

        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
          {portions.map((amount, index) => (
            <li
              key={index}
              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 p-3 pl-4"
            >
              <span className="font-semibold">Orang ke-{index + 1}</span>
              {even ? (
                <b className="tabular-nums">{FORMAT_IDR(amount)}</b>
              ) : (
                <label className="flex h-11 w-36 items-center gap-1.5 rounded-xl border border-slate-300 px-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 dark:border-slate-600">
                  <span className="text-sm text-slate-500 dark:text-slate-400">
                    Rp
                  </span>
                  <input
                    inputMode="numeric"
                    aria-label={`Bagian orang ke-${index + 1}`}
                    value={amount ? amount.toLocaleString('id-ID') : ''}
                    onChange={(event) =>
                      setPortions(
                        changePortion(
                          portions,
                          index,
                          Number(event.target.value.replace(/\D/g, '')),
                        ),
                      )
                    }
                    className="w-full min-w-0 bg-transparent text-right text-base font-bold tabular-nums outline-none"
                  />
                </label>
              )}
              {qris && (
                <div
                  role="group"
                  aria-label={`Cara bayar orang ke-${index + 1}`}
                  className="grid w-full grid-cols-2 gap-2"
                >
                  {(
                    [
                      ['qris', 'QRIS', QrCode],
                      ['tunai', 'Tunai', RpIcon],
                    ] as const
                  ).map(([method, label, Icon]) => (
                    <button
                      key={method}
                      type="button"
                      aria-pressed={methods[index] === method}
                      onClick={() =>
                        setMethods(
                          methods.map((old, at) =>
                            at === index ? method : old,
                          ),
                        )
                      }
                      className={cn(
                        'flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-semibold',
                        methods[index] === method
                          ? 'border-primary bg-primary/5 text-primary ring-1 ring-primary'
                          : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300',
                      )}
                    >
                      <Icon size={16} />
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
        {!qris && (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Tiap orang membayar bagiannya di kasir.
          </p>
        )}
      </div>
    </Sheet>
  );
}
