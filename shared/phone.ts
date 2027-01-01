/** 0812, 812, +62 812, dan 62812 menjadi satu bentuk. Nomor dengan tanda tambah dipakai apa adanya. Sama dengan aplikasi kasir. */
export function phoneKey(phone: unknown): string {
  const text = String(phone ?? '').trim();
  const digits = text.replace(/\D/g, '');
  return text.startsWith('+')
    ? digits
    : digits.replace(/^0/, '62').replace(/^8/, '628');
}
export const validPhone = (phone: unknown) =>
  /^\d{10,15}$/.test(phoneKey(phone));
export type AskPhone = 'tidak' | 'opsional' | 'wajib';
