import type { CSSProperties, PointerEvent } from 'react';
import { cleanHtml, gradientOf, type BannerDesign, type Filter, type TextPart } from '@/domain/banner';
import { cldUrl } from '@/lib/cld';
import { cn } from '@/lib/utils';

// Ukuran memakai cqw (lebar banner), jadi hasilnya sama di HP, tablet, dan pratinjau editor.
const HEADING: Record<string, CSSProperties> = {
  glass: { background: 'rgb(255 255 255 / .22)', color: '#fff' },
  'solid-white': { background: '#fff', color: '#0f172a' },
  'solid-dark': { background: '#09090b', color: '#fff' },
  'outline-white': { border: '.2cqw solid #fff', color: '#fff' },
  neon: { background: 'rgb(34 211 238 / .15)', border: '.15cqw solid #22d3ee', color: '#a5f3fc' },
  retro: { background: '#fbbf24', border: '.2cqw solid #09090b', boxShadow: '.3cqw .3cqw 0 #09090b', color: '#09090b' },
};
const BUTTON: Record<string, CSSProperties> = {
  solid: { background: '#fff', color: '#0f172a' },
  outline: { border: '.2cqw solid #fff', color: '#fff' },
  glass: { background: 'rgb(255 255 255 / .22)', color: '#fff' },
  'soft-dark': { background: 'rgb(0 0 0 / .5)', color: '#fff' },
  neon: { background: '#0e7490', color: '#fff' },
  retro: { background: '#eab308', border: '.25cqw solid #09090b', boxShadow: '.3cqw .3cqw 0 #09090b', color: '#09090b' },
};
const filterOf = (f: Filter) => `brightness(${f.brightness}%) contrast(${f.contrast}%) saturate(${f.saturate}%) blur(${f.blur}px)`;
const shadeOf = ({ color, opacityLeft, opacityRight, angle }: BannerDesign['shade']) => {
  // Hex delapan digit dipakai karena HP lama belum mengenal color-mix.
  const mix = (strength: number) => (/^#[0-9a-f]{6}$/i.test(color) ? color + Math.round(strength * 2.55).toString(16).padStart(2, '0') : color);
  return `linear-gradient(${angle}deg, ${mix(opacityLeft)}, ${mix(opacityRight)})`;
};

interface Props {
  design: BannerDesign;
  className?: string;
  onButton?: () => void;
  /** Mode editor: lapisan bisa dipilih dan digeser. `size` berarti pegangan ukuran yang ditarik. */
  edit?: { selected: string | null; onDown: (e: PointerEvent, layer: string, size: boolean) => void };
}

export default function BannerView({ design: d, className, onButton, edit }: Props) {
  const grab = (layer: string) => (edit ? { onPointerDown: (e: PointerEvent) => edit.onDown(e, layer, false), 'data-layer': layer } : {});
  const frame = (layer: string) => edit?.selected === layer && (
    <span className="pointer-events-none absolute -inset-1 rounded border-2 border-sky-400 shadow-[0_0_0_1px_#fff]">{layer !== 'button' && <span aria-hidden="true" onPointerDown={e => edit.onDown(e, layer, true)} className="pointer-events-auto absolute -bottom-3.5 -right-3.5 size-7 touch-none cursor-nwse-resize rounded-full border-2 border-white bg-sky-500 shadow" />}</span>
  );
  const text = (part: TextPart, html: string, look: string, style?: CSSProperties) => {
    const at = d.places[part];
    return html && <div {...grab(part)} className={cn('absolute z-20', edit && 'cursor-grab touch-none')} style={{ left: `${at.x}%`, top: `${at.y}%`, width: `${at.w}%`, transform: 'translateY(-50%)' }}><div className={look} style={style} dangerouslySetInnerHTML={{ __html: cleanHtml(html) }} />{frame(part)}</div>;
  };
  const button = d.places.button;
  const label = d.buttonText.trim();
  const buttonLook = { className: 'promo-btn block whitespace-nowrap rounded-[.8cqw] px-[2.5cqw] py-[1cqw] text-[2.5cqw] font-bold leading-tight', style: BUTTON[d.badgeStyle] ?? BUTTON.solid };
  return (
    <div className={cn('relative aspect-[21/9] w-full select-none overflow-hidden bg-slate-800 text-white', className)} style={{ containerType: 'inline-size', background: d.bgType === 'solid' ? d.bgColor : d.bgType === 'gradient' ? gradientOf(d) : undefined }}>
      {d.bgType === 'image' && d.imageUrl && <img src={cldUrl(d.imageUrl, { w: 1400, crop: 'fit' })} alt="" draggable={false} decoding="async" className="absolute inset-0 size-full object-cover" style={{ filter: filterOf(d.bgFilter) }} />}
      {d.bgType === 'image' && d.shade.enabled && <div className="absolute inset-0" style={{ background: shadeOf(d.shade) }} />}
      {d.stickers.map(s => (
        <div key={s.id} {...grab(s.id)} className={cn('absolute z-10', edit ? 'cursor-grab touch-none' : 'pointer-events-none')} style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.scale * 20}%`, transform: `translate(-50%, -50%) rotate(${s.rotate}deg)` }}>
          <img src={cldUrl(s.imageUrl, { w: 700, crop: 'fit' })} alt="" draggable={false} decoding="async" className="h-auto w-full drop-shadow-xl" style={{ transform: s.flipX ? 'scaleX(-1)' : undefined, borderRadius: `${s.borderRadius}%`, filter: filterOf(s.filter) }} />{frame(s.id)}
        </div>
      ))}
      {text('heading', d.heading, 'promo-heading inline-block rounded-[.6cqw] px-[1.5cqw] py-[.5cqw] text-[2.2cqw] font-semibold leading-tight', HEADING[d.headingStyle] ?? HEADING.glass)}
      {text('title', d.title, 'promo-title line-clamp-2 text-[4.8cqw] font-extrabold leading-[1.15] [text-shadow:0_.2cqw_.6cqw_rgb(0_0_0/.35)]')}
      {text('desc', d.description, 'promo-desc line-clamp-3 text-[2.7cqw] font-medium leading-[1.3] [text-shadow:0_.1cqw_.4cqw_rgb(0_0_0/.4)]')}
      {label && <div {...grab('button')} className={cn('absolute z-20', edit && 'cursor-grab touch-none')} style={{ left: `${button.x}%`, top: `${button.y}%`, transform: 'translateY(-50%)' }}>{onButton ? <button type="button" onClick={onButton} {...buttonLook}>{label}</button> : <span {...buttonLook}>{label}</span>}{frame('button')}</div>}
    </div>
  );
}
