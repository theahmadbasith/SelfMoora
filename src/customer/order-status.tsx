import type { ReactNode } from 'react';
import { cn, FORMAT_IDR } from '@/lib/utils';
import { placeOf, placeText } from '../../shared/place';
import { stepsFor } from '../../shared/tracking';

const TONE = {
  hijau:
    'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  kuning:
    'bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200',
  merah: 'bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300',
};

export function StatusPill({
  order,
  className,
}: {
  order: any;
  className?: string;
}) {
  const [tone, label]: [keyof typeof TONE, ReactNode] =
    order.status === 'lunas'
      ? ['hijau', 'Lunas']
      : order.status === 'batal'
        ? ['merah', 'Dibatalkan']
        : ['kuning', 'Belum dibayar'];
  return (
    <span
      className={cn(
        'inline-flex h-7 shrink-0 items-center rounded-full px-3 text-[13px] font-semibold',
        TONE[tone],
        className,
      )}
    >
      {label}
    </span>
  );
}

/** Tahap yang berlaku untuk pesanan ini, sesuai pengaturan outletnya. */
export const stepsOf = (order: any, store?: any) =>
  stepsFor({
    kitchen: store?.enableKitchen !== false,
    cooked: order?.needsKitchen !== false,
    pickup:
      store?.deliveryMode === 'ambil' || !placeOf(order?.tableNumber).table,
  });

/** Pesan pembuka di WhatsApp saat pelanggan mengirim bukti bayar. */
export function proofMessage(order: any): string {
  const items = (order.items ?? [])
    .map(
      (item: any) =>
        `- ${item.product_name} x${item.quantity} (${FORMAT_IDR(item.subtotal)})`,
    )
    .join('\n');
  return [
    'Halo, saya ingin mengirim bukti pembayaran.',
    '',
    `*Pemesan:* ${order.customer_name}`,
    `*Nomor antrian:* ${order.queue_number ?? '-'}`,
    `*Tempat:* ${placeText(order.table_number)}`,
    `*No. pesanan:* ${order.receipt_number}`,
    '',
    items,
    '',
    `*Total tagihan:* ${FORMAT_IDR(order.total)}`,
    `*Metode:* ${order.payment_method_name}`,
  ].join('\n');
}
