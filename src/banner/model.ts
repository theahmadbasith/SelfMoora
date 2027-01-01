/**
 * Bentuk banner promo versi 3: kanvas dengan lapisan bebas.
 *
 * Folder `src/banner` isinya sama persis di Moora POS dan SelfMoora,
 * supaya hasil di editor sama dengan yang dilihat pelanggan.
 *
 * Satuan: x dan y adalah titik tengah lapisan dalam persen lebar dan tinggi kanvas.
 * Ukuran lain (w, h, huruf, garis, bayangan) dalam persen LEBAR kanvas, jadi
 * perbandingannya tetap sama di layar mana pun.
 */
export type Ratio = '21:9' | '2:1' | '16:9' | '4:3' | '1:1' | '4:5';

export interface Stop {
  color: string;
  at: number;
}
export type Paint =
  | { type: 'solid'; color: string }
  | { type: 'linear'; angle: number; stops: Stop[] }
  | { type: 'radial'; stops: Stop[] };

export interface Filter {
  brightness: number;
  contrast: number;
  saturate: number;
  blur: number;
  grayscale: number;
  sepia: number;
  hue: number;
}

export interface Shadow {
  x: number;
  y: number;
  blur: number;
  color: string;
}
export interface Stroke {
  width: number;
  color: string;
  dash: boolean;
}

export type Motion =
  'tanpa' | 'pudar' | 'naik' | 'turun' | 'geser' | 'membesar' | 'berdenyut';
export type TextEffect =
  'tanpa' | 'angkat' | 'garis' | 'kosong' | 'neon' | 'tumpuk' | 'sorot';
export type Mask =
  | 'kotak'
  | 'bulat'
  | 'lingkaran'
  | 'hati'
  | 'bintang'
  | 'segienam'
  | 'segitiga'
  | 'wajik'
  | 'lengkung'
  | 'gumpal';

interface Base {
  id: string;
  /** Nama yang diberikan pengguna. Kosong berarti memakai isinya. */
  name: string;
  x: number;
  y: number;
  w: number;
  rotate: number;
  opacity: number;
  locked: boolean;
  hidden: boolean;
  /** Lapisan dengan `group` sama dipilih dan digeser bersama. */
  group: string | null;
  motion: Motion;
}

export interface TextLayer extends Base {
  kind: 'teks';
  html: string;
  font: string;
  size: number;
  weight: number;
  italic: boolean;
  underline: boolean;
  upper: boolean;
  align: 'left' | 'center' | 'right';
  spacing: number;
  leading: number;
  fill: Paint;
  effect: TextEffect;
  effectColor: string;
  effectSize: number;
}

export interface ImageLayer extends Base {
  kind: 'gambar';
  url: string;
  h: number;
  fit: 'cover' | 'contain';
  /** Bagian foto yang tetap terlihat saat dipotong, dalam persen. */
  focusX: number;
  focusY: number;
  zoom: number;
  mask: Mask;
  radius: number;
  flipX: boolean;
  flipY: boolean;
  filter: Filter;
  stroke: Stroke;
  shadow: Shadow;
}

export interface ShapeLayer extends Base {
  kind: 'bentuk';
  shape: string;
  h: number;
  fill: Paint;
  stroke: Stroke;
  radius: number;
  flipX: boolean;
  flipY: boolean;
  shadow: Shadow;
}

export interface IconLayer extends Base {
  kind: 'ikon';
  icon: string;
  color: string;
  thickness: number;
  filled: boolean;
  shadow: Shadow;
}

/** Tujuan tombol: menu, satu produk, kategori, atau alamat web. */
export type Target =
  | { to: 'menu' }
  | { to: 'produk'; id: string }
  | { to: 'kategori'; id: string }
  | { to: 'web'; url: string };

export interface ButtonLayer extends Base {
  kind: 'tombol';
  text: string;
  font: string;
  size: number;
  weight: number;
  color: string;
  fill: Paint;
  stroke: Stroke;
  radius: number;
  padX: number;
  padY: number;
  icon: string;
  shadow: Shadow;
  target: Target;
}

export type Layer =
  TextLayer | ImageLayer | ShapeLayer | IconLayer | ButtonLayer;
export type LayerKind = Layer['kind'];

export interface Background {
  type: 'warna' | 'foto';
  paint: Paint;
  url: string;
  focusX: number;
  focusY: number;
  zoom: number;
  filter: Filter;
  /** Lapisan warna di atas foto supaya tulisan mudah dibaca. */
  overlay: { on: boolean; paint: Paint };
  pattern: { kind: Pattern; color: string; opacity: number; size: number };
}
export type Pattern =
  'tanpa' | 'titik' | 'garis' | 'kotak' | 'silang' | 'gelombang' | 'sinar';

