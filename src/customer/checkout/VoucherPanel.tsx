import { useState, type FormEvent } from 'react';
import { ChevronRight, Loader2, TicketCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Sheet } from '@/components/ui/sheet';
import { findVoucher } from '@/data/api';
import { camel } from '@/data/store';
import type { Voucher } from '@/hooks/db-hooks';
import {
  spendLeft,
  voucherDiscount,
  type PriceLine,
} from '../../../shared/pricing';
import { rupiah } from '../../../shared/voucher-text';
import { Panel } from '../components/Panel';
import VoucherTicket from '../components/VoucherTicket';

interface Props {
  lines: PriceLine[];
  /** Voucher yang ditampilkan outlet. Voucher rahasia tetap bisa diketik kodenya. */
  vouchers: Voucher[];
  applied: Voucher | null;
  onApply: (voucher: Voucher | null) => void;
}

/** Tiket yang langsung tampil. Sisanya dibuka lewat "Lihat semua". */
const SHOWN = 2;

export default function VoucherPanel({
  lines,
  vouchers,
  applied,
  onApply,
}: Props) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [all, setAll] = useState(false);

  const reason = (voucher: Voucher): string => {
    const left = spendLeft(lines, voucher);
    if (left > 0) return `Belanja ${rupiah(left)} lagi untuk memakainya`;
    return voucherDiscount(lines, voucher) > 0
      ? ''
      : 'Belum ada menu yang cocok di keranjang';
  };
  const apply = (voucher: Voucher) => {
    const problem = reason(voucher);
    if (problem) {
      setError(`${problem}.`);
      return;
    }
    onApply(voucher);
    setError('');
    setCode('');
    setAll(false);
    toast.success(
      `Hemat ${rupiah(voucherDiscount(lines, voucher))} dengan ${voucher.code}.`,
    );
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!code.trim()) {
      setError('Masukkan kode voucher dulu.');
      return;
    }
    setChecking(true);
    try {
      apply(camel((await findVoucher(code.trim())).voucher));
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setChecking(false);
    }
  };

  const offers = vouchers
    .filter((voucher) => voucher.code !== applied?.code)
    .map((voucher) => ({ voucher, saving: voucherDiscount(lines, voucher) }))
    .sort((a, b) => b.saving - a.saving);
  const ticket = ({ voucher, saving }: (typeof offers)[number]) => (
    <li key={String(voucher.id)}>
      <VoucherTicket
        voucher={voucher}
        hint={reason(voucher)}
        action={
          <button
            type="button"
            disabled={!saving}
            onClick={() => apply(voucher)}
            className="h-11 rounded-xl bg-primary px-5 text-sm font-bold text-white active:scale-95 disabled:bg-slate-100 disabled:text-slate-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-400"
          >
            {saving ? 'Pakai' : 'Belum bisa'}
          </button>
        }
      />
    </li>
  );

  return (
    <Panel
      title="Voucher"
      action={
        offers.length > SHOWN && (
          <button
            type="button"
            onClick={() => setAll(true)}
            className="-my-2 -mr-2 flex min-h-11 items-center gap-0.5 rounded-xl px-2 text-sm font-bold text-primary"
          >
            Lihat semua
            <ChevronRight size={16} />
          </button>
        )
      }
    >
      {applied && (
        <div className="mb-3 flex items-center gap-3 rounded-2xl bg-emerald-50 p-3 pl-4 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200">
          <TicketCheck size={22} className="shrink-0" />
          <p className="min-w-0 flex-1 text-sm">
            <b className="block truncate">Voucher {applied.code} Aktif</b>Hemat{' '}
            {rupiah(voucherDiscount(lines, applied))}
          </p>
          <button
            type="button"
            onClick={() => onApply(null)}
            className="h-11 shrink-0 rounded-xl px-3 text-sm font-bold hover:bg-emerald-100 dark:hover:bg-emerald-500/20"
          >
            Lepas
          </button>
        </div>
      )}
      <form onSubmit={submit} className="flex gap-2">
        <input
          aria-label="Kode voucher"
          aria-invalid={!!error}
          placeholder="Masukkan kode voucher"
          autoComplete="off"
          autoCapitalize="characters"
          maxLength={40}
          value={code}
          onChange={(event) => {
            setCode(event.target.value.toUpperCase());
            setError('');
          }}
          className="h-12 min-w-0 flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 text-base font-semibold text-slate-900 outline-none placeholder:font-normal placeholder:text-slate-500 focus:border-primary focus:ring-2 focus:ring-primary/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
        />
        <button
          type="submit"
          disabled={checking}
          className="flex h-12 shrink-0 items-center gap-2 rounded-2xl bg-primary/10 px-5 font-bold text-primary active:scale-95 disabled:opacity-60"
        >
          {checking && <Loader2 size={16} className="animate-spin" />}Terapkan
        </button>
      </form>
      {error && (
        <p
          role="alert"
          className="mt-2 px-1 text-sm font-medium text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      )}
      {offers.length > 0 && (
        <ul aria-label="Voucher tersedia" className="mt-4 space-y-3">
          {offers.slice(0, SHOWN).map(ticket)}
        </ul>
      )}
      <Sheet
        open={all}
        onClose={() => setAll(false)}
        title="Semua voucher"
        note="Satu voucher untuk tiap pesanan."
      >
        <ul className="space-y-3">{offers.map(ticket)}</ul>
      </Sheet>
    </Panel>
  );
}
