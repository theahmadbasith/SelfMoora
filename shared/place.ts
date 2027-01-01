/** Tempat pelanggan: meja, makan di tempat tanpa nomor meja, atau dibawa pulang. Dipakai layar dan server. */
export const TAKEAWAY = 'Bawa Pulang';
export const DINE_IN = 'Makan di Tempat';

/** antrian: meja dan kursi berpindah, pesanan dipanggil dengan nomor antrian. */
export const isQueue = (mode: unknown) => mode === 'antrian';

/** Nama meja memakai pola "Area - Meja". */
export function placeOf(raw: unknown): {
  area: string;
  label: string;
  table: boolean;
} {
  const text = String(raw ?? '').trim();
  if (!text || /^(bawa pulang|take ?away)$/i.test(text))
    return { area: '', label: 'Bawa pulang', table: false };
  if (text.toLowerCase() === DINE_IN.toLowerCase())
    return { area: '', label: 'Makan di tempat', table: false };
  const at = text.indexOf(' - ');
  const name = (at > 0 ? text.slice(at + 3) : text)
    .replace(/^(meja\s+)+/i, '')
    .trim();
  return {
    area: at > 0 ? text.slice(0, at).trim() : '',
    label: /^\d+\w?$/.test(name) ? `Meja ${name}` : name,
    table: true,
  };
}
export const placeText = (raw: unknown) => {
  const { area, label } = placeOf(raw);
  return area ? `${label}, ${area}` : label;
};
