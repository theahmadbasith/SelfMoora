import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { cldUrl } from '@/lib/cld';
import { cn } from '@/lib/utils';
import './banner.css';
import { filterCss, paintCss, patternCss } from './css';
import LayerBody from './LayerBody';
import {
  heightOf,
  type Background,
  type BannerDesign,
  type Layer,
  type Target,
} from './model';

/** Letak lapisan di kanvas. Dipakai pratinjau, editor, dan web pelanggan. */
export const layerStyle = (layer: Layer): CSSProperties => ({
  left: `${layer.x}%`,
  top: `${layer.y}%`,
  width: `${layer.w}cqw`,
  opacity: layer.opacity / 100,
  transform: `translate(-50%, -50%) rotate(${layer.rotate}deg)`,
});

export function Backdrop({ background: b }: { background: Background }) {
  const pattern = patternCss(b.pattern);
  return (
    <>
      {b.type === 'foto' && b.url && (
        <img
          src={
            b.url.startsWith('data:')
              ? b.url
              : cldUrl(b.url, { w: 1400, crop: 'fit' })
          }
          alt=""
          draggable={false}
          decoding="async"
          crossOrigin="anonymous"
          className="absolute inset-0 size-full max-w-none object-cover"
          style={{
            objectPosition: `${b.focusX}% ${b.focusY}%`,
            transform: b.zoom > 100 ? `scale(${b.zoom / 100})` : undefined,
            transformOrigin: `${b.focusX}% ${b.focusY}%`,
            filter: filterCss(b.filter),
          }}
        />
      )}
      {b.type === 'foto' && b.overlay.on && (
        <div
          className="absolute inset-0"
          style={{ background: paintCss(b.overlay.paint) }}
        />
      )}
      {pattern && <div className="absolute inset-0" style={pattern} />}
    </>
  );
}

export function Canvas({
  design,
  className,
  children,
  ...rest
}: {
  design: BannerDesign;
  className?: string;
  children: ReactNode;
} & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...rest}
      className={cn('relative w-full select-none overflow-hidden', className)}
      style={{
        containerType: 'inline-size',
        aspectRatio: `1 / ${heightOf(design.ratio)}`,
        background: paintCss(design.background.paint),
      }}
    >
      <Backdrop background={design.background} />
      {children}
    </div>
  );
}

interface Props {
  design: BannerDesign;
  className?: string;
  /** Tombol banner bisa ditekan. Tanpa ini banner hanya gambar. */
  onOpen?: (target: Target) => void;
  /** Lapisan bergerak masuk saat banner pertama kali terlihat. */
  animate?: boolean;
}

export default function BannerView({
  design,
  className,
  onOpen,
  animate,
}: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(!animate);
  useEffect(() => {
    if (!animate || !box.current) return;
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          watcher.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    watcher.observe(box.current);
    return () => watcher.disconnect();
  }, [animate]);
  return (
    <div ref={box}>
      <Canvas design={design} className={cn(className, !seen && 'banner-wait')}>
        {design.layers
          .filter((layer) => !layer.hidden)
          .map((layer, index) => (
            <div
              key={layer.id}
              className={cn(
                'absolute',
                layer.kind !== 'tombol' && 'pointer-events-none',
              )}
              style={layerStyle(layer)}
            >
              <div
                className={
                  animate && layer.motion !== 'tanpa'
                    ? 'banner-motion'
                    : undefined
                }
                data-motion={layer.motion}
                style={
                  animate
                    ? { animationDelay: `${Math.min(index * 0.09, 0.9)}s` }
                    : undefined
                }
              >
                <LayerBody
                  layer={layer}
                  onPress={
                    onOpen && layer.kind === 'tombol'
                      ? () => onOpen(layer.target)
                      : undefined
                  }
                />
              </div>
            </div>
          ))}
      </Canvas>
    </div>
  );
}
