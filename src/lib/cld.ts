/**
 * Cloudinary URL Optimizer
 * ========================
 * Generates optimized Cloudinary delivery URLs with automatic:
 *  - f_auto  → WebP/AVIF based on browser support
 *  - q_auto  → automatic quality compression
 *  - c_fill  → smart cropping for fixed-size slots
 *  - w/h     → responsive resizing (no oversized downloads)
 *
 * Usage:
 *   cldUrl(photo, { w: 400, h: 400 })       → thumbnail
 *   cldUrl(photo, { w: 800 })                → medium preview
 *   cldUrl(photo)                            → auto-optimized, no resize
 *
 * Non-Cloudinary URLs are returned as-is (no transform applied).
 */

export interface CldOptions {
  w?: number;
  h?: number;
  crop?: 'fill' | 'fit' | 'thumb' | 'scale' | 'pad';
  q?: 'auto' | number;
  f?: 'auto' | 'webp' | 'avif';
  /** Extra arbitrary transform string appended after the standard transforms */
  extra?: string;
}

/**
 * Transform a Cloudinary URL to an optimized delivery URL.
 * Returns the original URL unchanged if it's not a Cloudinary URL.
 */
export function cldUrl(url: string | null | undefined, opts: CldOptions = {}): string {
  if (!url) return '';
  if (!url.includes('res.cloudinary.com') && !url.includes('cloudinary.com')) {
    return url;
  }

  const {
    w,
    h,
    crop = 'fill',
    q = 'auto',
    f = 'auto',
    extra,
  } = opts;

  // Build transform string
  const transforms: string[] = [`f_${f}`, `q_${q}`];

  if (w) transforms.push(`w_${w}`);
  if (h) transforms.push(`h_${h}`);
  if ((w || h) && crop) transforms.push(`c_${crop}`);
  if (extra) transforms.push(extra);

  const transformStr = transforms.join(',');

  // Insert transforms after /upload/
  // Handles both versioned (/upload/v123456/) and non-versioned (/upload/) URLs
  return url.replace(/\/upload\/(?:v\d+\/)?/, (match) => {
    return match.replace('/upload/', `/upload/${transformStr}/`);
  });
}

/** 500x500 — Product card thumbnail (mobile grid) - HD Retina for preview */
export const cldThumb = (url: string | null | undefined) =>
  cldUrl(url, { w: 500, h: 500, crop: 'fill' });
