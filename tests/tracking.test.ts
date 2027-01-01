import { describe, expect, it } from 'vitest';
import { stepNow, stepsFor } from '../shared/tracking';

const ids = (serving: Parameters<typeof stepsFor>[0]) =>
  stepsFor(serving).map((step) => step.id);

describe('tahap pesanan pelanggan', () => {
  it('outlet tanpa dapur tidak menampilkan tahap memasak', () => {
    const steps = stepsFor({ kitchen: false, cooked: true, pickup: true });
    expect(steps.map((step) => step.id)).toEqual([
      'diproses',
      'siap',
      'diantarkan',
    ]);
    expect(stepNow(steps, 'dimasak')).toBe(0);
    expect(stepNow(steps, 'siap')).toBe(1);
  });
  it('barang jadi tidak dimasak', () =>
    expect(ids({ kitchen: true, cooked: false, pickup: false })).toEqual([
      'diproses',
      'disiapkan',
      'siap',
      'diantarkan',
    ]));
  it('status kosong atau asing dianggap baru diterima', () => {
    const steps = stepsFor({ kitchen: true, cooked: true, pickup: false });
    expect(
      [undefined, null, '', 'pending', 'entah'].map((status) =>
        stepNow(steps, status),
      ),
    ).toEqual([0, 0, 0, 0, 0]);
    expect(stepNow(steps, 'diantarkan')).toBe(4);
  });
  it('kalimatnya mengikuti cara penyerahan', () => {
    expect(
      stepsFor({ kitchen: false, cooked: false, pickup: true })[1].note,
    ).toContain('kasir');
    expect(
      stepsFor({ kitchen: false, cooked: false, pickup: false })[1].note,
    ).toContain('meja');
  });
});
