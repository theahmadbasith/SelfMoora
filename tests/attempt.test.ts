import { expect, it } from 'vitest';
import { attemptKey } from '../shared/attempt';

const order = (part: object = {}, line: object = {}) => ({
  table: 'Teras - 1',
  methodId: 'tunai',
  cart: [
    {
      id: 'kopi',
      qty: 1,
      notes: '',
      selectedVariants: [{ groupName: 'Ukuran', optionName: 'Besar' }],
      ...line,
    },
  ],
  ...part,
});

it('tetap sama saat hanya harga atau stoknya yang berubah', () => {
  expect(attemptKey('o1', order({}, { price: 9_000, stock: 3 }))).toBe(
    attemptKey('o1', order({}, { price: 8_000, stock: 2 })),
  );
});

it('berbeda saat pelanggan mengubah pesanannya', () => {
  const first = attemptKey('o1', order());
  for (const other of [
    attemptKey('o2', order()),
    attemptKey('o1', order({ table: 'Teras - 2' })),
    attemptKey('o1', order({ methodId: 'qris' })),
    attemptKey('o1', order({ voucherCode: 'HEMAT' })),
    attemptKey('o1', order({}, { qty: 2 })),
    attemptKey('o1', order({}, { notes: 'Panas' })),
    attemptKey('o1', order({}, { selectedVariants: [] })),
  ])
    expect(other).not.toBe(first);
});
