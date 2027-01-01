import { describe, expect, it } from 'vitest';
import {
  reorder,
  reorderText,
  usualMenu,
  type MenuEntry,
} from '../shared/reorder';

const coffee: MenuEntry = {
  id: 'kopi',
  name: 'Kopi',
  price: 18_000,
  stock: 5,
  variants: [
    {
      name: 'Ukuran',
      required: true,
      options: [
        { name: 'Reguler', price: 0 },
        { name: 'Besar', price: 5_000 },
      ],
    },
    { name: 'Tambahan', options: [{ name: 'Oat milk', price: 6_000 }] },
  ],
};
const tea: MenuEntry = { id: 'teh', name: 'Teh', price: 8_000, stock: 2 };
const size = (optionName: string, price = 1) => ({
  groupName: 'Ukuran',
  optionName,
  price,
});
const old = (productId: string, quantity = 1, extra: object = {}) => ({
  productId,
  productName: productId,
  quantity,
  ...extra,
});

describe('pesan lagi', () => {
  it('memakai harga menu dan harga pilihan yang berlaku sekarang', () => {
    const { cart, added } = reorder(
      [
        old('kopi', 2, {
          notes: ' Gula sedikit ',
          selectedVariants: [
            { groupName: 'Tambahan', optionName: 'Oat milk', price: 1 },
            size('Besar'),
          ],
        }),
      ],
      [coffee, tea],
      [],
      1_000,
    );
    expect(added).toBe(2);
    expect(cart).toHaveLength(1);
    expect(cart[0]).toMatchObject({
      cartId: 1_000,
      price: 18_000,
      qty: 2,
      notes: 'Gula sedikit',
      selectedVariants: [
        size('Besar', 5_000),
        { groupName: 'Tambahan', optionName: 'Oat milk', price: 6_000 },
      ],
    });
  });
  it('digabung dengan isi keranjang yang sama dan tidak melebihi stok', () => {
    const first = reorder([old('teh')], [tea], [], 1);
    const second = reorder([old('teh', 3)], [tea], first.cart, 2);
    expect(second.cart).toHaveLength(1);
    expect(second.cart[0].qty).toBe(2);
    expect(second).toMatchObject({ added: 1, reduced: ['Teh'] });
    // Keranjang sebelumnya tidak ikut berubah.
    expect(first.cart[0].qty).toBe(1);
  });
  it('menu yang habis, dihapus, atau pilihannya hilang dilewati dengan jelas', () => {
    const result = reorder(
      [
        old('roti'),
        old('teh'),
        old('kopi', 1, { selectedVariants: [size('Jumbo')] }),
      ],
      [coffee, { ...tea, stock: 0 }],
      [],
    );
    expect(result).toMatchObject({
      cart: [],
      added: 0,
      skipped: ['roti', 'Teh', 'Kopi'],
    });
    expect(reorderText(result)).toBe('roti, Teh, Kopi sedang tidak tersedia.');
  });
  it('pilihan yang sekarang wajib tetapi dulu belum ada tidak ditebak', () => {
    expect(reorder([old('kopi')], [coffee], []).skipped).toEqual(['Kopi']);
  });
  it('catatan yang berbeda tetap menjadi baris terpisah', () => {
    const { cart } = reorder(
      [old('teh', 1, { notes: 'Panas' }), old('teh', 1, { notes: null })],
      [tea],
      [],
      10,
    );
    expect(cart.map((line) => [line.cartId, line.notes])).toEqual([
      [10, 'Panas'],
      [11, ''],
    ]);
  });
  it('tidak ada pemberitahuan bila semuanya masuk', () =>
    expect(reorderText({ skipped: [], reduced: [] })).toBe(''));
});

describe('biasa dipesan', () => {
  const order = (date: string, status: string, ...ids: string[]) => ({
    date,
    status,
    items: ids.map((id) => old(id, 9)),
  });
  it('dihitung per pesanan dan yang batal tidak ikut', () => {
    const menu = usualMenu(
      [
        order('2026-03-01', 'lunas', 'teh', 'teh'),
        order('2026-03-02', 'lunas', 'kopi'),
        order('2026-03-03', 'lunas', 'kopi'),
        order('2026-03-04', 'batal', 'teh'),
        order('2026-03-04', 'batal', 'teh'),
      ],
      [tea, coffee],
    );
    expect(menu.map((entry) => entry.id)).toEqual(['kopi', 'teh']);
  });
  it('yang habis dan yang tidak dijual lagi tidak ditawarkan', () => {
    const orders = [order('2026-03-01', 'lunas', 'teh', 'hilang')];
    expect(usualMenu(orders, [{ ...tea, stock: 0 }, coffee])).toEqual([]);
  });
});
