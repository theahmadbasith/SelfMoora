import {
  forwardRef,
  useImperativeHandle,
  useRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SheetHandle, useGhostExit, useSheetDrag } from './modal-motion';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  note?: ReactNode;
  children: ReactNode;
  /** Tombol utama. Selalu terlihat walau isinya panjang. */
  footer?: ReactNode;
  /** Jendela tidak bisa ditutup, misalnya saat data pemesan wajib diisi. */
  locked?: boolean;
  className?: string;
}

const Veil = forwardRef<HTMLDivElement>((props, ref) => {
  const node = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => node.current!);
  useGhostExit(node, 'overlay');
  return (
    <DialogPrimitive.Overlay
      ref={node}
      className="fixed inset-0 z-[100] bg-slate-950/55 duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
      {...props}
    />
  );
});
Veil.displayName = 'Veil';

/** Di layar lebar jendela ditengahkan dengan margin, karena animasi masuk menulis ulang transform. */
const Frame = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    locked?: boolean;
  }
>(({ locked, className, ...props }, ref) => {
  const node = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => node.current!);
  useSheetDrag(node, !locked);
  useGhostExit(node);
  return (
    <DialogPrimitive.Content
      ref={node}
      tabIndex={-1}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        node.current?.focus({ preventScroll: true });
      }}
      className={cn(
        'fixed inset-x-0 bottom-0 z-[101] mx-auto flex max-h-[calc(100dvh-env(safe-area-inset-top)-1.5rem)] w-full max-w-lg flex-col overflow-hidden rounded-t-[1.75rem] bg-white text-slate-900 shadow-2xl outline-none duration-300 dark:bg-slate-900 dark:text-white',
        'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom',
        'sm:inset-y-0 sm:my-auto sm:h-fit sm:max-h-[86dvh] sm:rounded-[1.75rem] sm:data-[state=closed]:fade-out-0 sm:data-[state=open]:fade-in-0 sm:data-[state=closed]:slide-out-to-bottom-4 sm:data-[state=open]:slide-in-from-bottom-4',
        className,
      )}
      {...props}
    />
  );
});
Frame.displayName = 'Frame';

/**
 * Lembar dari bawah di ponsel, jendela di tengah pada layar lebar.
 * Fokus awal ada di jendelanya, bukan di isian, supaya papan ketik tidak langsung muncul.
 */
export function Sheet({
  open,
  onClose,
  title,
  note,
  children,
  footer,
  locked,
  className,
}: Props) {
  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(on) => {
        if (!on && !locked) onClose();
      }}
    >
      <DialogPrimitive.Portal>
        <Veil />
        <Frame
          locked={locked}
          {...(note ? {} : { 'aria-describedby': undefined })}
          className={className}
        >
          <SheetHandle />
          <div className="flex shrink-0 items-start gap-3 px-5 pb-3 pt-1 sm:pt-5">
            <div className="min-w-0 flex-1">
              <DialogPrimitive.Title className="text-lg font-bold leading-snug">
                {title}
              </DialogPrimitive.Title>
              {note && (
                <DialogPrimitive.Description className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                  {note}
                </DialogPrimitive.Description>
              )}
            </div>
            {!locked && (
              <DialogPrimitive.Close
                aria-label="Tutup"
                className="-mr-1.5 -mt-1 grid size-11 shrink-0 place-items-center rounded-full text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X size={20} />
              </DialogPrimitive.Close>
            )}
          </div>
          <div
            className={cn(
              'min-h-0 flex-auto overflow-y-auto overscroll-contain px-5',
              footer
                ? 'pb-4'
                : 'pb-[calc(1.25rem+env(safe-area-inset-bottom))]',
            )}
          >
            {children}
          </div>
          {footer && (
            <div className="shrink-0 border-t border-slate-100 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 dark:border-slate-800">
              {footer}
            </div>
          )}
        </Frame>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

interface ConfirmProps {
  title: string;
  note: string;
  action: string;
  back?: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** Pertanyaan sebelum tindakan yang tidak bisa dibatalkan. */
export function ConfirmSheet({
  title,
  note,
  action,
  back = 'Kembali',
  busy,
  onConfirm,
  onClose,
}: ConfirmProps) {
  return (
    <Sheet
      open
      onClose={onClose}
      title={title}
      note={note}
      className="max-w-md"
      footer={
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className={BUTTON.quiet} onClick={onClose}>
            {back}
          </button>
          <button
            type="button"
            disabled={busy}
            className={BUTTON.danger}
            onClick={onConfirm}
          >
            {action}
          </button>
        </div>
      }
    >
      {null}
    </Sheet>
  );
}

const BASE =
  'whitespace-nowrap flex h-[3.25rem] w-full items-center justify-center gap-2 rounded-2xl px-4 text-[15px] font-bold transition-[background-color,transform] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50';
export const BUTTON = {
  main: `${BASE} bg-primary text-white hover:brightness-90`,
  quiet: `${BASE} bg-slate-100 text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700`,
  danger: `${BASE} bg-red-600 text-white hover:bg-red-700`,
};
