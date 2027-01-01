/** Bentuk banner promo. Dipakai sama persis oleh POS dan web self order. */
export interface Filter { brightness: number; contrast: number; saturate: number; blur: number }
export interface Place { x: number; y: number; w: number }
export interface Sticker extends Omit<Place, 'w'> { id: string; imageUrl: string; scale: number; rotate: number; flipX: boolean; borderRadius: number; filter: Filter }
export type TextPart = 'heading' | 'title' | 'desc' | 'button';
export interface BannerDesign {
  heading: string; title: string; description: string; buttonText: string; link: string;
  headingStyle: string; badgeStyle: string;
  bgType: 'solid' | 'gradient' | 'image'; bgColor: string; left: string; right: string; angle: number;
  imageUrl: string; bgFilter: Filter;
  shade: { enabled: boolean; color: string; opacityLeft: number; opacityRight: number; angle: number };
  places: Record<TextPart, Place>;
  stickers: Sticker[];
}

export const NO_FILTER: Filter = { brightness: 100, contrast: 100, saturate: 100, blur: 0 };
const PLACES: Record<TextPart, Place> = { heading: { x: 8, y: 20, w: 50 }, title: { x: 8, y: 42, w: 55 }, desc: { x: 8, y: 64, w: 55 }, button: { x: 8, y: 85, w: 30 } };
export const NEW_BANNER: BannerDesign = {
  heading: 'Promo', title: 'Judul promo', description: 'Tulis keterangan singkat di sini', buttonText: 'Lihat menu', link: '', headingStyle: 'glass', badgeStyle: 'solid',
  bgType: 'gradient', bgColor: '#1e293b', left: '#1d4ed8', right: '#38bdf8', angle: 135, imageUrl: '', bgFilter: NO_FILTER,
  shade: { enabled: true, color: '#000000', opacityLeft: 75, opacityRight: 10, angle: 90 }, places: PLACES, stickers: [],
};

const color = (value: unknown, fallback: string) => (/^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|[a-z]+)$/i.test(String(value ?? '')) ? String(value) : fallback);
const image = (value: unknown) => (/^(https?:\/\/|data:image\/)/i.test(String(value ?? '')) ? String(value) : '');

// Baris dari database dibaca longgar karena banner lama memakai isian yang berbeda.
export function readBanner(row: Record<string, any>): BannerDesign {
  const gradient = /linear-gradient\((\d+)deg,\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\)|[a-z]+),\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\)|[a-z]+)\)/i.exec(row.bgGradient ?? '');
  const old = row.overlayImageUrl ? [{ id: 'lama', imageUrl: row.overlayImageUrl, ...row.overlayPos, scale: row.overlayScale, rotate: row.overlayRotate, flipX: row.overlayFlipX, borderRadius: row.overlayBorderRadius, filter: row.canvasOverlayFilter }] : [];
  const stickers = (row.overlays?.length ? row.overlays : old) as Partial<Sticker>[];
  const place = (key: TextPart, saved?: Partial<Place>): Place => ({ ...PLACES[key], ...saved });
  const imageUrl = image(row.imageUrl);
  return {
    heading: row.heading ?? '', title: row.title ?? '', description: row.description ?? '', buttonText: row.buttonText ?? '', link: row.link ?? '',
    headingStyle: row.headingStyle || 'glass', badgeStyle: row.badgeStyle || 'solid',
    bgType: row.bgType || (imageUrl ? 'image' : 'gradient'), bgColor: color(row.bgColor, NEW_BANNER.bgColor),
    left: gradient?.[2] ?? NEW_BANNER.left, right: gradient?.[3] ?? NEW_BANNER.right, angle: gradient ? Number(gradient[1]) : NEW_BANNER.angle,
    imageUrl, bgFilter: { ...NO_FILTER, ...row.canvasBgFilter },
    // Editor lama selalu menggelapkan gambar walau lapisannya dimatikan.
    shade: { ...NEW_BANNER.shade, ...row.bgGradientOverlay, ...(row.version !== 2 && !row.bgGradientOverlay?.enabled && { enabled: true, opacityLeft: 85, opacityRight: 0 }), color: color(row.bgGradientOverlay?.color, '#000000') },
    places: { heading: place('heading', row.headingPos), title: place('title', row.titlePos), desc: place('desc', row.descPos), button: place('button', row.buttonPos) },
    stickers: stickers.filter(s => image(s.imageUrl)).map((s, i) => ({ id: s.id ?? `s${i}`, imageUrl: s.imageUrl!, x: s.x ?? 80, y: s.y ?? 50, scale: s.scale ?? 1, rotate: s.rotate ?? 0, flipX: !!s.flipX, borderRadius: s.borderRadius ?? 0, filter: { ...NO_FILTER, ...s.filter } })),
  };
}

export const gradientOf = (d: BannerDesign) => `linear-gradient(${d.angle}deg, ${d.left}, ${d.right})`;

const TAGS = /^<(\/?)(b|i|u|strong|em|br|div|p|span)\b[^>]*>$/i;
const TEXT_COLOR = /[\s;"']color:\s*(#[0-9a-f]{3,8}|rgb\([\d\s,]+\)|[a-z]+)/i;
/** Hanya tebal, miring, garis bawah, baris baru, dan warna teks. Semua atribut lain dibuang. */
export function cleanHtml(html: string | null | undefined): string {
  return String(html ?? '').replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, '').replace(/<[^<>]*>|[<>]/g, tag => {
    const [, close, name] = TAGS.exec(tag) ?? [];
    if (!name) return '';
    const tint = close ? undefined : TEXT_COLOR.exec(tag)?.[1];
    return `<${close}${name.toLowerCase()}${tint ? ` style="color:${tint}"` : ''}>`;
  }).trim();
}
export const plainText = (html: string) => cleanHtml(html).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/** Alamat web saja. `javascript:` dan sejenisnya ditolak. */
export function safeLink(link: string | null | undefined): string | null {
  const text = String(link ?? '').trim();
  if (!text) return null;
  const full = /^https?:\/\//i.test(text) ? text : /^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(text) ? `https://${text}` : '';
  try { return full ? new URL(full).href : null; } catch { return null; }
}
