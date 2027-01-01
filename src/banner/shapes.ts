import type { Mask } from './model';

/** Bentuk digambar di kotak 100 x 100, lalu ditarik mengikuti ukuran lapisan. */
export interface Shape {
  id: string;
  label: string;
  group: string;
  path: string;
  /** Hanya garis, tanpa isi. */ line?: boolean;
  /** Perbandingan awal tinggi terhadap lebar. */ tall?: number;
  /** Ukuran kotak gambarnya bila bukan 100. */ box?: number;
}

type Dot = [number, number];
const round = (n: number): number => Math.round(n * 100) / 100;
const polygon = (dots: Dot[]): string =>
  `M${dots.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}Z`;
const around = (
  count: number,
  radius: (index: number) => number,
  turn = -90,
): Dot[] =>
  Array.from({ length: count }, (_, index) => {
    const angle = ((turn + (360 / count) * index) * Math.PI) / 180;
    return [
      50 + radius(index) * Math.cos(angle),
      50 + radius(index) * Math.sin(angle),
    ];
  });
const star = (points: number, inner: number): Dot[] =>
  around(points * 2, (index) => (index % 2 ? inner : 50));
/** Bintang dan segi banyak tidak selalu menyentuh tepi kotak; titiknya ditarik sampai penuh. */
const fill = (dots: Dot[]): Dot[] => {
  const [xs, ys] = [dots.map((dot) => dot[0]), dots.map((dot) => dot[1])];
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const [width, height] = [Math.max(...xs) - left, Math.max(...ys) - top];
  return dots.map(([x, y]) => [
    ((x - left) / width) * 100,
    ((y - top) / height) * 100,
  ]);
};
const heart: Dot[] = fill(
  Array.from({ length: 60 }, (_, index) => {
    const t = (index / 60) * Math.PI * 2;
    return [
      16 * Math.sin(t) ** 3,
      -(
        13 * Math.cos(t) -
        5 * Math.cos(2 * t) -
        2 * Math.cos(3 * t) -
        Math.cos(4 * t)
      ),
    ];
  }),
);
const blob: Dot[] = fill(
  Array.from({ length: 72 }, (_, index) => {
    const t = (index / 72) * Math.PI * 2;
    const radius = 42 + 5 * Math.sin(3 * t + 0.6) + 3.5 * Math.cos(2 * t);
    return [50 + radius * Math.cos(t), 50 + radius * Math.sin(t)];
  }),
);
const scallop = (waves: number, depth: number): Dot[] =>
  fill(
    Array.from({ length: waves * 12 }, (_, index) => {
      const t = (index / (waves * 12)) * Math.PI * 2;
      const radius = 50 - depth + depth * Math.cos(waves * t);
      return [50 + radius * Math.cos(t), 50 + radius * Math.sin(t)];
    }),
  );
const wave = (top: number, height: number): string =>
  `M0 ${top}C18 ${top - height} 32 ${top - height} 50 ${top}S82 ${top + height} 100 ${top}V100H0Z`;

