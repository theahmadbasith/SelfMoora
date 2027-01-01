import montserrat from '@fontsource-variable/montserrat/files/montserrat-latin-wght-normal.woff2?url';
import playfair from '@fontsource-variable/playfair-display/files/playfair-display-latin-wght-normal.woff2?url';
import oswald from '@fontsource-variable/oswald/files/oswald-latin-wght-normal.woff2?url';
import caveat from '@fontsource-variable/caveat/files/caveat-latin-wght-normal.woff2?url';
import baloo from '@fontsource-variable/baloo-2/files/baloo-2-latin-wght-normal.woff2?url';
import spaceGrotesk from '@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2?url';
import fredoka from '@fontsource-variable/fredoka/files/fredoka-latin-wght-normal.woff2?url';
import dancing from '@fontsource-variable/dancing-script/files/dancing-script-latin-wght-normal.woff2?url';
import lora from '@fontsource-variable/lora/files/lora-latin-wght-normal.woff2?url';
import publicSans from '@fontsource-variable/public-sans/files/public-sans-latin-wght-normal.woff2?url';
import poppins from '@fontsource/poppins/files/poppins-latin-400-normal.woff2?url';
import poppinsBold from '@fontsource/poppins/files/poppins-latin-700-normal.woff2?url';
import bebas from '@fontsource/bebas-neue/files/bebas-neue-latin-400-normal.woff2?url';
import pacifico from '@fontsource/pacifico/files/pacifico-latin-400-normal.woff2?url';
import lobster from '@fontsource/lobster/files/lobster-latin-400-normal.woff2?url';
import anton from '@fontsource/anton/files/anton-latin-400-normal.woff2?url';
import marker from '@fontsource/permanent-marker/files/permanent-marker-latin-400-normal.woff2?url';
import bangers from '@fontsource/bangers/files/bangers-latin-400-normal.woff2?url';
import righteous from '@fontsource/righteous/files/righteous-latin-400-normal.woff2?url';
import abril from '@fontsource/abril-fatface/files/abril-fatface-latin-400-normal.woff2?url';

export interface BannerFont {
  id: string;
  label: string;
  group: 'Rapi' | 'Tebal' | 'Elegan' | 'Tulisan tangan' | 'Ceria';
  /** Berkas per ketebalan. Font variabel cukup satu berkas untuk semua ketebalan. */
  files: { url: string; weight: string }[];
  fallback: 'sans-serif' | 'serif' | 'cursive';
}

const variable = (url: string, weight = '100 900') => [{ url, weight }];
const single = (url: string) => [{ url, weight: '400' }];

export const FONTS: BannerFont[] = [
  {
    id: 'public-sans',
    label: 'Public Sans',
    group: 'Rapi',
    files: variable(publicSans),
    fallback: 'sans-serif',
  },
  {
    id: 'poppins',
    label: 'Poppins',
    group: 'Rapi',
    files: [
      { url: poppins, weight: '400' },
      { url: poppinsBold, weight: '700' },
    ],
    fallback: 'sans-serif',
  },
  {
    id: 'montserrat',
    label: 'Montserrat',
    group: 'Rapi',
    files: variable(montserrat),
    fallback: 'sans-serif',
  },
  {
    id: 'space-grotesk',
    label: 'Space Grotesk',
    group: 'Rapi',
    files: variable(spaceGrotesk, '300 700'),
    fallback: 'sans-serif',
  },
  {
    id: 'anton',
    label: 'Anton',
    group: 'Tebal',
    files: single(anton),
    fallback: 'sans-serif',
  },
  {
    id: 'bebas-neue',
    label: 'Bebas Neue',
    group: 'Tebal',
    files: single(bebas),
    fallback: 'sans-serif',
  },
  {
    id: 'oswald',
    label: 'Oswald',
    group: 'Tebal',
    files: variable(oswald, '200 700'),
    fallback: 'sans-serif',
  },
  {
    id: 'righteous',
    label: 'Righteous',
    group: 'Tebal',
    files: single(righteous),
    fallback: 'sans-serif',
  },
  {
    id: 'playfair-display',
    label: 'Playfair Display',
    group: 'Elegan',
    files: variable(playfair, '400 900'),
    fallback: 'serif',
  },
  {
    id: 'lora',
    label: 'Lora',
    group: 'Elegan',
    files: variable(lora, '400 700'),
    fallback: 'serif',
  },
  {
    id: 'abril-fatface',
    label: 'Abril Fatface',
    group: 'Elegan',
    files: single(abril),
    fallback: 'serif',
  },
  {
    id: 'pacifico',
    label: 'Pacifico',
    group: 'Tulisan tangan',
    files: single(pacifico),
    fallback: 'cursive',
  },
  {
    id: 'lobster',
    label: 'Lobster',
    group: 'Tulisan tangan',
    files: single(lobster),
    fallback: 'cursive',
  },
  {
    id: 'caveat',
    label: 'Caveat',
    group: 'Tulisan tangan',
    files: variable(caveat, '400 700'),
    fallback: 'cursive',
  },
  {
    id: 'dancing-script',
    label: 'Dancing Script',
    group: 'Tulisan tangan',
    files: variable(dancing, '400 700'),
    fallback: 'cursive',
  },
  {
    id: 'permanent-marker',
    label: 'Permanent Marker',
    group: 'Tulisan tangan',
    files: single(marker),
    fallback: 'cursive',
  },
  {
    id: 'fredoka',
    label: 'Fredoka',
    group: 'Ceria',
    files: variable(fredoka, '300 700'),
    fallback: 'sans-serif',
  },
  {
    id: 'baloo-2',
    label: 'Baloo',
    group: 'Ceria',
    files: variable(baloo, '400 800'),
    fallback: 'sans-serif',
  },
  {
    id: 'bangers',
    label: 'Bangers',
    group: 'Ceria',
    files: single(bangers),
    fallback: 'cursive',
  },
];

export const fontOf = (id: string): BannerFont =>
  FONTS.find((font) => font.id === id) ?? FONTS[0];
const loaded = new Set<string>();

/**
 * Nama font untuk CSS. Aturan @font-face dipasang saat pertama dipakai, jadi
 * pelanggan hanya mengunduh font yang benar-benar ada di banner.
 */
export function fontFamily(id: string): string {
  const font = fontOf(id);
  const family = `Banner ${font.label}`;
  if (!loaded.has(font.id) && typeof document !== 'undefined') {
    loaded.add(font.id);
    const style = document.createElement('style');
    style.dataset.font = font.id;
    style.textContent = font.files
      .map(
        (file) =>
          `@font-face{font-family:"${family}";src:url("${file.url}") format("woff2");font-weight:${file.weight};font-display:swap}`,
      )
      .join('');
    document.head.append(style);
  }
  return `"${family}", ${font.fallback}`;
}
