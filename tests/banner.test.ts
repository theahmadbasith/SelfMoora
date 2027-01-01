import { expect, it } from 'vitest';
import { cleanHtml, readBanner, safeLink } from '@/domain/banner';

it('isi banner tidak bisa menjalankan kode', () => {
  for (const bad of ['<img/onerror=alert(1) src=x>', '<svg/onload=alert(1)>', '<<img src=x onerror=alert(1)>>']) expect(cleanHtml(bad)).not.toMatch(/<(?!\/?(b|i|u|br|span)\b)/);
  expect(cleanHtml('<b onclick="x()">Hemat</b>')).toBe('<b>Hemat</b>');
  expect(safeLink('javascript:alert(1)')).toBeNull();
  expect(readBanner({ title: 'Promo' }).bgType).toBe('gradient');
});
