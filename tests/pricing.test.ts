import { describe, expect, it } from 'vitest';
import {
  isOnline,
  orderTotals,
  splitAmounts,
  voucherDiscount,
  type PriceLine,
} from '../shared/pricing';

const lines: PriceLine[] = [
  { productId: 'a', quantity: 2, price: 10_000, variants: 2_000 },
  { productId: 'b', quantity: 1, price: 6_000, variants: 0 },
];

describe('harga pesanan', () => {
  it('menjumlah harga beserta varian', () =>
    expect(orderTotals(lines).total).toBe(30_000));
  it('menghitung pajak dari harga setelah diskon', () => {
    expect(
      orderTotals(
        lines,
        { type: 'nominal', value: 10_000 },
        { enableTax: true, taxPercentage: 10 },
      ),
    ).toEqual({
      subtotal: 30_000,
      discount: 10_000,
      tax: 2_000,
      adminFee: 0,
      total: 22_000,
    });
  });
  it('voucher mengikuti belanja minimal dan batas potongan', () => {
    const total = lines.reduce(
      (n, l) => n + (l.price + l.variants) * l.quantity,
      0,
    );
    expect(
      voucherDiscount(lines, {
        type: 'percentage',
        value: 50,
        minSpend: total + 1,
      }),
    ).toBe(0);
    expect(
      voucherDiscount(lines, {
        type: 'percentage',
        value: 50,
        minSpend: total,
        maxDiscount: 500,
      }),
    ).toBe(500);
    expect(
      voucherDiscount(lines, { type: 'nominal', value: 700, maxDiscount: 500 }),
    ).toBe(700);
  });
  it('voucher hanya untuk produk yang ditentukan', () =>
    expect(
      voucherDiscount(lines, {
        type: 'percentage',
        value: 50,
        applicableProductIds: ['b'],
      }),
    ).toBe(3_000));
  it('diskon tidak pernah melebihi harga', () => {
    expect(orderTotals(lines, { type: 'nominal', value: 999_999 }).total).toBe(
      0,
    );
    expect(orderTotals(lines, { type: 'percentage', value: 500 }).total).toBe(
      0,
    );
    expect(orderTotals(lines, { type: 'nominal', value: -5_000 }).total).toBe(
      30_000,
    );
  });
  it('biaya layanan dihitung dari tagihan termasuk pajak, sama seperti kasir', () => {
    expect(
      orderTotals(
        lines,
        null,
        { enableTax: true, taxPercentage: 10 },
        { provider: 'midtrans', category: 'qris' },
      ),
    ).toMatchObject({ tax: 3_000, adminFee: 231, total: 33_231 });
  });
  it('biaya layanan hanya untuk metode online', () => {
    expect(
      orderTotals(lines, null, null, { provider: 'midtrans', category: 'qris' })
        .adminFee,
    ).toBe(210);
    expect(
      orderTotals(lines, null, null, {
        provider: 'midtrans',
        category: 'transfer',
      }).adminFee,
    ).toBe(4_000);
    expect(
      orderTotals(lines, null, null, { provider: 'manual', category: 'qris' })
        .adminFee,
    ).toBe(0);
  });
  it('tunai dan metode tanpa penyedia bukan online', () => {
    expect(isOnline({ provider: 'midtrans', category: 'tunai' })).toBe(false);
    expect(isOnline({ category: 'qris' })).toBe(false);
    expect(isOnline(null)).toBe(false);
  });
});

describe('split bill', () => {
  it('jumlah bagian selalu sama dengan total', () =>
    expect(splitAmounts(10_000, [3_333, 3_333, 3_333])).toEqual([
      3_333, 3_333, 3_334,
    ]));
  it('menolak pembagian yang tidak masuk akal', () => {
    expect(splitAmounts(10_000, [10_000])).toBeNull();
    expect(splitAmounts(10_000, [12_000, 1])).toBeNull();
    expect(splitAmounts(10_000, [-5_000, 15_000])).toBeNull();
    expect(splitAmounts(10_000, [Number.NaN, 5_000])).toBeNull();
  });
});