export const SHAPES: Shape[] = [
  { id: 'kotak', label: 'Kotak', group: 'Dasar', path: 'M0 0H100V100H0Z' },
  {
    id: 'lingkaran',
    label: 'Lingkaran',
    group: 'Dasar',
    path: 'M50 0A50 50 0 1 1 50 100A50 50 0 1 1 50 0Z',
  },
  {
    id: 'segitiga',
    label: 'Segitiga',
    group: 'Dasar',
    path: 'M50 0L100 100H0Z',
  },
  {
    id: 'segitiga-siku',
    label: 'Segitiga siku',
    group: 'Dasar',
    path: 'M0 0L100 100H0Z',
  },
  {
    id: 'wajik',
    label: 'Wajik',
    group: 'Dasar',
    path: 'M50 0L100 50L50 100L0 50Z',
  },
  {
    id: 'jajar',
    label: 'Jajar genjang',
    group: 'Dasar',
    path: 'M25 0H100L75 100H0Z',
    tall: 0.5,
  },
  {
    id: 'trapesium',
    label: 'Trapesium',
    group: 'Dasar',
    path: 'M20 0H80L100 100H0Z',
    tall: 0.6,
  },
  {
    id: 'segilima',
    label: 'Segi lima',
    group: 'Dasar',
    path: polygon(fill(around(5, () => 50))),
  },
  {
    id: 'segienam',
    label: 'Segi enam',
    group: 'Dasar',
    path: polygon(fill(around(6, () => 50, 0))),
    tall: 0.87,
  },
  {
    id: 'segidelapan',
    label: 'Segi delapan',
    group: 'Dasar',
    path: polygon(fill(around(8, () => 50, 22.5))),
  },
  {
    id: 'setengah',
    label: 'Setengah lingkaran',
    group: 'Dasar',
    path: 'M0 100A50 100 0 0 1 100 100Z',
    tall: 0.5,
  },
  {
    id: 'seperempat',
    label: 'Seperempat lingkaran',
    group: 'Dasar',
    path: 'M0 0A100 100 0 0 1 100 100H0Z',
  },
  {
    id: 'cincin',
    label: 'Cincin',
    group: 'Dasar',
    path: 'M50 0A50 50 0 1 1 50 100A50 50 0 1 1 50 0ZM50 18A32 32 0 1 0 50 82A32 32 0 1 0 50 18Z',
  },
  {
    id: 'plus',
    label: 'Tambah',
    group: 'Dasar',
    path: 'M35 0H65V35H100V65H65V100H35V65H0V35H35Z',
  },

  {
    id: 'bintang',
    label: 'Bintang',
    group: 'Promo',
    path: polygon(fill(star(5, 20))),
  },
  {
    id: 'kilau',
    label: 'Kilau',
    group: 'Promo',
    path: 'M50 0C54 34 66 46 100 50C66 54 54 66 50 100C46 66 34 54 0 50C34 46 46 34 50 0Z',
  },
  {
    id: 'ledakan',
    label: 'Ledakan',
    group: 'Promo',
    path: polygon(fill(star(12, 38))),
  },
  {
    id: 'ledakan-tajam',
    label: 'Ledakan tajam',
    group: 'Promo',
    path: polygon(fill(star(20, 42))),
  },
  { id: 'cap', label: 'Cap', group: 'Promo', path: polygon(scallop(14, 3)) },
  { id: 'bunga', label: 'Bunga', group: 'Promo', path: polygon(scallop(8, 7)) },
  {
    id: 'hati',
    label: 'Hati',
    group: 'Promo',
    path: polygon(heart),
    tall: 0.9,
  },
  { id: 'gumpal', label: 'Gumpalan', group: 'Promo', path: polygon(blob) },
  {
    id: 'petir',
    label: 'Petir',
    group: 'Promo',
    path: 'M58 0L8 56H44L34 100L92 38H54Z',
    tall: 1.2,
  },
  {
    id: 'awan',
    label: 'Awan',
    group: 'Promo',
    path: 'M24 100C8 100 0 84 0 70C0 54 10 42 24 42C26 16 42 0 60 0C78 0 90 18 90 42C96 48 100 58 100 70C100 88 90 100 78 100Z',
    tall: 0.6,
  },

  {
    id: 'pita',
    label: 'Pita',
    group: 'Label',
    path: 'M0 0H100L88 50L100 100H0L12 50Z',
    tall: 0.28,
  },
  {
    id: 'pita-ujung',
    label: 'Pita satu ujung',
    group: 'Label',
    path: 'M0 0H100L88 50L100 100H0Z',
    tall: 0.28,
  },
  {
    id: 'label-harga',
    label: 'Label harga',
    group: 'Label',
    path: 'M24 0H100V100H24L0 50ZM22 42A8 8 0 1 0 22 58A8 8 0 1 0 22 42Z',
    tall: 0.5,
  },
  {
    id: 'kupon',
    label: 'Kupon',
    group: 'Label',
    path: 'M0 0H100V34A6.5 16 0 0 0 100 66V100H0V66A6.5 16 0 0 0 0 34Z',
    tall: 0.45,
  },
  {
    id: 'bendera',
    label: 'Bendera',
    group: 'Label',
    path: 'M0 0H100V100L50 76L0 100Z',
    tall: 1.3,
  },
  {
    id: 'perisai',
    label: 'Perisai',
    group: 'Label',
    path: 'M50 0C66 10 82 14 100 14V50C100 76 78 92 50 100C22 92 0 76 0 50V14C18 14 34 10 50 0Z',
    tall: 1.15,
  },
  {
    id: 'balon',
    label: 'Balon kata',
    group: 'Label',
    path: 'M14 0H86C95 0 100 7 100 16V60C100 70 95 76 86 76H42L20 100V76H14C5 76 0 70 0 60V16C0 7 5 0 14 0Z',
    tall: 0.75,
  },
  {
    id: 'balon-bulat',
    label: 'Balon bulat',
    group: 'Label',
    path: 'M50 0C80 0 100 17 100 41C100 65 80 82 50 82C44 82 38 81 33 80L12 100L16 72C6 64 0 54 0 41C0 17 20 0 50 0Z',
    tall: 0.8,
  },

  {
    id: 'panah',
    label: 'Panah',
    group: 'Garis',
    path: 'M0 32H62V0L100 50L62 100V68H0Z',
    tall: 0.5,
  },
  {
    id: 'panah-lipat',
    label: 'Panah lipat',
    group: 'Garis',
    path: 'M0 0H60L100 50L60 100H0L40 50Z',
    tall: 0.7,
  },
  {
    id: 'garis',
    label: 'Garis',
    group: 'Garis',
    path: 'M0 50H100',
    line: true,
    tall: 0.04,
  },
  {
    id: 'garis-gelombang',
    label: 'Garis gelombang',
    group: 'Garis',
    path: 'M0 50C8 0 17 0 25 50S42 100 50 50S67 0 75 50S92 100 100 50',
    line: true,
    tall: 0.12,
  },
  {
    id: 'zigzag',
    label: 'Zigzag',
    group: 'Garis',
    path: 'M0 100L12.5 0L25 100L37.5 0L50 100L62.5 0L75 100L87.5 0L100 100',
    line: true,
    tall: 0.1,
  },
  {
    id: 'lengkung',
    label: 'Garis lengkung',
    group: 'Garis',
    path: 'M0 100C20 0 80 0 100 100',
    line: true,
    tall: 0.3,
  },
  {
    id: 'kurung',
    label: 'Bingkai',
    group: 'Garis',
    path: 'M25 0H0V25M75 0H100V25M0 75V100H25M100 75V100H75',
    line: true,
  },

  {
    id: 'gelombang',
    label: 'Gelombang',
    group: 'Hiasan',
    path: wave(30, 30),
    tall: 0.25,
  },
  {
    id: 'gelombang-landai',
    label: 'Gelombang landai',
    group: 'Hiasan',
    path: wave(40, 15),
    tall: 0.25,
  },
  {
    id: 'bukit',
    label: 'Bukit',
    group: 'Hiasan',
    path: 'M0 100V60C20 20 40 20 55 55C68 85 84 40 100 10V100Z',
    tall: 0.35,
  },
  {
    id: 'miring',
    label: 'Potongan miring',
    group: 'Hiasan',
    path: 'M0 40L100 0V100H0Z',
    tall: 0.3,
  },
  {
    id: 'tetes',
    label: 'Tetes',
    group: 'Hiasan',
    path: 'M50 0C70 30 92 48 92 68C92 88 74 100 50 100S8 88 8 68C8 48 30 30 50 0Z',
    tall: 1.2,
  },
  {
    id: 'daun',
    label: 'Daun',
    group: 'Hiasan',
    path: 'M0 100C0 40 40 0 100 0C100 60 60 100 0 100Z',
  },

  {
    id: 'instagram',
    label: 'Instagram',
    group: 'Media sosial',
    box: 24,
    path: 'M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077',
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    group: 'Media sosial',
    box: 24,
    path: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    group: 'Media sosial',
    box: 24,
    path: 'M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    group: 'Media sosial',
    box: 24,
    path: 'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z',
  },
];
export const shapeOf = (id: string): Shape =>
  SHAPES.find((shape) => shape.id === id) ?? SHAPES[0];

