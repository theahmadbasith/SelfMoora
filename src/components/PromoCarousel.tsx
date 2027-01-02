import { useEffect, useMemo, useRef, useState } from 'react';
import BannerView from '@/banner/BannerView';
import { heightOf, type Target } from '@/banner/model';
import { readBanner } from '@/banner/read';
import type { Banner } from '@/hooks/db-hooks';
import { cn } from '@/lib/utils';

const EVERY = 6000;

/** Banner promo di halaman depan. Di ponsel satu per layar dan berganti sendiri, di layar lebar berjajar. */
export default function PromoCarousel({
  banners,
  onOpen,
}: {
  banners: Banner[];
  onOpen: (target: Target) => void;
}) {
  const track = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);
  const touched = useRef(false);
  const designs = useMemo(
    () =>
      banners.map((banner) => ({
        id: String(banner.id),
        design: readBanner(banner),
      })),
    [banners],
  );
  const step = () => {
    const first = track.current?.firstElementChild as HTMLElement | null;
    return first ? first.offsetWidth + 12 : 1;
  };
  const show = (index: number) =>
    track.current?.scrollTo({ left: index * step(), behavior: 'smooth' });

  useEffect(() => {
    if (
      designs.length < 2 ||
      window.matchMedia('(min-width: 768px), (prefers-reduced-motion: reduce)')
        .matches
    )
      return;
    const timer = setInterval(() => {
      // Berhenti berganti setelah pelanggan menggeser sendiri, atau saat banner tidak terlihat.
      const box = track.current?.getBoundingClientRect();
      if (touched.current || document.hidden || !box || box.bottom < 0) return;
      show(
        (Math.round(track.current!.scrollLeft / step()) + 1) % designs.length,
      );
    }, EVERY);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sengaja hanya saat kunci ini berubah
  }, [designs.length]);

  if (!designs.length) return null;
  // Tinggi baris mengikuti banner paling tinggi; yang lain berada di tengah.
  const alone = designs.length === 1;
  return (
    <section aria-label="Promo">
      <ul
        ref={track}
        onPointerDown={() => {
          touched.current = true;
        }}
        onScroll={(event) =>
          setActive(Math.round(event.currentTarget.scrollLeft / step()))
        }
        className="custom-scrollbar-hide -mx-6 flex snap-x snap-mandatory items-center gap-3 overflow-x-auto px-6"
        style={{ scrollbarWidth: 'none', scrollPaddingInline: '1.5rem' }}
      >
        {designs.map(({ id, design }) => (
          <li
            key={id}
            aria-label={design.name || 'Promo'}
            className={cn(
              'w-full shrink-0 snap-center',
              alone
                ? 'md:max-w-2xl'
                : heightOf(design.ratio) > 0.7
                  ? 'md:w-80'
                  : 'md:w-[30rem]',
            )}
          >
            <BannerView
              animate
              design={design}
              className="rounded-2xl"
              onOpen={onOpen}
            />
          </li>
        ))}
      </ul>
      {!alone && (
        <div className="mt-2 flex justify-center md:hidden">
          {designs.map(({ id }, index) => (
            <button
              key={id}
              type="button"
              aria-label={`Promo ${index + 1}`}
              aria-current={index === active}
              onClick={() => {
                touched.current = true;
                show(index);
              }}
              className="grid h-8 min-w-6 place-items-center"
            >
              <span
                className={cn(
                  'h-1.5 rounded-full transition-all',
                  index === active
                    ? 'w-4 bg-primary'
                    : 'w-1.5 bg-slate-300 dark:bg-slate-700',
                )}
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
