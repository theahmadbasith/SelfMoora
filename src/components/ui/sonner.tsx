import { Toaster as Sonner } from 'sonner';

/** Pemberitahuan singkat di atas layar. */
export const Toaster = () => (
  <Sonner
    position="top-center"
    visibleToasts={2}
    duration={2500}
    offset="calc(env(safe-area-inset-top) + 12px)"
    toastOptions={{
      unstyled: true,
      classNames: {
        toast:
          'mx-auto flex w-fit max-w-[min(100%,24rem)] items-center gap-2.5 rounded-2xl bg-slate-900 px-4 py-3 font-sans text-[15px] font-medium leading-snug text-white shadow-xl dark:bg-white dark:text-slate-900',
        icon: 'shrink-0',
        description: 'text-sm opacity-80',
      },
    }}
  />
);
