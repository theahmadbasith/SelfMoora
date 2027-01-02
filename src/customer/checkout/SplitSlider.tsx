import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { FORMAT_IDR } from '@/lib/utils';
import { changePortion } from '../../../shared/split';

/** Kepekatan tiap bagian. Warna dasarnya mengikuti tema toko. */
const SHADES = [1, 0.62, 0.84, 0.48, 0.74, 0.38];

interface Props {
  total: number;
  portions: number[];
  onChange: (portions: number[]) => void;
}

/** Batang tagihan dengan pegangan di antara dua orang. */
export default function SplitSlider({ total, portions, onChange }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const before = (index: number) =>
    portions.slice(0, index).reduce((sum, portion) => sum + portion, 0);

  const drag = (index: number, event: PointerEvent<HTMLElement>) => {
    if (
      !event.currentTarget.hasPointerCapture(event.pointerId) ||
      !track.current
    )
      return;
    const box = track.current.getBoundingClientRect();
    const at =
      Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * total;
    const pair = portions[index] + portions[index + 1];
    // Dibulatkan ke seratus rupiah supaya angkanya enak dibaca. Hanya dua orang yang bersebelahan yang berubah.
    const value = Math.max(
      0,
      Math.min(pair, Math.round((at - before(index)) / 100) * 100),
    );
    onChange(
      portions.map((portion, person) =>
        person === index
          ? value
          : person === index + 1
            ? pair - value
            : portion,
      ),
    );
  };
  const press = (index: number, event: KeyboardEvent) => {
    const step =
      event.key === 'ArrowRight' ? 1000 : event.key === 'ArrowLeft' ? -1000 : 0;
    if (!step) return;
    event.preventDefault();
    onChange(changePortion(portions, index, portions[index] + step));
  };

  return (
    <div>
      <div ref={track} className="relative h-12 touch-none select-none">
        <div
          aria-hidden="true"
          className="flex h-full gap-0.5 overflow-hidden rounded-2xl"
        >
          {portions.map((portion, index) => (
            <span
              key={index}
              className="grid h-full place-items-center overflow-hidden bg-primary text-sm font-bold text-white"
              style={{
                width: `${(portion / total) * 100}%`,
                opacity: SHADES[index],
              }}
            >
              {portion / total > 0.09 && index + 1}
            </span>
          ))}
        </div>
        {portions.slice(0, -1).map((portion, index) => (
          <button
            key={index}
            type="button"
            role="slider"
            aria-label={`Batas orang ke-${index + 1} dan ke-${index + 2}`}
            aria-valuemin={0}
            aria-valuemax={portion + portions[index + 1]}
            aria-valuenow={portion}
            aria-valuetext={FORMAT_IDR(portion)}
            onPointerDown={(event) =>
              event.currentTarget.setPointerCapture(event.pointerId)
            }
            onPointerMove={(event) => drag(index, event)}
            onKeyDown={(event) => press(index, event)}
            className="absolute inset-y-0 w-11 -translate-x-1/2 cursor-ew-resize touch-none"
            style={{ left: `${(before(index + 1) / total) * 100}%` }}
          >
            <span className="mx-auto block h-14 w-3.5 -translate-y-1 rounded-full border-2 border-slate-300 bg-white shadow-md dark:border-slate-500" />
          </button>
        ))}
      </div>
      <p className="mt-2 text-center text-sm text-slate-600 dark:text-slate-400">
        Geser batasnya atau ketik nominalnya.
      </p>
    </div>
  );
}
