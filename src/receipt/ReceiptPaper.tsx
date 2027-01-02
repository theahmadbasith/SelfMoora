import { forwardRef, type CSSProperties, type ReactNode } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import type { StoreSettings } from '@/hooks/db-hooks';
import { cn, FORMAT_IDR as rp } from '@/lib/utils';
import { placeText } from '../../shared/place';
import type { LineStyle, ReceiptConfig } from './config';

export const PAPER_PX = { '58mm': 280, '80mm': 400 } as const;
const FONTS = {
  monospace: 'ui-monospace, "Roboto Mono", Consolas, monospace',
  courier: '"Courier New", Courier, monospace',
  'sans-serif': 'Arial, Helvetica, sans-serif',
  'receipt-font': 'ui-monospace, "Roboto Mono", Consolas, monospace',
};
const LEADING = { tight: 1.2, normal: 1.35, relaxed: 1.55 };
const lineStyle = (s: LineStyle): CSSProperties => ({
  fontWeight: s.bold ? 700 : 400,
  fontStyle: s.italic ? 'italic' : 'normal',
  textDecoration: s.underline ? 'underline' : 'none',
});

/** Kertas thermal hanya hitam putih, jadi tidak ada abu-abu di sini. */
export const Paper = forwardRef<
  HTMLDivElement,
  {
    config: Pick<ReceiptConfig, 'font' | 'size' | 'lineHeight' | 'paper'>;
    children: ReactNode;
    className?: string;
  }
>(({ config, children, className }, ref) => (
  <div
    ref={ref}
    className={cn('mx-auto bg-white px-2 py-3 text-black', className)}
    style={{
      width: PAPER_PX[config.paper],
      fontFamily: FONTS[config.font],
      fontSize: config.size,
      lineHeight: LEADING[config.lineHeight],
      letterSpacing: config.font === 'receipt-font' ? '-0.04em' : undefined,
    }}
  >
    {children}
  </div>
));
Paper.displayName = 'Paper';
export const Rule = ({ solid }: { solid?: boolean }) => (
  <div
    className={cn('my-1.5 border-t border-black', !solid && 'border-dashed')}
  />
);
export const Row = ({
  label,
  value,
  bold,
}: {
  label: ReactNode;
  value: ReactNode;
  bold?: boolean;
}) => (
  <div
    className={cn(
      'flex justify-between gap-2',
      bold && 'text-[1.15em] font-bold',
    )}
  >
    <span className="min-w-0 break-words">{label}</span>
    <span className="shrink-0 text-right">{value}</span>
  </div>
);

interface Item {
  productName?: string;
  quantity: number;
  price: number;
  subtotal: number;
  discountAmount?: number;
  selectedVariants?: { optionName: string; price?: number }[];
  notes?: string | null;
}
interface Props {
  config: ReceiptConfig;
  store?: StoreSettings;
  order: any;
  items: Item[];
  methodName: string;
  className?: string;
}

