import { CreditCard, LayoutGrid, QrCode, Smartphone } from 'lucide-react';
import { RpIcon } from '@/components/ui/RpIcon';
import { cn } from '@/lib/utils';

export interface PaymentMethod {
  id: string | number;
  name: string;
  category?: string;
  provider?: string;
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
  qrisString?: string;
  isActive?: boolean;
  sortOrder?: number;
}

/** Nama yang dikenali di dalam nama metode atau bank, beserta gambarnya. Urutannya berarti. */
const BRANDS: [string[], string][] = [
  [['bca'], 'bca'],
  [['bni'], 'bni'],
  [['bri'], 'bri'],
  [['mandiri'], 'mandiri'],
  [['seabank', 'sea bank'], 'seabank'],
  [['gopay', 'go pay'], 'gopay'],
  [['ovo'], 'ovo'],
  [['dana'], 'dana'],
  [['shopee'], 'shopeepay'],
  [['linkaja', 'link aja'], 'linkaja'],
];
const CATEGORY: Record<string, string> = {
  transfer: 'transfer',
  'e-wallet': 'ewallet',
  ewallet: 'ewallet',
  tunai: 'tunai',
  lainnya: 'lainnya',
};

export function logoOf(method?: PaymentMethod | null): string | null {
  if (!method) return null;
  const category = (method.category ?? '').toLowerCase();
  const key = (method.bankName || method.name || '').toLowerCase();
  if (category === 'qris' || key.includes('qris')) return '/ico/qris.svg';
  const brand = BRANDS.find(([words]) =>
    words.some((word) => key.includes(word)),
  );
  if (brand) return `/ico/${brand[1]}.svg`;
  if (CATEGORY[category]) return `/ico/${CATEGORY[category]}.svg`;
  return method.provider === 'midtrans' ? '/ico/midtrans.svg' : null;
}

const iconOf = (category?: string) => {
  switch (category?.toLowerCase()) {
    case 'tunai':
      return RpIcon;
    case 'qris':
      return QrCode;
    case 'e-wallet':
      return Smartphone;
    case 'transfer':
      return CreditCard;
    default:
      return LayoutGrid;
  }
};

/** Keterangan singkat cara kerja metode ini bagi pelanggan. */
export function howItWorks(method: PaymentMethod): string {
  if (method.category === 'tunai') return 'Bayar langsung di kasir';
  return !method.provider || method.provider === 'manual'
    ? 'Kirim bukti bayar lewat WhatsApp'
    : 'Langsung tercatat setelah dibayar';
}

/** Kotak logo. Latarnya selalu putih supaya logo tetap jelas di mode gelap. */
export function PaymentLogo({
  method,
  className,
}: {
  method: PaymentMethod;
  className?: string;
}) {
  const src = logoOf(method);
  const Icon = iconOf(method.category);
  return (
    <span
      className={cn(
        'grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-white p-1 text-slate-600',
        className,
      )}
    >
      {src ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          className="size-full object-contain"
        />
      ) : (
        <Icon size={22} />
      )}
    </span>
  );
}
