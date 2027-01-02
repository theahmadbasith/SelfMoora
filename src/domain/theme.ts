import { contrast, hexToRgb } from './color';

/** Warna tema toko. Semua permukaan berwarna di aplikasi diturunkan dari satu pilihan ini. */
export type Hsl = [hue: number, saturation: number, lightness: number];

export interface ThemeColor {
  name: string;
  /** Nilai yang tersimpan di store_settings.theme_color. Jangan diubah supaya pilihan lama tetap dikenali. */
  hue: string;
  light: Hsl;
  dark: Hsl;
  /**
   * Warna grafik kedua sampai kelima. Yang pertama selalu warna tema, jadi sisanya dipilih per tema
   * supaya tidak ada dua seri yang mirip, termasuk bagi pengguna buta warna. Diuji di theme.test.ts.
   */
  seriesLight: [string, string, string, string];
  seriesDark: [string, string, string, string];
}

export const THEME_COLORS: ThemeColor[] = [
  {
    name: 'Biru',
    hue: '217',
    light: [220, 68, 43],
    dark: [217, 85, 60],
    seriesLight: ['#f47230', '#00b894', '#7c5ce0', '#c2410c'],
    seriesDark: ['#e24d8b', '#d28e05', '#1a9fb4', '#c95b3a'],
  },
  {
    name: 'Oranye',
    hue: '25',
    light: [21, 90, 45],
    dark: [25, 95, 53],
    seriesLight: ['#257de0', '#f2a600', '#b0389a', '#00b894'],
    seriesDark: ['#00a888', '#c95b3a', '#338ced', '#bf55ab'],
  },
  {
    name: 'Hijau',
    hue: '142',
    light: [142, 72, 30],
    dark: [142, 65, 42],
    seriesLight: ['#257de0', '#f2a600', '#b0389a', '#00b894'],
    seriesDark: ['#8f74ee', '#d28e05', '#1a9fb4', '#c95b3a'],
  },
  {
    name: 'Ungu',
    hue: '262',
    light: [262, 75, 52],
    dark: [262, 83, 66],
    seriesLight: ['#f2a600', '#b0389a', '#00b894', '#c2410c'],
    seriesDark: ['#e24d8b', '#d28e05', '#1a9fb4', '#c95b3a'],
  },
  {
    name: 'Merah',
    hue: '0',
    light: [0, 74, 48],
    dark: [0, 84, 60],
    seriesLight: ['#257de0', '#f2a600', '#b0389a', '#00b894'],
    seriesDark: ['#338ced', '#bf55ab', '#d28e05', '#00a888'],
  },
  {
    name: 'Pink',
    hue: '330',
    light: [333, 71, 45],
    dark: [330, 81, 60],
    seriesLight: ['#f2a600', '#257de0', '#5b8c1a', '#ee7fac'],
    seriesDark: ['#d28e05', '#8f74ee', '#c95b3a', '#1a9fb4'],
  },
  {
    name: 'Teal',
    hue: '172',
    light: [175, 77, 26],
    dark: [172, 66, 40],
    seriesLight: ['#f2a600', '#7c5ce0', '#00b894', '#c2410c'],
    seriesDark: ['#d28e05', '#bf55ab', '#338ced', '#c95b3a'],
  },
  {
    name: 'Kuning',
    hue: '45',
    light: [35, 92, 33],
    dark: [45, 93, 40],
    seriesLight: ['#257de0', '#f2a600', '#b0389a', '#00b894'],
    seriesDark: ['#e24d8b', '#8f74ee', '#c95b3a', '#1a9fb4'],
  },
];

export const DEFAULT_HUE = '217';

export const themeOf = (hue: string | null | undefined): ThemeColor =>
  THEME_COLORS.find((theme) => theme.hue === hue) ?? THEME_COLORS[0];

/** Bentuk yang dipakai variabel CSS, misalnya `220 68% 43%`. */
export const triple = ([h, s, l]: Hsl): string =>
  `${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%`;

export function hslToHex([h, s, l]: Hsl): string {
  const sat = s / 100;
  const lum = l / 100;
  const spread = sat * Math.min(lum, 1 - lum);
  const part = (n: number) => {
    const k = (n + h / 30) % 12;
    const value = lum - spread * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${part(0)}${part(8)}${part(4)}`;
}

/** Warna utama sebagai heksadesimal, untuk kanvas, voucher, dan grafik cetak. */
export const primaryHex = (hue: string | null | undefined, dark = false) => {
  const theme = themeOf(hue);
  return hslToHex(dark ? theme.dark : theme.light);
};

/** Lima warna grafik. Urutannya tetap selama temanya tidak diganti. */
export const seriesOf = (
  hue: string | null | undefined,
  dark = false,
): string[] => {
  const theme = themeOf(hue);
  return [
    primaryHex(hue, dark),
    ...(dark ? theme.seriesDark : theme.seriesLight),
  ];
};

/** Campuran dua warna, sama seperti `bg-primary/15` di atas sebuah permukaan. */
function blend(top: string, under: string, amount: number): string {
  const [a, b] = [hexToRgb(top), hexToRgb(under)];
  return `#${a
    .map((part, i) => Math.round(part * amount + b[i] * (1 - amount)))
    .map((part) => part.toString(16).padStart(2, '0'))
    .join('')}`;
}
/** Menggelapkan atau menerangkan warna sedikit demi sedikit sampai kontrasnya memenuhi WCAG AA. */
function readable([h, s, l]: Hsl, background: string, step: 1 | -1): Hsl {
  let light = Math.round(l);
  while (
    light > 0 &&
    light < 100 &&
    contrast(hslToHex([h, s, light]), background) < 4.6
  )
    light += step;
  return [h, s, light];
}
/** Permukaan paling sulit untuk tulisan berwarna tema: kartu dengan lapisan tipis warna yang sama. */
const surfaceOf = (fill: string, dark: boolean) =>
  blend(fill, dark ? '#1b273a' : '#f4f7fb', 0.15);

/**
 * Semua variabel CSS yang ikut berubah bersama tema. `brand-*` dipakai permukaan berwarna dengan tulisan putih:
 * kecerahannya dibatasi supaya tulisannya tetap terbaca di tema yang terang seperti kuning dan oranye.
 */
export function themeVariables(
  hue: string | null | undefined,
  dark: boolean,
): Record<string, string> {
  const theme = themeOf(hue);
  const primary = readable(dark ? theme.dark : theme.light, '#ffffff', -1);
  const ink = readable(
    dark ? theme.dark : primary,
    surfaceOf(hslToHex(primary), dark),
    dark ? 1 : -1,
  );
  const [h, s, l] = theme.light;
  const top = Math.min(l, 42);
  const series = Object.fromEntries(
    seriesOf(hue, dark).map((color, index) => [`--series-${index + 1}`, color]),
  );
  return {
    '--primary': triple(primary),
    '--primary-text': triple(ink),
    '--ring': triple(primary),
    '--brand-from': triple([h, s, dark ? top * 0.86 : top]),
    '--brand-to': triple([h, Math.min(s, 82), top * (dark ? 0.44 : 0.56)]),
    '--brand-base': triple([h, Math.min(s, 66), dark ? 13 : 22]),
    '--brand-deep': triple([h, Math.min(s, 62), dark ? 7 : 10]),
    '--brand-ink': triple([h, Math.min(s, 55), 22]),
    ...series,
  };
}
