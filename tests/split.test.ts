import { describe, expect, it } from 'vitest';
import { changePortion, evenSplit } from '../shared/split';

const sum = (values: number[]) =>
  values.reduce((total, value) => total + value, 0);

describe('pembagian tagihan di layar', () => {
  it('sisa pembulatan masuk ke orang terakhir', () =>
    expect(evenSplit(100_000, 3)).toEqual([33_333, 33_333, 33_334]));
  it('selisih ditanggung orang berikutnya', () =>
    expect(changePortion([30_000, 30_000, 40_000], 0, 50_000)).toEqual([
      50_000, 10_000, 40_000,
    ]));
  it('orang terakhir mengambil dari orang sebelumnya', () =>
    expect(changePortion([30_000, 30_000, 40_000], 2, 50_000)).toEqual([
      30_000, 20_000, 50_000,
    ]));
  it('tidak pernah melebihi total atau kurang dari nol', () => {
    for (const value of [-5_000, 0, 999_999, Number.NaN]) {
      for (const index of [0, 1, 2]) {
        const result = changePortion([30_000, 30_000, 40_000], index, value);
        expect(sum(result)).toBe(100_000);
        expect(Math.min(...result)).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
