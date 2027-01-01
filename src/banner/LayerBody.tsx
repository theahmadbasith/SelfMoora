import { memo, useId, type CSSProperties } from 'react';
import { cldUrl } from '@/lib/cld';
import { effectCss, filterCss, paintCss, shadowCss } from './css';
import { fontFamily } from './fonts';
import { iconOf } from './icons';
import type {
  ButtonLayer,
  IconLayer,
  ImageLayer,
  Layer,
  Paint,
  ShapeLayer,
  TextLayer,
} from './model';
import { maskOf, shapeOf } from './shapes';
import { cleanHtml } from './text';

/** Gaya huruf lapisan teks. Editor memakai gaya yang sama saat tulisannya diubah langsung di kanvas. */
export function textStyle(layer: TextLayer): CSSProperties {
  return {
    fontFamily: fontFamily(layer.font),
    fontSize: `${layer.size}cqw`,
    fontWeight: layer.weight,
    fontStyle: layer.italic ? 'italic' : undefined,
    textDecoration: layer.underline ? 'underline' : undefined,
    textTransform: layer.upper ? 'uppercase' : undefined,
    textAlign: layer.align,
    letterSpacing: layer.spacing ? `${layer.spacing / 100}em` : undefined,
    lineHeight: layer.leading,
    overflowWrap: 'break-word',
  };
}
export function inkStyle(layer: TextLayer): CSSProperties {
  const effect = effectCss(layer);
  if (layer.fill.type === 'solid')
    return { color: layer.fill.color, ...effect };
  // Gradasi dipotong mengikuti huruf, jadi latar sorotan tidak bisa dipakai bersamaan.
  return layer.effect === 'sorot'
    ? { color: layer.fill.stops[0].color, ...effect }
    : {
        backgroundImage: paintCss(layer.fill),
        backgroundClip: 'text',
        WebkitBackgroundClip: 'text',
        color: 'transparent',
        ...effect,
      };
}

function Text({ layer }: { layer: TextLayer }) {
  return (
    <div style={textStyle(layer)}>
      <span
        style={inkStyle(layer)}
        dangerouslySetInnerHTML={{ __html: cleanHtml(layer.html) }}
      />
    </div>
  );
}

function Picture({ layer }: { layer: ImageLayer }) {
  const clipPath = maskOf(layer.mask);
  const round = layer.mask === 'kotak' ? `${layer.radius}cqw` : undefined;
  const turn = [
    layer.flipX && 'scaleX(-1)',
    layer.flipY && 'scaleY(-1)',
    layer.zoom > 100 && `scale(${layer.zoom / 100})`,
  ]
    .filter(Boolean)
    .join(' ');
  const image = (
    <div
      className="size-full overflow-hidden"
      style={{ clipPath, borderRadius: round }}
    >
      <img
        src={
          layer.url.startsWith('data:')
            ? layer.url
            : cldUrl(layer.url, { w: 900, crop: 'fit' })
        }
        alt=""
        draggable={false}
        decoding="async"
        crossOrigin="anonymous"
        className="size-full max-w-none"
        style={{
          objectFit: layer.fit,
          objectPosition: `${layer.focusX}% ${layer.focusY}%`,
          transform: turn || undefined,
          transformOrigin: `${layer.focusX}% ${layer.focusY}%`,
          filter: filterCss(layer.filter),
        }}
      />
    </div>
  );
  // Bingkai digambar sebagai bentuk yang sama di belakang foto, karena clip-path memotong border.
  return (
    <div
      className="relative"
      style={{ height: `${layer.h}cqw`, filter: shadowCss(layer.shadow) }}
    >
      {layer.stroke.width > 0 && (
        <div
          className="absolute"
          style={{
            inset: `${-layer.stroke.width}cqw`,
            background: layer.stroke.color,
            clipPath,
            borderRadius: round && `${layer.radius + layer.stroke.width}cqw`,
          }}
        />
      )}
      <div className="relative size-full">{image}</div>
    </div>
  );
}

function Gradient({
  id,
  paint,
}: {
  id: string;
  paint: Exclude<Paint, { type: 'solid' }>;
}) {
  const stops = [...paint.stops]
    .sort((a, b) => a.at - b.at)
    .map((stop, index) => (
      <stop key={index} offset={`${stop.at}%`} stopColor={stop.color} />
    ));
  if (paint.type === 'radial')
    return <radialGradient id={id}>{stops}</radialGradient>;
  // Arah CSS dihitung dari atas, arah SVG dari kiri.
  const angle = ((paint.angle - 90) * Math.PI) / 180;
  const [x, y] = [Math.cos(angle) / 2, Math.sin(angle) / 2];
  return (
    <linearGradient id={id} x1={0.5 - x} y1={0.5 - y} x2={0.5 + x} y2={0.5 + y}>
      {stops}
    </linearGradient>
  );
}