export const ReceiptPaper = forwardRef<HTMLDivElement, Props>(
  ({ config: c, store, order, items, methodName, className }, ref) => {
    const { template: t } = c;
    const upper = t === 'minimarket';
    const oneLine = t === 'minimalis';
    const solid = t === 'minimalis';
    const paid = order.status === 'lunas';
    const fee =
      order.adminFee ??
      (order.taxAmount === undefined ? Number(order.taxAndService) || 0 : 0);
    const payments = order.payments?.length
      ? (order.payments as { methodName?: string; amount: number }[])
      : paid
        ? [{ methodName, amount: Number(order.paymentAmount) || order.total }]
        : [];
    const received = payments.reduce((n, p) => n + p.amount, 0);
    const address = store?.address;
    const phone = store?.phone;
    const date = new Date(order.date);
    const info: [string, ReactNode][] = [
      ['No', order.receiptNumber],
      [
        'Tanggal',
        date
          .toLocaleString('id-ID', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
          .replace(',', ''),
      ],
      ...(order.cashierName
        ? [['Kasir', order.cashierName] as [string, ReactNode]]
        : []),
      ...(order.customerName
        ? [['Nama', order.customerName] as [string, ReactNode]]
        : []),
      ['Pesanan', placeText(order.tableNumber)],
    ];
    const detail = (i: Item) =>
      [i.selectedVariants?.map((v) => v.optionName).join(', '), i.notes].filter(
        Boolean,
      ) as string[];

    return (
      <Paper
        ref={ref}
        config={c}
        className={cn(upper && 'uppercase', className)}
      >
        <header className={cn(!upper && 'text-center')}>
          {c.showLogo && store?.logo && (
            <img
              crossOrigin="anonymous"
              src={store.logo}
              alt=""
              className={cn(
                'mb-1.5 h-16 max-w-[70%] object-contain contrast-150 grayscale',
                !upper && 'mx-auto',
              )}
            />
          )}
          <p className="text-[1.35em] font-bold leading-tight">
            {store?.storeName || 'Moora'}
          </p>
          {store?.outletName && store.outletName !== store.storeName && (
            <p className="font-bold">{store.outletName}</p>
          )}
          {address && <p>{address}</p>}
          {phone && <p>{phone}</p>}
        </header>
        {order.queueNumber && (
          <>
            <Rule solid={solid} />
            <p className="text-center leading-tight">
              Nomor antrian
              <b className="block text-[2.6em] leading-none">
                {order.queueNumber}
              </b>
            </p>
          </>
        )}
        <Rule solid={solid} />
        <div>
          {info.map(([k, v]) => (
            <div key={k} className="flex gap-1">
              <span className="w-[5.2em] shrink-0">{k}</span>
              <span className="min-w-0 break-words">: {v}</span>
            </div>
          ))}
        </div>
        <Rule solid={solid} />
        <div className="space-y-1">
          {items.map((i, n) => (
            <div key={n}>
              {oneLine ? (
                <Row
                  label={`${i.quantity}x ${i.productName}`}
                  value={rp(i.subtotal + (i.discountAmount ?? 0))}
                />
              ) : t === 'classic' ? (
                <>
                  <Row
                    label={<b>{i.productName}</b>}
                    value={rp(i.subtotal + (i.discountAmount ?? 0))}
                  />
                  <p className="pl-2">
                    {i.quantity} x {rp(i.price)}
                  </p>
                </>
              ) : (
                <>
                  <p className={cn(t === 'fnb' && 'font-bold')}>
                    {i.productName}
                  </p>
                  <Row
                    label={`${i.quantity} x ${rp(i.price)}`}
                    value={rp(i.subtotal + (i.discountAmount ?? 0))}
                  />
                </>
              )}
              {i.selectedVariants?.some((v) => v.price)
                ? i.selectedVariants.map((v) => (
                    <p key={v.optionName} className="pl-2">
                      + {v.optionName}
                      {v.price ? ` ${rp(v.price)}` : ''}
                    </p>
                  ))
                : detail({ ...i, notes: null }).map((d) => (
                    <p key={d} className="pl-2">
                      + {d}
                    </p>
                  ))}
              {i.notes && <p className="pl-2">* {i.notes}</p>}
              {(i.discountAmount ?? 0) > 0 && (
                <Row label="  Potongan" value={`-${rp(i.discountAmount)}`} />
              )}
            </div>
          ))}
        </div>
        <Rule solid={solid} />
        <Row label="Subtotal" value={rp(order.subtotal)} />
        {order.discountAmount > 0 && (
          <Row
            label={
              order.voucherCode ? `Voucher ${order.voucherCode}` : 'Potongan'
            }
            value={`-${rp(order.discountAmount)}`}
          />
        )}
        {(order.taxAmount ?? 0) > 0 && (
          <Row label={store?.taxName || 'PPN'} value={rp(order.taxAmount)} />
        )}
        {fee > 0 && <Row label="Biaya pembayaran" value={rp(fee)} />}
        <Row label="Total" value={rp(order.total)} bold />
        {payments.map((p, i) => (
          <Row
            key={i}
            label={p.methodName ?? methodName}
            value={rp(p.amount)}
          />
        ))}
        {paid && order.change > 0 && (
          <Row label="Kembali" value={rp(order.change)} />
        )}
        {!paid && (
          <>
            <Row
              label="Sisa tagihan"
              value={rp(Math.max(0, order.total - received))}
              bold
            />
            <p className="mt-1 border border-black py-0.5 text-center font-bold">
              {order.status === 'batal' ? 'DIBATALKAN' : 'BELUM LUNAS'}
            </p>
          </>
        )}
        <Rule solid={solid} />
        <footer className="space-y-1.5 pt-0.5 text-center normal-case">
          {c.order.map((block) => {
            if (block === 'image') {
              if (!c.showFooterImage) return null;
              if (c.footerType === 'qrcode')
                return c.footerQr ? (
                  <QRCodeCanvas
                    key={block}
                    value={c.footerQr}
                    size={200}
                    level="M"
                    className="mx-auto !h-24 !w-24"
                  />
                ) : null;
              return c.footerImage ? (
                <img
                  key={block}
                  crossOrigin="anonymous"
                  src={c.footerImage}
                  alt=""
                  className="mx-auto h-16 max-w-[70%] object-contain contrast-150 grayscale"
                />
              ) : null;
            }
            const at = block === 'line1' ? 0 : 1;
            return c.lines[at].trim() ? (
              <p
                key={block}
                className="whitespace-pre-wrap"
                style={lineStyle(c.styles[at])}
              >
                {c.lines[at].trim()}
              </p>
            ) : null;
          })}
        </footer>
      </Paper>
    );
  },
);
ReceiptPaper.displayName = 'ReceiptPaper';
