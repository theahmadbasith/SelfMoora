import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const FORMAT_IDR = (price: number) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price);
};

const ORDER_IDS = 'moora_my_tx_ids';

/** ID pesanan yang dibuat dari perangkat ini. ID-nya acak, jadi hanya pemesan yang bisa membukanya. */
export const getLocalTransactionIds = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(ORDER_IDS) || '[]').map(String);
  } catch {
    return [];
  }
};

export const saveLocalTransactionId = (id: string) => {
  const ids = getLocalTransactionIds().filter((i) => i !== id);
  localStorage.setItem(ORDER_IDS, JSON.stringify([...ids, id].slice(-30)));
};

/** Membuka WhatsApp ke nomor outlet. Mengembalikan false bila nomornya belum diatur. */
export const openWhatsApp = (
  phone: string | undefined | null,
  text: string,
): boolean => {
  const digits = String(phone ?? '')
    .replace(/\D/g, '')
    .replace(/^0/, '62');
  if (!digits) return false;
  window.open(
    `https://wa.me/${digits}?text=${encodeURIComponent(text)}`,
    '_blank',
    'noopener',
  );
  return true;
};

export const base64Decode = (str: string): string => {
  if (!str) return str;
  try {
    if (
      /^[A-Za-z0-9+/=]+$/.test(str) &&
      (str.length % 4 === 0 || str.length > 8)
    ) {
      const decoded = atob(str);
      const utf8Decoded = decodeURIComponent(
        decoded
          .split('')
          .map((c) => {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
          })
          .join(''),
      );
      return utf8Decoded;
    }
  } catch (e) {
    // Ignore and fallback
  }
  return str;
};

export const generateTableId = (str: string): string => {
  if (!str) return 'takeaway';
  if (str === 'Bawa Pulang') return 'takeaway';

  // cyrb53 hash
  let h1 = 0xdeadbeef,
    h2 = 0x41c6ce57;
  for (let i = 0, ch; i < str.length; i++) {
    ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const combined = (h1 >>> 0) ^ (h2 >>> 0);

  // Convert the combined hash into an 8-character alphanumeric string
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  let seed = combined;
  for (let i = 0; i < 8; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    result += chars[seed % chars.length];
  }
  return result;
};