function Form({ layer }: { layer: ShapeLayer }) {
  const id = useId().replace(/:/g, '');
  const shape = shapeOf(layer.shape);
  const look: CSSProperties = {
    height: `${layer.h}cqw`,
    filter: shadowCss(layer.shadow),
    transform:
      layer.flipX || layer.flipY
        ? `scale(${layer.flipX ? -1 : 1}, ${layer.flipY ? -1 : 1})`
        : undefined,
  };
  const dash = layer.stroke.dash
    ? `${layer.stroke.width * 2.5}cqw ${layer.stroke.width * 2}cqw`
    : undefined;
  if (shape.id === 'kotak') {
    return (
      <div
        style={{
          ...look,
          background: paintCss(layer.fill),
          borderRadius: `${layer.radius}cqw`,
          border: layer.stroke.width
            ? `${layer.stroke.width}cqw ${layer.stroke.dash ? 'dashed' : 'solid'} ${layer.stroke.color}`
            : undefined,
        }}
      />
    );
  }
  const paint = layer.fill.type === 'solid' ? layer.fill.color : `url(#${id})`;
  const width = shape.line
    ? Math.max(0.15, layer.stroke.width)
    : layer.stroke.width;
  return (
    <svg
      viewBox={`0 0 ${shape.box ?? 100} ${shape.box ?? 100}`}
      preserveAspectRatio="none"
      className="block w-full overflow-visible"
      style={look}
      aria-hidden="true"
    >
      {layer.fill.type !== 'solid' && (
        <defs>
          <Gradient id={id} paint={layer.fill} />
        </defs>
      )}
      <path
        d={shape.path}
        fill={shape.line ? 'none' : paint}
        fillRule="evenodd"
        stroke={
          shape.line ? paint : layer.stroke.width ? layer.stroke.color : 'none'
        }
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        style={{ strokeWidth: `${width}cqw`, strokeDasharray: dash }}
      />
    </svg>
  );
}

function Symbol({ layer }: { layer: IconLayer }) {
  const Icon = iconOf(layer.icon);
  return Icon ? (
    <Icon
      aria-hidden="true"
      className="block h-auto w-full"
      strokeWidth={layer.thickness}
      style={{
        color: layer.color,
        fill: layer.filled ? layer.color : 'none',
        filter: shadowCss(layer.shadow),
      }}
    />
  ) : null;
}

export function buttonStyle(layer: ButtonLayer): CSSProperties {
  return {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: `${layer.size * 0.35}cqw`,
    fontFamily: fontFamily(layer.font),
    fontSize: `${layer.size}cqw`,
    fontWeight: layer.weight,
    lineHeight: 1.25,
    color: layer.color,
    background: paintCss(layer.fill),
    borderRadius: `${layer.radius}cqw`,
    padding: `${layer.padY}cqw ${layer.padX}cqw`,
    whiteSpace: 'nowrap',
    filter: shadowCss(layer.shadow),
    boxShadow: layer.stroke.width
      ? `inset 0 0 0 ${layer.stroke.width}cqw ${layer.stroke.color}`
      : undefined,
  };
}
function Button({
  layer,
  onPress,
}: {
  layer: ButtonLayer;
  onPress?: () => void;
}) {
  const Icon = iconOf(layer.icon);
  const inside = (
    <>
      {Icon && (
        <Icon
          aria-hidden="true"
          style={{
            width: `${layer.size * 1.15}cqw`,
            height: `${layer.size * 1.15}cqw`,
          }}
        />
      )}
      {layer.text}
    </>
  );
  return onPress ? (
    <button
      type="button"
      onClick={onPress}
      className="relative before:absolute before:-inset-3 before:content-['']"
      style={buttonStyle(layer)}
    >
      {inside}
    </button>
  ) : (
    <span style={buttonStyle(layer)}>{inside}</span>
  );
}

/** Isi satu lapisan, tanpa posisi dan putarannya. */
const LayerBody = memo(function LayerBody({
  layer,
  onPress,
}: {
  layer: Layer;
  onPress?: () => void;
}) {
  switch (layer.kind) {
    case 'teks':
      return <Text layer={layer} />;
    case 'gambar':
      return <Picture layer={layer} />;
    case 'bentuk':
      return <Form layer={layer} />;
    case 'ikon':
      return <Symbol layer={layer} />;
    case 'tombol':
      return <Button layer={layer} onPress={onPress} />;
  }
});
export default LayerBody;
