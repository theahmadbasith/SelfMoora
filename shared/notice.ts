/** Kabar untuk pelanggan di tiap tahap pesanannya. Tahap yang tidak perlu tindakan atau perhatian tidak dikabarkan. */
export type NoticeStage = 'lunas' | 'dimasak' | 'siap' | 'batal';

interface Situation {
  status?: string | null;
  kitchenStatus?: string | null;
  /** Nomor antrian, atau nomor struk bila antriannya tidak dipakai. */
  queue: string | number;
  /** Pelanggan mengambil sendiri di kasir. */
  pickup: boolean;
}
export interface CustomerNotice {
  stage: NoticeStage;
  title: string;
  body: string;
}

export function noticeFor({
  status,
  kitchenStatus,
  queue,
  pickup,
}: Situation): CustomerNotice | null {
  const number = `Nomor antrian ${queue}.`;
  if (status === 'batal')
    return {
      stage: 'batal',
      title: 'Pesanan dibatalkan',
      body: `${number} Hubungi kasir bila Anda tidak memintanya.`,
    };
  if (kitchenStatus === 'siap')
    return {
      stage: 'siap',
      title: 'Pesanan Anda siap',
      body: `${number} ${pickup ? 'Silakan ambil di kasir.' : 'Pesanan segera diantar ke meja Anda.'}`,
    };
  if (kitchenStatus === 'dimasak')
    return {
      stage: 'dimasak',
      title: 'Pesanan sedang dimasak',
      body: `${number} Kami kabari lagi saat sudah siap.`,
    };
  // Tahap sesudah siap tidak perlu kabar: pesanannya sudah di tangan pelanggan.
  if (
    status === 'lunas' &&
    (!kitchenStatus ||
      kitchenStatus === 'pending' ||
      kitchenStatus === 'diproses')
  )
    return {
      stage: 'lunas',
      title: 'Pembayaran diterima',
      body: `${number} Pesanan Anda segera disiapkan.`,
    };
  return null;
}
