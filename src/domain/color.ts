export interface Hsv {
  h: number;
  s: number;
  v: number;
}

const clamp = (value: number, max: number) => Math.min(max, Math.max(0, value));

/** Menerima #abc atau #aabbcc, dengan atau tanpa tanda pagar. Null bila bukan warna. */
export function cleanHex(text: string): string | null {
  const raw = text.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(raw))
    return `#${[...raw].map((c) => c + c).join('')}`;
  return /^[0-9a-f]{6}$/.test(raw) ? `#${raw}` : null;
}

export function hexToRgb(hex: string): [number, number, number] {
  const value = parseInt((cleanHex(hex) ?? '#000000').slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}

export function hexToHsv(hex: string): Hsv {
  const [r, g, b] = hexToRgb(hex).map((part) => part / 255);
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  let h = 0;
  if (delta) {
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
  }
  return {
    h: (h * 60 + 360) % 360,
    s: max ? (delta / max) * 100 : 0,
    v: max * 100,
  };
}

export function hsvToHex({ h, s, v }: Hsv): string {
  const sat = clamp(s, 100) / 100;
  const val = clamp(v, 100) / 100;
  const part = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round(
      255 * (val - val * sat * Math.max(0, Math.min(k, 4 - k, 1))),
    );
  };
  return `#${[part(5), part(3), part(1)].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

const light = (channel: number) => {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * light(r) + 0.7152 * light(g) + 0.0722 * light(b);
};

/** Rasio kontras WCAG, 1 sampai 21. */
export function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

/** Warna tulisan yang paling terbaca di atas warna ini. */
export const readableOn = (background: string): '#ffffff' | '#0f172a' =>
  contrast('#ffffff', background) >= contrast('#0f172a', background)
    ? '#ffffff'
    : '#0f172a';
