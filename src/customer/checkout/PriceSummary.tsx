import { FORMAT_IDR } from '@/lib/utils';
import type { Totals } from '../../../shared/pricing';
import { Panel } from '../components/Panel';

interface Props {
  sums: Totals;
  taxPercentage?: number;
  items: number;
}

/** Rincian tagihan. Baris yang nilainya nol tidak ditampilkan. */
export default function PriceSummary({ sums, taxPercentage, items }: Props) {
  const rows: [string, number][] = [
    [`Harga ${items} item`, sums.subtotal],
    ['Potongan voucher', -sums.discount],
    [`Pajak ${taxPercentage ?? 0}%`, sums.tax],
    ['Biaya pembayaran online', sums.adminFee],
  ];
  return (
    <Panel title="Rincian tagihan">
      <dl className="space-y-2.5 text-[15px]">
        {rows
          .filter(([, value]) => value !== 0)
          .map(([label, value]) => (
            <div
              key={label}
              className="flex items-baseline justify-between gap-4"
            >
              <dt className="text-slate-600 dark:text-slate-400">{label}</dt>
              <dd
                className={
                  value < 0
                    ? 'font-semibold tabular-nums text-emerald-700 dark:text-emerald-400'
                    : 'font-semibold tabular-nums text-slate-900 dark:text-white'
                }
              >
                {value < 0 ? `-${FORMAT_IDR(-value)}` : FORMAT_IDR(value)}
              </dd>
            </div>
          ))}
        <div className="flex items-baseline justify-between gap-4 border-t border-dashed border-slate-300 pt-3 dark:border-slate-700">
          <dt className="font-bold text-slate-900 dark:text-white">Total</dt>
          <dd className="text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {FORMAT_IDR(sums.total)}
          </dd>
        </div>
      </dl>
    </Panel>
  );
}
