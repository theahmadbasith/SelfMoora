import { describe, expect, it } from 'vitest';
import {
  applyPriceRules,
  nextPriceChange,
  readPriceRule,
} from '../shared/price-rule';

const rule = (part: object = {}) =>
  readPriceRule({
    name: 'Jam tenang',
    type: 'percentage',
    value: 20,
    scope: 'all',
    is_active: true,
    ...part,
  });
const wib = (text: string) => new Date(`${text}:00+07:00`);
const menu = [
  { id: 'teh', price: 8_000, categoryId: 'c' },
  { id: 'mie', price: 22_000, categoryId: 'm' },
];

describe('harga terjadwal', () => {
  it('membaca kolom dari dokumen Moora dan hanya mengubah menu yang dipilih', () => {
    const r = rule({
      scope: 'category',
      target_ids: ['c'],
      outlet_ids: ['o1'],
      start: '14:00',
      end: '16:00',
    });
    const at = (outlet: string, time: string) =>
      applyPriceRules(menu, [r], outlet, wib(`2027-01-04T${time}`)).map(
        (p) => p.price,
      );
    expect(at('o1', '14:00')).toEqual([6_400, 22_000]);
    expect(at('o1', '16:00')).toEqual([8_000, 22_000]);
    expect(at('o2', '14:00')).toEqual([8_000, 22_000]);
  });

  it('aturan tanpa tanda aktif dianggap mati', () => {
    expect(
      applyPriceRules(menu, [rule({ is_active: undefined })], 'o1', new Date()),
    ).toBe(menu);
  });
});

describe('pergantian harga berikutnya', () => {
  const daily = rule({ start: '14:00', end: '16:00' });
  const next = (r: ReturnType<typeof rule>, now: string, outlet = 'o1') => {
    const at = nextPriceChange([r], outlet, wib(now));
    return at && new Date(at).toISOString();
  };
  it('tepat di jam mulai, jam selesai, lalu jam mulai besok', () => {
    expect(next(daily, '2027-01-04T10:00')).toBe('2027-01-04T07:00:00.000Z');
    expect(next(daily, '2027-01-04T14:00')).toBe('2027-01-04T09:00:00.000Z');
    expect(next(daily, '2027-01-04T20:00')).toBe('2027-01-05T07:00:00.000Z');
  });
  it('tengah malam saat aturannya sepanjang hari', () => {
    // 2027-01-04 adalah Senin.
    const monday = rule({ days: [1] });
    expect(next(monday, '2027-01-04T12:00')).toBe('2027-01-04T17:00:00.000Z');
    expect(next(monday, '2027-01-05T12:00')).toBeNull();
  });
  it('kosong bila aturannya milik outlet lain', () => {
    expect(
      next(
        rule({ outlet_ids: ['o2'], start: '14:00', end: '16:00' }),
        '2027-01-04T10:00',
      ),
    ).toBeNull();
  });
});
