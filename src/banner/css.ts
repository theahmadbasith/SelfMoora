import type { CSSProperties } from 'react';
import type {
  Background,
  Filter,
  Paint,
  Shadow,
  Stop,
  TextLayer,
} from './model';

const stops = (list: Stop[]): string =>
  [...list]
    .sort((a, b) => a.at - b.at)
    .map((stop) => `${stop.color} ${stop.at}%`)
    .join(', ');

/** Isian warna sebagai nilai `background`. */
export function paintCss(paint: Paint): string {
  if (paint.type === 'solid') return paint.color;
  return paint.type === 'linear'
    ? `linear-gradient(${paint.angle}deg, ${stops(paint.stops)})`
    : `radial-gradient(circle at center, ${stops(paint.stops)})`;
}
/** Satu warna yang mewakili isian, untuk hal yang tidak mengenal gradasi. */
export const mainColor = (paint: Paint): string =>
  paint.type === 'solid' ? paint.color : (paint.stops[0]?.color ?? '#ffffff');

export function filterCss(filter: Filter): string | undefined {
  const parts = [
    filter.brightness !== 100 && `brightness(${filter.brightness}%)`,
    filter.contrast !== 100 && `contrast(${filter.contrast}%)`,
    filter.saturate !== 100 && `saturate(${filter.saturate}%)`,
    filter.grayscale > 0 && `grayscale(${filter.grayscale}%)`,
    filter.sepia > 0 && `sepia(${filter.sepia}%)`,
    filter.hue !== 0 && `hue-rotate(${filter.hue}deg)`,
    filter.blur > 0 && `blur(${filter.blur / 10}cqw)`,
  ].filter(Boolean);
  return parts.length ? parts.join(' ') : undefined;
}

export const hasShadow = (shadow: Shadow): boolean =>
  shadow.blur > 0 || shadow.x !== 0 || shadow.y !== 0;
/** Mengikuti bentuk gambar yang transparan, tidak seperti box-shadow. */
export const shadowCss = (shadow: Shadow): string | undefined =>
  hasShadow(shadow)
    ? `drop-shadow(${shadow.x}cqw ${shadow.y}cqw ${shadow.blur / 2}cqw ${shadow.color})`
    : undefined;

/** Efek tulisan. Kekuatannya 0 sampai 100 dan mengikuti ukuran huruf. */
export function effectCss(
  layer: Pick<TextLayer, 'effect' | 'effectColor' | 'effectSize' | 'fill'>,
): CSSProperties {
  const color = layer.effectColor;
  const power = layer.effectSize / 100;
  switch (layer.effect) {
    case 'angkat':
      return {
        textShadow: `0 ${0.04 + 0.05 * power}em ${0.08 + 0.3 * power}em ${color}`,
      };
    case 'garis':
      return {
        WebkitTextStroke: `${0.02 + 0.16 * power}em ${color}`,
        paintOrder: 'stroke fill',
      };
    case 'kosong':
      return {
        WebkitTextStroke: `${0.015 + 0.05 * power}em ${mainColor(layer.fill)}`,
        color: 'transparent',
      };
    case 'neon':
      return {
        textShadow: `0 0 ${0.05 + 0.1 * power}em ${color}, 0 0 ${0.15 + 0.3 * power}em ${color}, 0 0 ${0.4 + 0.6 * power}em ${color}`,
      };
    case 'tumpuk': {
      const step = 0.02 + 0.03 * power;
      return {
        textShadow: [1, 2, 3]
          .map((n) => `${n * step}em ${n * step}em 0 ${color}`)
          .join(', '),
      };
    }
    case 'sorot':
      return {
        backgroundColor: color,
        padding: `${0.04 + 0.16 * power}em ${0.15 + 0.35 * power}em`,
        borderRadius: `${0.25 * power}em`,
        boxDecorationBreak: 'clone',
        WebkitBoxDecorationBreak: 'clone',
      };
    default:
      return {};
  }
}

const svg = (size: number, body: string): string =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${size} ${size}'>${body}</svg>`)}")`;

/** Pola latar. Warnanya sudah disaring pembaca banner, jadi aman dimasukkan ke SVG. */
export function patternCss({
  kind,
  color,
  opacity,
  size,
}: Background['pattern']): CSSProperties | null {
  const look: CSSProperties = {
    opacity: opacity / 100,
    backgroundSize: `${size}cqw ${size}cqw`,
  };
  switch (kind) {
    case 'titik':
      return {
        ...look,
        backgroundImage: svg(
          20,
          `<circle cx='10' cy='10' r='2.6' fill='${color}'/>`,
        ),
      };
    case 'garis':
      return {
        ...look,
        backgroundImage: svg(
          20,
          `<path d='M-5 15L15-5M5 25L25 5' stroke='${color}' stroke-width='3'/>`,
        ),
      };
    case 'kotak':
      return {
        ...look,
        backgroundImage: svg(
          20,
          `<path d='M20 0H0V20' fill='none' stroke='${color}' stroke-width='1.4'/>`,
        ),
      };
    case 'silang':
      return {
        ...look,
        backgroundImage: svg(
          20,
          `<path d='M6 10H14M10 6V14' stroke='${color}' stroke-width='2' stroke-linecap='round'/>`,
        ),
      };
    case 'gelombang':
      return {
        ...look,
        backgroundImage: svg(
          20,
          `<path d='M0 10C4 4 6 4 10 10S16 16 20 10' fill='none' stroke='${color}' stroke-width='2'/>`,
        ),
      };
    case 'sinar':
      return {
        opacity: opacity / 100,
        background: `repeating-conic-gradient(from 0deg at 50% 50%, ${color} 0 ${size}deg, transparent ${size}deg ${size * 2}deg)`,
      };
    default:
      return null;
  }
}
