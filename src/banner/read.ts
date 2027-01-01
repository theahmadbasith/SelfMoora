import {
  DEFAULTS,
  MAX_LAYERS,
  NEW_BACKGROUND,
  NEW_BANNER,
  NO_FILTER,
  RATIOS,
  heightOf,
  linear,
  solid,
  type Background,
  type BannerDesign,
  type ButtonLayer,
  type Filter,
  type ImageLayer,
  type Layer,
  type LayerKind,
  type Paint,
  type Shadow,
  type Stroke,
  type Target,
  type TextLayer,
} from './model';
import { cleanHtml, plainText, safeLink } from './text';

type Row = Record<string, any>;

// ── Penyaring ────────────────────────────────────────────────
// Banner dibaca dari database dan dipasang ke style, jadi tiap nilai diperiksa dulu.
const number = (
  value: unknown,
  fallback: number,
  min: number,
  max: number,
): number => {
  const parsed = Number(value);
  return value != null && Number.isFinite(parsed)
    ? Math.min(max, Math.max(min, parsed))
    : fallback;
};
const COLOR = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|[a-z]+)$/i;
const color = (value: unknown, fallback: string): string =>
  COLOR.test(String(value ?? '')) ? String(value) : fallback;
const picture = (value: unknown): string =>
  /^(https?:\/\/[^"'()\\\s]+|data:image\/(png|jpe?g|webp|gif|avif);[^"'()\\\s]+)$/i.test(
    String(value ?? ''),
  )
    ? String(value)
    : '';
const oneOf = <T extends string>(
  value: unknown,
  list: readonly T[],
  fallback: T,
): T => (list.includes(value as T) ? (value as T) : fallback);
const text = (value: unknown, limit: number): string =>
  String(value ?? '').slice(0, limit);

function readPaint(value: Row | undefined, fallback: Paint): Paint {
  if (!value) return fallback;
  if (value.type === 'solid') return solid(color(value.color, '#ffffff'));
  const stops = (Array.isArray(value.stops) ? value.stops : [])
    .slice(0, 6)
    .map((stop: Row) => ({
      color: color(stop?.color, '#ffffff'),
      at: number(stop?.at, 0, 0, 100),
    }));
  if (stops.length < 2) return fallback;
  return value.type === 'radial'
    ? { type: 'radial', stops }
    : { type: 'linear', angle: number(value.angle, 135, -360, 360), stops };
}
const readFilter = (value: Row = {}): Filter => ({
  brightness: number(value.brightness, 100, 0, 300),
  contrast: number(value.contrast, 100, 0, 300),
  saturate: number(value.saturate, 100, 0, 300),
  blur: number(value.blur, 0, 0, 50),
  grayscale: number(value.grayscale, 0, 0, 100),
  sepia: number(value.sepia, 0, 0, 100),
  hue: number(value.hue, 0, -180, 180),
});
const readShadow = (value: Row = {}): Shadow => ({
  x: number(value.x, 0, -20, 20),
  y: number(value.y, 0, -20, 20),
  blur: number(value.blur, 0, 0, 30),
  color: color(value.color, '#00000066'),
});
const readStroke = (value: Row = {}): Stroke => ({
  width: number(value.width, 0, 0, 10),
  color: color(value.color, '#ffffff'),
  dash: value.dash === true,
});

function readTarget(value: Row | undefined): Target {
  if ((value?.to === 'produk' || value?.to === 'kategori') && value.id)
    return { to: value.to, id: text(value.id, 120) };
  if (value?.to === 'web') return { to: 'web', url: safeLink(value.url) ?? '' };
  return { to: 'menu' };
}

const KINDS: LayerKind[] = ['teks', 'gambar', 'bentuk', 'ikon', 'tombol'];
const MOTIONS = [
  'tanpa',
  'pudar',
  'naik',
  'turun',
  'geser',
  'membesar',
  'berdenyut',
] as const;
const EFFECTS = [
  'tanpa',
  'angkat',
  'garis',
  'kosong',
  'neon',
  'tumpuk',
  'sorot',
] as const;
const MASK_NAMES = [
  'kotak',
  'bulat',
  'lingkaran',
  'hati',
  'bintang',
  'segienam',
  'segitiga',
  'wajik',
  'lengkung',
  'gumpal',
] as const;
const PATTERNS = [
  'tanpa',
  'titik',
  'garis',
  'kotak',
  'silang',
  'gelombang',
  'sinar',
] as const;

export function readLayer(value: Row, index: number): Layer | null {
  if (!KINDS.includes(value?.kind)) return null;
  const kind = value.kind as LayerKind;
  const start = DEFAULTS[kind];
  const base = {
    id: text(value.id, 60) || `lapisan-${index}`,
    name: text(value.name, 60),
    x: number(value.x, 50, -100, 200),
    y: number(value.y, 50, -100, 200),
    w: number(value.w, start.w, 0.5, 300),
    rotate: number(value.rotate, 0, -360, 360),
    opacity: number(value.opacity, 100, 0, 100),
    locked: value.locked === true,
    hidden: value.hidden === true,
    group: value.group ? text(value.group, 60) : null,
    motion: oneOf(value.motion, MOTIONS, 'tanpa'),
  };
  switch (kind) {
    case 'teks': {
      const from = start as TextLayer;
      return {
        ...base,
        kind,
        html: cleanHtml(text(value.html, 2000)),
        font: text(value.font || from.font, 40),
        size: number(value.size, from.size, 0.5, 60),
        weight: number(value.weight, 600, 100, 900),
        italic: value.italic === true,
        underline: value.underline === true,
        upper: value.upper === true,
        align: oneOf(value.align, ['left', 'center', 'right'] as const, 'left'),
        spacing: number(value.spacing, 0, -20, 100),
        leading: number(value.leading, 1.2, 0.6, 3),
        fill: readPaint(value.fill, from.fill),
        effect: oneOf(value.effect, EFFECTS, 'tanpa'),
        effectColor: color(value.effectColor, from.effectColor),
        effectSize: number(value.effectSize, 50, 0, 100),
      };
    }
    case 'gambar': {
      const url = picture(value.url);
      return url
        ? {
            ...base,
            kind,
            url,
            h: number(value.h, base.w, 0.5, 300),
            fit: oneOf(value.fit, ['cover', 'contain'] as const, 'cover'),
            focusX: number(value.focusX, 50, 0, 100),
            focusY: number(value.focusY, 50, 0, 100),
            zoom: number(value.zoom, 100, 100, 400),
            mask: oneOf(value.mask, MASK_NAMES, 'kotak'),
            radius: number(value.radius, 0, 0, 50),
            flipX: value.flipX === true,
            flipY: value.flipY === true,
            filter: readFilter(value.filter),
            stroke: readStroke(value.stroke),
            shadow: readShadow(value.shadow),
          }
        : null;
    }
    case 'bentuk':
      return {
        ...base,
        kind,
        shape: text(value.shape || 'kotak', 40),
        h: number(value.h, base.w, 0.1, 300),
        fill: readPaint(value.fill, solid('#ffffff')),
        stroke: readStroke(value.stroke),
        radius: number(value.radius, 0, 0, 50),
        flipX: value.flipX === true,
        flipY: value.flipY === true,
        shadow: readShadow(value.shadow),
      };
    case 'ikon':
      return {
        ...base,
        kind,
        icon: text(value.icon || 'kopi', 40),
        color: color(value.color, '#ffffff'),
        thickness: number(value.thickness, 2, 0.5, 4),
        filled: value.filled === true,
        shadow: readShadow(value.shadow),
      };
    case 'tombol': {
      const from = start as ButtonLayer;
      return {
        ...base,
        kind,
        text: text(value.text, 60),
        font: text(value.font || from.font, 40),
        size: number(value.size, from.size, 0.5, 30),
        weight: number(value.weight, 700, 100, 900),
        color: color(value.color, from.color),
        fill: readPaint(value.fill, from.fill),
        stroke: readStroke(value.stroke),
        radius: number(value.radius, 1, 0, 50),
        padX: number(value.padX, from.padX, 0, 20),
        padY: number(value.padY, from.padY, 0, 20),
        icon: text(value.icon, 40),
        shadow: readShadow(value.shadow),
        target: readTarget(value.target),
      };
    }
  }
}

function readBackground(value: Row = {}): Background {
  const url = picture(value.url);
  return {
    type: value.type === 'foto' && url ? 'foto' : 'warna',
    paint: readPaint(value.paint, NEW_BACKGROUND.paint),
    url,
    focusX: number(value.focusX, 50, 0, 100),
    focusY: number(value.focusY, 50, 0, 100),
    zoom: number(value.zoom, 100, 100, 400),
    filter: readFilter(value.filter),
    overlay: {
      on: value.overlay?.on === true,
      paint: readPaint(value.overlay?.paint, NEW_BACKGROUND.overlay.paint),
    },
    pattern: {
      kind: oneOf(value.pattern?.kind, PATTERNS, 'tanpa'),
      color: color(value.pattern?.color, '#ffffff'),
      opacity: number(value.pattern?.opacity, 15, 0, 100),
      size: number(value.pattern?.size, 3, 0.5, 30),
    },
  };
}

export function readDesign(value: Row): BannerDesign {
  const layers = (Array.isArray(value.layers) ? value.layers : [])
    .slice(0, MAX_LAYERS)
    .map(readLayer)
    .filter((layer): layer is Layer => !!layer);
  return {
    name: text(value.name, 80),
    ratio: RATIOS.some((item) => item.value === value.ratio)
      ? value.ratio
      : '21:9',
    background: readBackground(value.background),
    layers,
  };
}

/** Baris database menjadi desain. Banner versi lama diubah menjadi lapisan tanpa mengubah tampilannya. */
export function readBanner(row: Row): BannerDesign {
  if (row.design) {
    try {
      return readDesign(
        typeof row.design === 'string' ? JSON.parse(row.design) : row.design,
      );
    } catch {
      return { ...NEW_BANNER, name: plainText(row.title ?? '') };
    }
  }
  return fromOld(row);
}

/** Desain disimpan sebagai satu teks supaya urutan dan isi lapisannya tidak diubah database. */
export const bannerRow = (design: BannerDesign) => ({
  title: design.name.trim(),
  design: JSON.stringify(design),
  version: 3,
});

// ── Banner versi 1 dan 2 ─────────────────────────────────────
const OLD_PLACES = {
  heading: { x: 8, y: 20, w: 50 },
  title: { x: 8, y: 42, w: 55 },
  desc: { x: 8, y: 64, w: 55 },
  button: { x: 8, y: 85, w: 30 },
};
const OLD_GRADIENT =
  /linear-gradient\((\d+)deg,\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\)|[a-z]+),\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\)|[a-z]+)\)/i;
