import {
  DEFAULT_HUE,
  primaryHex,
  themeOf,
  themeVariables,
} from '@/domain/theme';

/** Warna toko dari kunjungan terakhir, supaya halaman tidak tampil biru sekejap sebelum menu termuat. */
const KEY = 'moora_tema_toko';

const read = (): string => {
  try {
    return localStorage.getItem(KEY) || DEFAULT_HUE;
  } catch {
    return DEFAULT_HUE;
  }
};
let hue = read();
export const currentHue = (): string => hue;

function paint() {
  const root = document.documentElement;
  const dark = root.classList.contains('dark');
  for (const [name, value] of Object.entries(themeVariables(hue, dark)))
    root.style.setProperty(name, value);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', primaryHex(hue));
}

export function setThemeHue(next: string | null | undefined) {
  hue = themeOf(next).hue;
  try {
    localStorage.setItem(KEY, hue);
  } catch {
    /* penyimpanan ditolak: warna tetap dipakai selama halaman terbuka */
  }
  paint();
}

/** Warna terang dan gelap berbeda, jadi dihitung ulang setiap mode halaman berganti. */
export function startTheme() {
  paint();
  let dark = document.documentElement.classList.contains('dark');
  new MutationObserver(() => {
    const now = document.documentElement.classList.contains('dark');
    if (now === dark) return;
    dark = now;
    paint();
  }).observe(document.documentElement, { attributeFilter: ['class'] });
}
