import { useRef, useState } from 'react';
import type { Banner } from '@/hooks/db-hooks';
import { plainText, readBanner, safeLink } from '@/domain/banner';
import { cn } from '@/lib/utils';
import BannerView from './BannerView';

/** Banner promo di halaman depan. Di HP satu per layar, di desktop berjajar. */
export default function PromoCarousel({ banners, onMenu }: { banners: Banner[]; onMenu: () => void }) {
  const track = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);
  const step = () => { const first = track.current?.firstElementChild as HTMLElement | null; return first ? first.offsetWidth + 12 : 1; };
  const open = (link?: string) => { const url = safeLink(link); if (url) window.open(url, '_blank', 'noopener'); else onMenu(); };
  if (!banners.length) return null;
  return (
    <section aria-label="Promo">
      <ul ref={track} onScroll={e => setActive(Math.round(e.currentTarget.scrollLeft / step()))} className="custom-scrollbar-hide -mx-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-6" style={{ scrollbarWidth: 'none' }}>
        {banners.map((b, i) => <li key={String(b.id ?? i)} aria-label={plainText(b.title)} className={cn('w-full shrink-0 snap-center', banners.length > 1 ? 'md:w-[30rem]' : 'md:max-w-2xl')}><BannerView design={readBanner(b)} className="rounded-2xl" onButton={() => open(b.link)} /></li>)}
      </ul>
      {banners.length > 1 && <div className="mt-2 flex justify-center md:hidden">{banners.map((b, i) => <button key={String(b.id ?? i)} type="button" aria-label={`Promo ${i + 1}`} aria-current={i === active} onClick={() => track.current?.scrollTo({ left: i * step(), behavior: 'smooth' })} className="grid h-8 min-w-6 place-items-center"><span className={cn('h-1.5 rounded-full transition-all', i === active ? 'w-4 bg-blue-600' : 'w-1.5 bg-slate-300 dark:bg-slate-700')} /></button>)}</div>}
    </section>
  );
}
