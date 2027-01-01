import { expect, it } from 'vitest';
import { bannerRow, readBanner } from '@/banner/read';
import { cleanHtml, safeLink } from '@/banner/text';
import { terms, worth } from '../shared/voucher-text';

it('isi banner tidak bisa menjalankan kode', () => {
  for (const bad of [
    '<img/onerror=alert(1) src=x>',
    '<svg/onload=alert(1)>',
    '<<img src=x onerror=alert(1)>>',
  ])
    expect(cleanHtml(bad)).not.toMatch(/<(?!\/?(b|i|u|br|span)\b)/);
  expect(cleanHtml('<b onclick="x()">Hemat</b>')).toBe('<b>Hemat</b>');
  expect(safeLink('javascript:alert(1)')).toBeNull();
});
it('banner lama dan baru terbaca', () => {
  expect(
    readBanner({ title: 'Promo', buttonText: 'Lihat' }).layers.map(
      (layer) => layer.kind,
    ),
  ).toEqual(['teks', 'tombol']);
  const design = readBanner({ title: 'Promo' });
  expect(readBanner(bannerRow(design))).toEqual(design);
});
it('syarat voucher ditulis lengkap', () => {
  expect(worth({ type: 'percentage', value: 20 })).toBe('20%');
  expect(worth({ type: 'nominal', value: 10000 })).toBe('Rp10.000');
  expect(
    terms({
      type: 'percentage',
      value: 20,
      minSpend: 50000,
      maxDiscount: 15000,
      validUntil: '2027-01-31T10:00:00Z',
    }),
  ).toEqual([
    'Belanja minimal Rp50.000',
    'Potongan paling banyak Rp15.000',
    'Untuk semua menu',
    'Berlaku sampai 31 Jan 2027',
  ]);
});
