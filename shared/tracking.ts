/** Tahap pesanan yang dilihat pelanggan. */
export type Stage =
  'diproses' | 'dimasak' | 'disiapkan' | 'siap' | 'diantarkan';
export interface StageStep {
  id: Stage;
  title: string;
  note: string;
}
export interface Serving {
  /** Outlet memakai layar dapur. */
  kitchen: boolean;
  /** Pesanan ini berisi menu yang dimasak. */
  cooked: boolean;
  /** Pelanggan mengambil sendiri di kasir. */
  pickup: boolean;
}

const RANK: string[] = [
  'pending',
  'diproses',
  'dimasak',
  'disiapkan',
  'siap',
  'diantarkan',
];

export function stepsFor({ kitchen, cooked, pickup }: Serving): StageStep[] {
  const steps: StageStep[] = [
    {
      id: 'diproses',
      title: 'Pesanan diterima',
      note: 'Kasir sudah menerima pesanan Anda.',
    },
  ];
  if (kitchen && cooked)
    steps.push({
      id: 'dimasak',
      title: 'Sedang dimasak',
      note: 'Dapur sedang membuat pesanan Anda.',
    });
  if (kitchen)
    steps.push({
      id: 'disiapkan',
      title: 'Sedang disiapkan',
      note: 'Pesanan sedang ditata atau dikemas.',
    });
  steps.push({
    id: 'siap',
    title: 'Pesanan siap',
    note: pickup
      ? 'Silakan ambil di kasir.'
      : 'Sebentar lagi diantar ke meja Anda.',
  });
  steps.push({
    id: 'diantarkan',
    title: 'Selesai',
    note: pickup
      ? 'Pesanan sudah diambil. Terima kasih.'
      : 'Pesanan sudah diantar. Selamat menikmati.',
  });
  return steps;
}

/** Tahap yang sedang berjalan. Status yang tidak punya tahap sendiri masuk ke tahap sebelumnya. */
export function stepNow(steps: StageStep[], status?: string | null): number {
  const rank = RANK.indexOf(String(status ?? '').toLowerCase());
  let now = 0;
  steps.forEach((step, index) => {
    if (RANK.indexOf(step.id) <= rank) now = index;
  });
  return now;
}