const clip = (dots: Dot[]): string =>
  `polygon(${dots.map(([x, y]) => `${round(x)}% ${round(y)}%`).join(',')})`;
/** Potongan foto. Nilainya dipakai langsung sebagai clip-path. `kotak` memakai sudut membulat biasa. */
export const MASKS: { value: Mask; label: string; clip?: string }[] = [
  { value: 'kotak', label: 'Kotak' },
  { value: 'bulat', label: 'Kapsul', clip: 'inset(0 round 999px)' },
  { value: 'lingkaran', label: 'Lingkaran', clip: 'ellipse(50% 50%)' },
  {
    value: 'lengkung',
    label: 'Pintu',
    clip: 'inset(0 round 50% 50% 0 0 / 40% 40% 0 0)',
  },
  { value: 'hati', label: 'Hati', clip: clip(heart) },
  { value: 'bintang', label: 'Bintang', clip: clip(fill(star(5, 24))) },
  {
    value: 'segienam',
    label: 'Segi enam',
    clip: clip(fill(around(6, () => 50, 0))),
  },
  {
    value: 'segitiga',
    label: 'Segitiga',
    clip: 'polygon(50% 0,100% 100%,0 100%)',
  },
  {
    value: 'wajik',
    label: 'Wajik',
    clip: 'polygon(50% 0,100% 50%,50% 100%,0 50%)',
  },
  { value: 'gumpal', label: 'Gumpalan', clip: clip(blob) },
];
export const maskOf = (mask: Mask): string | undefined =>
  MASKS.find((item) => item.value === mask)?.clip;
