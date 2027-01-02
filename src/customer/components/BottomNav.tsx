import { Coffee, Home, ReceiptText, UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';

const ITEMS = [
  { id: 'landing', icon: Home, label: 'Beranda' },
  { id: 'menu', icon: Coffee, label: 'Menu' },
  { id: 'tracking', icon: ReceiptText, label: 'Pesanan' },
  { id: 'others', icon: UserRound, label: 'Profil' },
];

/** Navigasi utama. Di ponsel menempel di bawah, di layar lebar melayang di tengah. */
export default function BottomNav({
  currentView,
  setView,
}: {
  currentView: string;
  setView: (view: string) => void;
}) {
  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200/80 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg dark:border-slate-800 dark:bg-slate-950/95 md:inset-x-auto md:bottom-4 md:left-1/2 md:w-[26rem] md:-translate-x-1/2 md:rounded-3xl md:border md:pb-0 md:shadow-xl"
    >
      <ul className="mx-auto grid h-16 max-w-lg grid-cols-4 px-2">
        {ITEMS.map(({ id, icon: Icon, label }) => {
          const active = currentView === id;
          return (
            <li key={id}>
              <button
                type="button"
                aria-label={label}
                aria-current={active ? 'page' : undefined}
                onClick={() => setView(id)}
                className={cn(
                  'flex size-full flex-col items-center justify-center gap-0.5 text-xs font-semibold',
                  active
                    ? 'text-primary'
                    : 'text-slate-600 dark:text-slate-400',
                )}
              >
                <span
                  className={cn(
                    'grid h-8 w-14 place-items-center rounded-full transition-colors',
                    active && 'bg-primary/10',
                  )}
                >
                  <Icon size={21} strokeWidth={active ? 2.4 : 2} />
                </span>
                {label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