export interface BannerDesign {
  name: string;
  ratio: Ratio;
  background: Background;
  /** Urutan pertama paling belakang. */
  layers: Layer[];
}

export const RATIOS: { value: Ratio; label: string; note: string }[] = [
  { value: '21:9', label: 'Lebar', note: '21 : 9' },
  { value: '2:1', label: 'Banner', note: '2 : 1' },
  { value: '16:9', label: 'Layar', note: '16 : 9' },
  { value: '4:3', label: 'Foto', note: '4 : 3' },
  { value: '1:1', label: 'Kotak', note: '1 : 1' },
  { value: '4:5', label: 'Tegak', note: '4 : 5' },
];

/** Tinggi kanvas bila lebarnya 1. */
export function heightOf(ratio: Ratio): number {
  const [w, h] = ratio.split(':').map(Number);
  return h / w;
}

export const MAX_LAYERS = 40;
export const NO_FILTER: Filter = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  blur: 0,
  grayscale: 0,
  sepia: 0,
  hue: 0,
};
export const NO_SHADOW: Shadow = { x: 0, y: 0, blur: 0, color: '#00000066' };
export const SOFT_SHADOW: Shadow = {
  x: 0,
  y: 0.8,
  blur: 2,
  color: '#00000059',
};
export const NO_STROKE: Stroke = { width: 0, color: '#ffffff', dash: false };
export const solid = (color: string): Paint => ({ type: 'solid', color });
export const linear = (angle: number, ...colors: string[]): Paint => ({
  type: 'linear',
  angle,
  stops: colors.map((color, index) => ({
    color,
    at: Math.round((index / Math.max(1, colors.length - 1)) * 100),
  })),
});

const BASE: Omit<Base, 'id'> = {
  name: '',
  x: 50,
  y: 50,
  w: 40,
  rotate: 0,
  opacity: 100,
  locked: false,
  hidden: false,
  group: null,
  motion: 'tanpa',
};

/** Isi awal tiap jenis lapisan. Dipakai saat membuat lapisan baru dan saat membaca isian yang kurang. */
export const DEFAULTS: {
  [K in LayerKind]: Omit<Extract<Layer, { kind: K }>, 'id'>;
} = {
  teks: {
    ...BASE,
    kind: 'teks',
    w: 50,
    html: 'Tulis di sini',
    font: 'public-sans',
    size: 4,
    weight: 600,
    italic: false,
    underline: false,
    upper: false,
    align: 'left',
    spacing: 0,
    leading: 1.2,
    fill: solid('#ffffff'),
    effect: 'tanpa',
    effectColor: '#0f172a',
    effectSize: 50,
  },
  gambar: {
    ...BASE,
    kind: 'gambar',
    w: 30,
    h: 30,
    url: '',
    fit: 'cover',
    focusX: 50,
    focusY: 50,
    zoom: 100,
    mask: 'kotak',
    radius: 0,
    flipX: false,
    flipY: false,
    filter: NO_FILTER,
    stroke: NO_STROKE,
    shadow: NO_SHADOW,
  },
  bentuk: {
    ...BASE,
    kind: 'bentuk',
    shape: 'kotak',
    w: 20,
    h: 20,
    fill: solid('#ffffff'),
    stroke: NO_STROKE,
    radius: 0,
    flipX: false,
    flipY: false,
    shadow: NO_SHADOW,
  },
  ikon: {
    ...BASE,
    kind: 'ikon',
    w: 8,
    icon: 'kopi',
    color: '#ffffff',
    thickness: 2,
    filled: false,
    shadow: NO_SHADOW,
  },
  tombol: {
    ...BASE,
    kind: 'tombol',
    w: 20,
    text: 'Lihat menu',
    font: 'public-sans',
    size: 2.5,
    weight: 700,
    color: '#0f172a',
    fill: solid('#ffffff'),
    stroke: NO_STROKE,
    radius: 1,
    padX: 2.6,
    padY: 1.1,
    icon: '',
    shadow: NO_SHADOW,
    target: { to: 'menu' },
  },
};

export const NEW_BACKGROUND: Background = {
  type: 'warna',
  paint: linear(135, '#1d4ed8', '#38bdf8'),
  url: '',
  focusX: 50,
  focusY: 50,
  zoom: 100,
  filter: NO_FILTER,
  overlay: { on: true, paint: linear(90, '#000000bf', '#0000001a') },
  pattern: { kind: 'tanpa', color: '#ffffff', opacity: 15, size: 3 },
};
export const NEW_BANNER: BannerDesign = {
  name: '',
  ratio: '21:9',
  background: NEW_BACKGROUND,
  layers: [],
};

/** Lapisan yang tingginya mengikuti isinya, jadi tidak punya `h`. */
export const hasHeight = (layer: Layer): layer is ImageLayer | ShapeLayer =>
  layer.kind === 'gambar' || layer.kind === 'bentuk';
