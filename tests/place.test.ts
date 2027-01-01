import { expect, it } from 'vitest';
import { placeOf, placeText } from '../shared/place';

it('nama tempat ditulis apa adanya tanpa area karangan', () => {
  expect(placeText('Teras - 7')).toBe('Meja 7, Teras');
  expect(placeText('Meja 7')).toBe('Meja 7');
  expect(placeText('Sofa')).toBe('Sofa');
  expect(placeOf('3')).toEqual({ area: '', label: 'Meja 3', table: true });
  expect(placeOf('')).toMatchObject({ label: 'Bawa pulang', table: false });
  expect(placeOf('Makan di Tempat')).toMatchObject({
    label: 'Makan di tempat',
    table: false,
  });
});
