/** Kalimat voucher untuk pelanggan. */
export interface VoucherInfo {
  type?: string;
  value?: number;
  minSpend?: number | null;
  maxDiscount?: number | null;
  validFrom?: string | null;
  validUntil?: string | null;
  applicableProductIds?: unknown[] | null;
}
export const rupiah = (value: number): string =>
  `Rp${Math.round(Number(value) || 0).toLocaleString('id-ID')}`;
export const worth = (voucher: VoucherInfo): string =>
  voucher.type === 'percentage'
    ? `${voucher.value}%`
    : rupiah(voucher.value ?? 0);

const day = (iso: string): string =>
  new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
export function terms(voucher: VoucherInfo): string[] {
  return [
    voucher.minSpend ? `Belanja minimal ${rupiah(voucher.minSpend)}` : '',
    voucher.type === 'percentage' && voucher.maxDiscount
      ? `Potongan paling banyak ${rupiah(voucher.maxDiscount)}`
      : '',
    voucher.applicableProductIds?.length
      ? 'Untuk menu tertentu'
      : 'Untuk semua menu',
    voucher.validUntil ? `Berlaku sampai ${day(voucher.validUntil)}` : '',
  ].filter(Boolean);
}
