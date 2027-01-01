import { Minus, Plus } from 'lucide-react';

interface Props {
  name: string;
  value: number;
  /** Tombol tambah mati setelah jumlah ini. */
  max?: number;
  onChange: (delta: 1 | -1) => void;
}

/** Tombol kurang dan tambah. Lingkarannya kecil, tetapi daerah sentuhnya tetap 44 piksel. */
export default function QuantityButtons({ name, value, max, onChange }: Props) {
  return (
    <div
      role="group"
      aria-label={`Jumlah ${name}`}
      className="-my-1 flex shrink-0 items-center"
    >
      <button
        type="button"
        aria-label={`Kurangi ${name}`}
        onClick={() => onChange(-1)}
        className="grid size-11 place-items-center active:scale-95"
      >
        <span className="grid size-8 place-items-center rounded-full border border-slate-300 text-slate-700 dark:border-slate-600 dark:text-slate-200">
          <Minus size={16} strokeWidth={2.5} />
        </span>
      </button>
      <span
        aria-live="polite"
        className="w-6 text-center text-[15px] font-bold tabular-nums text-slate-900 dark:text-white"
      >
        {value}
      </span>
      <button
        type="button"
        aria-label={`Tambah ${name}`}
        disabled={max !== undefined && value >= max}
        onClick={() => onChange(1)}
        className="grid size-11 place-items-center active:scale-95 disabled:opacity-35"
      >
        <span className="grid size-8 place-items-center rounded-full bg-primary text-white">
          <Plus size={16} strokeWidth={2.5} />
        </span>
      </button>
    </div>
  );
}