const HEADINGS: Record<string, [string, string]> = {
  glass: ['#ffffff', '#ffffff38'],
  'solid-white': ['#0f172a', '#ffffff'],
  'solid-dark': ['#ffffff', '#09090b'],
  'outline-white': ['#ffffff', '#ffffff1a'],
  neon: ['#a5f3fc', '#22d3ee40'],
  retro: ['#09090b', '#fbbf24'],
};
const BUTTONS: Record<string, { color: string; fill: string; line?: string }> =
  {
    solid: { color: '#0f172a', fill: '#ffffff' },
    outline: { color: '#ffffff', fill: '#ffffff00', line: '#ffffff' },
    glass: { color: '#ffffff', fill: '#ffffff38' },
    'soft-dark': { color: '#ffffff', fill: '#00000080' },
    neon: { color: '#ffffff', fill: '#0e7490' },
    retro: { color: '#09090b', fill: '#eab308', line: '#09090b' },
  };
const withAlpha = (hex: string, percent: number): string =>
  /^#[0-9a-f]{6}$/i.test(hex)
    ? hex +
      Math.round(percent * 2.55)
        .toString(16)
        .padStart(2, '0')
    : hex;

function fromOld(row: Row): BannerDesign {
  const place = (key: keyof typeof OLD_PLACES, saved?: Row) => {
    const at = { ...OLD_PLACES[key], ...saved };
    // Posisi lama dihitung dari tepi kiri, yang baru dari titik tengah.
    return {
      x: number(at.x, 8, -50, 150) + number(at.w, 50, 4, 100) / 2,
      y: number(at.y, 50, -50, 150),
      w: number(at.w, 50, 4, 100),
    };
  };
  const layers: Layer[] = [];
  const old = row.overlayImageUrl
    ? [
        {
          imageUrl: row.overlayImageUrl,
          ...row.overlayPos,
          scale: row.overlayScale,
          rotate: row.overlayRotate,
          flipX: row.overlayFlipX,
          borderRadius: row.overlayBorderRadius,
          filter: row.canvasOverlayFilter,
        },
      ]
    : [];
  (row.overlays?.length ? row.overlays : old).forEach(
    (sticker: Row, index: number) => {
      const size = number(sticker.scale, 1, 0.1, 6) * 20;
      const url = picture(sticker.imageUrl);
      if (!url) return;
      layers.push({
        ...DEFAULTS.gambar,
        id: `gambar-${index + 1}`,
        url,
        x: number(sticker.x, 80, -50, 150),
        y: number(sticker.y, 50, -50, 150),
        w: size,
        h: size,
        fit: 'contain',
        rotate: number(sticker.rotate, 0, -360, 360),
        flipX: !!sticker.flipX,
        radius: number(sticker.borderRadius, 0, 0, 50),
        filter: { ...NO_FILTER, ...readFilter(sticker.filter) },
        shadow: { x: 0, y: 0.6, blur: 2, color: '#00000040' },
      } as ImageLayer);
    },
  );
  const write = (
    id: string,
    html: unknown,
    at: ReturnType<typeof place>,
    look: Partial<TextLayer>,
  ) => {
    const clean = cleanHtml(String(html ?? ''));
    if (plainText(clean))
      layers.push({ ...DEFAULTS.teks, id, ...at, html: clean, ...look });
  };
  const [ink, back] = HEADINGS[row.headingStyle] ?? HEADINGS.glass;
  write('label', row.heading, place('heading', row.headingPos), {
    size: 2.2,
    weight: 600,
    fill: solid(ink),
    effect: 'sorot',
    effectColor: back,
    effectSize: 75,
  });
  write('judul', row.title, place('title', row.titlePos), {
    size: 4.8,
    weight: 800,
    leading: 1.15,
    effect: 'angkat',
    effectColor: '#00000059',
    effectSize: 20,
  });
  write('keterangan', row.description, place('desc', row.descPos), {
    size: 2.7,
    weight: 500,
    leading: 1.3,
    effect: 'angkat',
    effectColor: '#00000066',
    effectSize: 10,
  });
  const label = String(row.buttonText ?? '').trim();
  if (label) {
    const look = BUTTONS[row.badgeStyle] ?? BUTTONS.solid;
    const at = place('button', row.buttonPos);
    // Lebar tombol lama mengikuti tulisannya.
    const width = label.length * 1.35 + 5.2;
    const link = safeLink(row.link);
    layers.push({
      ...DEFAULTS.tombol,
      id: 'tombol',
      text: label,
      x: at.x - at.w / 2 + width / 2,
      y: at.y,
      w: width,
      color: look.color,
      fill: solid(look.fill),
      radius: 0.8,
      stroke: {
        width: look.line ? 0.2 : 0,
        color: look.line ?? '#ffffff',
        dash: false,
      },
      target: link ? { to: 'web', url: link } : { to: 'menu' },
    });
  }
  const gradient = OLD_GRADIENT.exec(row.bgGradient ?? '');
  const url = picture(row.imageUrl);
  // Editor versi 1 selalu menggelapkan foto walau lapisannya dimatikan.
  const shade: Row = {
    enabled: true,
    color: '#000000',
    opacityLeft: 75,
    opacityRight: 10,
    angle: 90,
    ...row.bgGradientOverlay,
    ...(row.version !== 2 &&
      !row.bgGradientOverlay?.enabled && {
        enabled: true,
        opacityLeft: 85,
        opacityRight: 0,
      }),
  };
  const dark = color(shade.color, '#000000');
  return {
    name: plainText(row.title ?? ''),
    ratio: '21:9',
    layers,
    background: {
      ...NEW_BACKGROUND,
      url,
      type: url && (row.bgType ?? 'image') === 'image' ? 'foto' : 'warna',
      paint:
        row.bgType === 'solid'
          ? solid(color(row.bgColor, '#1e293b'))
          : gradient
            ? linear(Number(gradient[1]), gradient[2], gradient[3])
            : NEW_BACKGROUND.paint,
      filter: readFilter(row.canvasBgFilter),
      overlay: {
        on: !!shade.enabled,
        paint: linear(
          number(shade.angle, 90, 0, 360),
          withAlpha(dark, number(shade.opacityLeft, 75, 0, 100)),
          withAlpha(dark, number(shade.opacityRight, 10, 0, 100)),
        ),
      },
    },
  };
}

/** Perkiraan tinggi lapisan teks dan tombol saat belum digambar di layar, dalam persen lebar kanvas. */
export function roughHeight(layer: Layer): number {
  if (layer.kind === 'gambar' || layer.kind === 'bentuk') return layer.h;
  if (layer.kind === 'ikon') return layer.w;
  if (layer.kind === 'tombol') return layer.size * 1.25 + layer.padY * 2;
  const perLine = Math.max(1, Math.floor(layer.w / (layer.size * 0.55)));
  return (
    Math.ceil(Math.max(1, plainText(layer.html).length) / perLine) *
    layer.size *
    layer.leading
  );
}
export const canvasHeight = (design: Pick<BannerDesign, 'ratio'>): number =>
  heightOf(design.ratio) * 100;
