const TAGS = /^<(\/?)(b|i|u|strong|em|br|div|p|span)\b[^>]*>$/i;
const TEXT_COLOR = /[\s;"']color:\s*(#[0-9a-f]{3,8}|rgb\([\d\s,]+\)|[a-z]+)/i;

/** Hanya tebal, miring, garis bawah, baris baru, dan warna teks. Semua atribut lain dibuang. */
export function cleanHtml(html: string | null | undefined): string {
  return String(html ?? '')
    .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<[^<>]*>|[<>]/g, (tag) => {
      const [, close, name] = TAGS.exec(tag) ?? [];
      if (!name) return '';
      const tint = close ? undefined : TEXT_COLOR.exec(tag)?.[1];
      return `<${close}${name.toLowerCase()}${tint ? ` style="color:${tint}"` : ''}>`;
    })
    .trim();
}

export const plainText = (html: string): string =>
  cleanHtml(html)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

/** Alamat web saja. `javascript:` dan sejenisnya ditolak. */
export function safeLink(link: string | null | undefined): string | null {
  const text = String(link ?? '').trim();
  if (!text) return null;
  const full = /^https?:\/\//i.test(text)
    ? text
    : /^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(text)
      ? `https://${text}`
      : '';
  try {
    return full ? new URL(full).href : null;
  } catch {
    return null;
  }
}
