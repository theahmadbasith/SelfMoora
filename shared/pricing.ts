/** Perhitungan harga pesanan. Dipakai layar untuk menampilkan dan server untuk menentukan angka yang sah. */
export interface PriceLine {
  productId: string;
  quantity: number;
  price: number;
  variants: number;
}
export interface VoucherRule {
  type?: string;
  value?: number;
  applicableProductIds?: (string | number)[] | null;
  minSpend?: number | null;
  maxDiscount?: number | null;
}
export interface Method {
  provider?: string;
  category?: string;
}
export interface StoreRule {
  enableTax?: boolean;
  taxPercentage?: number;
}
export interface Totals {
  subtotal: number;
  discount: number;
  tax: number;
  adminFee: number;
  total: number;
}

export const lineSubtotal = (l: PriceLine) =>
  (l.price + l.variants) * l.quantity;

/** Metode selain manual diproses Midtrans. */
export const isOnline = (m?: Method | null) =>
  !!m && !!m.provider && m.provider !== 'manual' && m.category !== 'tunai';

/** Kekurangan belanja sampai voucher bisa dipakai. */
export const spendLeft = (lines: PriceLine[], voucher: VoucherRule): number =>
  Math.max(
    0,
    (Number(voucher.minSpend) || 0) -
      lines.reduce((sum, l) => sum + lineSubtotal(l), 0),
  );

export function voucherDiscount(
  lines: PriceLine[],
  voucher?: VoucherRule | null,
): number {
  if (!voucher) return 0;
  const only = (voucher.applicableProductIds ?? []).map(String);
  const eligible = lines
    .filter((l) => !only.length || only.includes(l.productId))
    .reduce((sum, l) => sum + lineSubtotal(l), 0);
  const value = Math.max(0, Number(voucher.value) || 0);
  if (spendLeft(lines, voucher) > 0) return 0;
  const percent = voucher.type === 'percentage';
  const limit =
    percent && Number(voucher.maxDiscount) > 0
      ? Number(voucher.maxDiscount)
      : Infinity;
  return Math.min(
    eligible,
    limit,
    percent ? Math.round((eligible * value) / 100) : value,
  );
}

const FEES: Record<string, (base: number) => number> = {
  qris: (base) => Math.round(base * 0.007),
  'e-wallet': (base) => Math.round(base * 0.02),
  transfer: () => 4000,
  lainnya: (base) => Math.round(base * 0.03),
};

export function orderTotals(
  lines: PriceLine[],
  voucher?: VoucherRule | null,
  store?: StoreRule | null,
  method?: Method | null,
): Totals {
  const subtotal = lines.reduce((sum, l) => sum + lineSubtotal(l), 0);
  const discount = voucherDiscount(lines, voucher);
  const base = Math.max(0, subtotal - discount);
  const tax = store?.enableTax
    ? Math.round((base * (Number(store.taxPercentage) || 0)) / 100)
    : 0;
  // Midtrans memotong dari seluruh tagihan termasuk pajak, sama dengan hitungan di kasir.
  const adminFee =
    base > 0 && isOnline(method)
      ? (FEES[method!.category ?? '']?.(base + tax) ?? 0)
      : 0;
  return { subtotal, discount, tax, adminFee, total: base + tax + adminFee };
}

/** Bagian tagihan. Selisih pembulatan masuk ke bagian terakhir, jadi jumlahnya selalu sama dengan total. */
export function splitAmounts(total: number, wanted: number[]): number[] | null {
  const parts = wanted.map((n) => Math.round(Number(n)));
  if (
    parts.length < 2 ||
    parts.length > 10 ||
    parts.some((n) => !Number.isFinite(n) || n < 0)
  )
    return null;
  const last = total - parts.slice(0, -1).reduce((a, b) => a + b, 0);
  const result = [...parts.slice(0, -1), last];
  return result.every((n) => n > 0) ? result : null;
}
