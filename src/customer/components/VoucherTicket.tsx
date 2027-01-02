import type { ReactNode } from 'react';
import { readableOn } from '@/domain/color';
import type { Voucher } from '@/hooks/db-hooks';
import { primaryHex } from '@/domain/theme';
import { currentHue } from '@/lib/theme';
import { cldUrl } from '@/lib/cld';
import { terms, worth } from '../../../shared/voucher-text';

/** Warna bawaan versi lama. Voucher dengan warna ini mengikuti tema toko, sama seperti di Moora POS. */
const OLD_DEFAULT = '#0b6fd8';
const solid = (color?: string | null): string =>
  /^#[0-9a-f]{6}$/i.test(color ?? '') && color!.toLowerCase() !== OLD_DEFAULT
    ? color!
    : primaryHex(currentHue());

interface Props {
  voucher: Voucher;
  /** Tombol di sisi kanan tiket. */
  action: ReactNode;
  /** Alasan voucher belum bisa dipakai, misalnya belanjanya kurang. */
  hint?: string;
}

/** Voucher berbentuk tiket. Foto dan warnanya diatur outlet di Moora POS. */
export default function VoucherTicket({ voucher: v, action, hint }: Props) {
  const color = solid(v.color);
  const ink = readableOn(color);
  const photo = v.photo ? cldUrl(v.photo, { w: 900, h: 400 }) : '';
  return (
    <article
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
      aria-label={`Voucher ${v.code}`}
    >
      <div
        className="relative flex min-h-[7.5rem] flex-col justify-center overflow-hidden p-4"
        style={{ background: color, color: ink }}
      >
        {photo && (
          <img
            src={photo}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 size-full object-cover"
          />
        )}
        {/* Lapisan warna menjaga tulisan tetap terbaca di atas foto apa pun. */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background: photo
              ? `linear-gradient(95deg, ${color} 32%, ${color}d9 55%, ${color}1f 100%)`
              : `radial-gradient(120% 130% at 100% 0%, ${ink}2e, transparent 60%)`,
          }}
        />
        <div className="relative max-w-[78%]">
          <p className="text-[1.75rem] font-extrabold leading-none tracking-tight">
            {worth(v)}
          </p>
          <h3 className="mt-2 line-clamp-2 text-[15px] font-bold leading-snug">
            {v.title || 'Potongan belanja'}
          </h3>
          {v.description && (
            <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug opacity-90">
              {v.description}
            </p>
          )}
        </div>
      </div>
      <div className="relative border-t-2 border-dashed border-slate-200 dark:border-slate-700">
        {/* Lubang sobekan di kedua tepi tiket. */}
        <span
          aria-hidden="true"
          className="absolute -left-2.5 -top-[11px] size-5 rounded-full bg-slate-50 dark:bg-slate-950"
        />
        <span
          aria-hidden="true"
          className="absolute -right-2.5 -top-[11px] size-5 rounded-full bg-slate-50 dark:bg-slate-950"
        />
        <div className="flex items-center gap-3 p-4 pt-3.5">
          <div className="min-w-0 flex-1">
            <p className="truncate font-mono text-[15px] font-bold tracking-wide text-slate-900 dark:text-white">
              {v.code}
            </p>
            <p className="mt-0.5 text-[13px] leading-snug text-slate-500 dark:text-slate-400">
              {terms(v).join('. ')}
            </p>
            {hint && (
              <p className="mt-1 text-[13px] font-semibold leading-snug text-amber-700 dark:text-amber-400">
                {hint}
              </p>
            )}
          </div>
          <div className="shrink-0">{action}</div>
        </div>
      </div>
    </article>
  );
}
