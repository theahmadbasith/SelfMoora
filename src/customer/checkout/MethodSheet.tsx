import { Check } from 'lucide-react';
import { Sheet } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { howItWorks, PaymentLogo, type PaymentMethod } from '../payment-logo';

interface Props {
  open: boolean;
  onClose: () => void;
  methods: PaymentMethod[];
  value: string;
  onChange: (id: string) => void;
}

/** Pilihan cara bayar. */
export default function MethodSheet({
  open,
  onClose,
  methods,
  value,
  onChange,
}: Props) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Cara bayar"
      note="Pilih yang paling mudah untuk Anda."
    >
      <ul role="radiogroup" aria-label="Cara bayar" className="space-y-2.5">
        {methods.map((method) => {
          const id = String(method.id);
          const chosen = id === value;
          return (
            <li key={id}>
              <button
                type="button"
                role="radio"
                aria-checked={chosen}
                onClick={() => {
                  onChange(id);
                  onClose();
                }}
                className={cn(
                  'flex min-h-[4.5rem] w-full items-center gap-3.5 rounded-2xl border p-3 text-left transition-colors',
                  chosen
                    ? 'border-primary bg-primary/5 ring-1 ring-primary'
                    : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/60',
                )}
              >
                <PaymentLogo method={method} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{method.name}</span>
                  <span className="mt-0.5 block text-sm leading-snug text-slate-500 dark:text-slate-400">
                    {howItWorks(method)}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'grid size-6 shrink-0 place-items-center rounded-full border-2',
                    chosen
                      ? 'border-primary bg-primary text-white'
                      : 'border-slate-300 dark:border-slate-600',
                  )}
                >
                  {chosen && <Check size={14} strokeWidth={3} />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
