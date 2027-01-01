/** Animasi logo di splash.svg selesai sekitar 3 detik setelah halaman dibuka. */
const ANIMATION_MS = 2_900;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Sisa waktu animasi pembuka. Menu dimuat bersamaan, jadi pelanggan tidak menunggu dua kali. */
export const splashLeft = () =>
  calm() ? 0 : Math.max(0, ANIMATION_MS - performance.now());
export function nameSplash(name?: string) {
  const text = document.querySelector('#boot p');
  if (text && name) text.textContent = name;
}
export function closeSplash() {
  const boot = document.getElementById('boot');
  if (!boot) return;
  boot.classList.add('tutup');
  setTimeout(() => boot.remove(), 300);
}
