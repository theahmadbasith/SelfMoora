import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Kartu berjudul. Dipakai di semua halaman supaya jarak dan sudutnya sama. */
export function Panel({
  title,
  action,
  children,
  className,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'rounded-3xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgb(15_23_42/0.04)] dark:border-slate-800 dark:bg-slate-900 sm:p-5',
        className,
      )}
    >
      {title && (
        <div className="mb-3 flex min-h-8 items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {title}
          </h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

interface RowProps {
  icon: ReactNode;
  title: string;
  note?: string;
  end?: ReactNode;
  disabled?: boolean;
  onClick: () => void;
}

/** Baris yang bisa diketuk di dalam daftar. */
export function ListRow({
  icon,
  title,
  note,
  end,
  disabled,
  onClick,
}: RowProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-[4.25rem] w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 disabled:opacity-60 dark:hover:bg-slate-800/60 dark:active:bg-slate-800"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary [&_svg]:size-5">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-slate-900 dark:text-white">
          {title}
        </span>
        {note && (
          <span className="mt-0.5 block text-sm leading-snug text-slate-500 dark:text-slate-400">
            {note}
          </span>
        )}
      </span>
      {end ?? <ChevronRight size={18} className="shrink-0 text-slate-400" />}
    </button>
  );
}

export const LIST =
  'divide-y divide-slate-100 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900';

/** Kepala halaman dengan tombol kembali. */
export function PageHeader({
  title,
  note,
  onBack,
  backLabel = 'Kembali',
  disabled,
  children,
}: {
  title: string;
  note?: string;
  onBack: () => void;
  backLabel?: string;
  disabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-slate-200/80 bg-white/90 px-2 py-2 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
      <button
        type="button"
        aria-label={backLabel}
        disabled={disabled}
        onClick={onBack}
        className="grid size-11 shrink-0 place-items-center rounded-full text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <ChevronLeft size={24} />
      </button>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-lg font-bold leading-tight text-slate-900 dark:text-white">
          {title}
        </h1>
        {note && (
          <p className="truncate text-sm text-slate-500 dark:text-slate-400">
            {note}
          </p>
        )}
      </div>
      {children}
    </header>
  );
}
