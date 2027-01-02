import { useEffect, useLayoutEffect, type RefObject } from 'react';

const PHONE = '(max-width: 639px)';
const CALM = '(prefers-reduced-motion: reduce)';
const matches = (query: string): boolean =>
  typeof window !== 'undefined' && !!window.matchMedia?.(query).matches;

/** Jarak geser yang cukup untuk menutup, atau kecepatan jentikan dalam piksel per milidetik. */
export const CLOSE_DISTANCE = 110;
export const CLOSE_SPEED = 0.55;

/** Memutuskan apakah lembar ditutup saat jari dilepas. Lembar pendek cukup digeser sepertiganya. */
export function shouldClose(
  distance: number,
  ms: number,
  height: number,
): boolean {
  if (distance <= 12) return false;
  const speed = distance / Math.max(ms, 1);
  return distance > Math.min(CLOSE_DISTANCE, height / 3) || speed > CLOSE_SPEED;
}

/** Garis kecil di atas lembar ponsel: tanda bahwa lembarnya bisa digeser turun. */
export const SheetHandle = () => (
  <div
    aria-hidden="true"
    data-sheet-handle=""
    className="flex h-5 shrink-0 touch-none items-center justify-center sm:hidden"
  >
    <span className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-600" />
  </div>
);

const INTERACTIVE =
  'button, a, input, textarea, select, [role="tab"], [role="slider"], [contenteditable="true"]';
/** Tinggi daerah kepala modal yang ikut bisa digeser, dihitung dari tepi atasnya. */
const GRIP = 68;

/**
 * Menutup lembar ponsel dengan menggesernya turun. Yang dijalankan tetap tombol Escape, sehingga modal yang sedang
 * menyimpan atau tidak boleh ditutup menolaknya dengan aturan yang sama lalu kembali ke tempatnya.
 */
export function useSheetDrag(frame: RefObject<HTMLElement>, enabled = true) {
  useEffect(() => {
    const node = frame.current;
    if (!node || !enabled) return;
    let from: { x: number; y: number; at: number; moving: boolean } | null =
      null;
    const settle = () => {
      node.style.transition = 'transform 220ms cubic-bezier(0.2, 0.9, 0.3, 1)';
      node.style.transform = '';
    };
    const start = (event: TouchEvent) => {
      from = null;
      if (event.touches.length !== 1 || !matches(PHONE)) return;
      const target = event.target as Element;
      const { clientX: x, clientY: y } = event.touches[0];
      const handle = target.closest('[data-sheet-handle]');
      const head =
        y - node.getBoundingClientRect().top < GRIP &&
        !target.closest(INTERACTIVE);
      if (handle || head) from = { x, y, at: event.timeStamp, moving: false };
    };
    const move = (event: TouchEvent) => {
      if (!from) return;
      const dx = event.touches[0].clientX - from.x;
      const dy = event.touches[0].clientY - from.y;
      if (!from.moving) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
          from = null;
          return;
        }
        if (dy < 6) return;
        from.moving = true;
        node.style.transition = 'none';
      }
      event.preventDefault();
      node.style.transform = `translateY(${Math.max(0, dy)}px)`;
    };
    const end = (event: TouchEvent) => {
      const began = from;
      from = null;
      if (!began?.moving) return;
      const dy = event.changedTouches[0].clientY - began.y;
      if (
        event.type === 'touchcancel' ||
        !shouldClose(dy, event.timeStamp - began.at, node.offsetHeight)
      )
        return settle();
      node.style.transition = 'transform 180ms ease-in';
      node.style.transform = `translateY(${node.offsetHeight + 40}px)`;
      setTimeout(() => {
        // Animasi keluar bawaan dimatikan: lembarnya sudah di luar layar.
        node.style.animation = 'none';
        node.dataset.dragged = '';
        document.dispatchEvent(
          new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
          }),
        );
        setTimeout(() => {
          if (!node.isConnected || node.dataset.state === 'closed') return;
          delete node.dataset.dragged;
          node.style.animation = 'none';
          settle();
        }, 60);
      }, 180);
    };
    node.addEventListener('touchstart', start, { passive: true });
    node.addEventListener('touchmove', move, { passive: false });
    node.addEventListener('touchend', end);
    node.addEventListener('touchcancel', end);
    return () => {
      node.removeEventListener('touchstart', start);
      node.removeEventListener('touchmove', move);
      node.removeEventListener('touchend', end);
      node.removeEventListener('touchcancel', end);
    };
  }, [frame, enabled]);
}

/**
 * Banyak modal dilepas dari halaman begitu selesai, sehingga animasi tutupnya tidak sempat diputar dan layarnya
 * tampak berkedip. Salinan diam dari tampilan terakhir diputar keluar sebagai gantinya.
 */
export function useGhostExit(
  frame: RefObject<HTMLElement>,
  kind: 'panel' | 'overlay' = 'panel',
) {
  useLayoutEffect(() => {
    const node = frame.current;
    return () => {
      if (
        !node?.isConnected ||
        node.dataset.state !== 'open' ||
        'dragged' in node.dataset ||
        typeof node.animate !== 'function' ||
        matches(CALM)
      )
        return;
      const ghost = node.cloneNode(true) as HTMLElement;
      ghost.removeAttribute('role');
      ghost.removeAttribute('data-state');
      ghost.setAttribute('aria-hidden', 'true');
      ghost.setAttribute('inert', '');
      ghost.dataset.ghost = '';
      ghost.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
      ghost.style.animation = 'none';
      ghost.style.pointerEvents = 'none';
      document.body.append(ghost);
      const before = node.querySelectorAll('*');
      ghost.querySelectorAll('*').forEach((el, index) => {
        if (before[index]?.scrollTop) el.scrollTop = before[index].scrollTop;
      });
      const away =
        kind === 'overlay'
          ? 'none'
          : matches(PHONE)
            ? 'translateY(100%)'
            : 'scale(0.96)';
      const remove = () => ghost.remove();
      ghost
        .animate(
          [
            { opacity: 1, transform: 'none' },
            {
              opacity: kind === 'panel' && matches(PHONE) ? 1 : 0,
              transform: away,
            },
          ],
          { duration: 170, easing: 'ease-in', fill: 'forwards' },
        )
        .finished.then(remove, remove);
    };
  }, [frame, kind]);
}
