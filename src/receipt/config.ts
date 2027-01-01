/** Tampilan struk yang diatur di Pengaturan, Struk. Disimpan di dokumen toko. */
export type ReceiptTemplate = 'fnb' | 'minimarket' | 'classic' | 'minimalis';
export type ReceiptFont =
  'monospace' | 'courier' | 'sans-serif' | 'receipt-font';
export type FooterBlock = 'line1' | 'line2' | 'image';
export interface LineStyle {
  bold: boolean;
  italic: boolean;
  underline: boolean;
}
export interface ReceiptConfig {
  template: ReceiptTemplate;
  showLogo: boolean;
  font: ReceiptFont;
  size: number;
  lineHeight: 'tight' | 'normal' | 'relaxed';
  paper: '58mm' | '80mm';
  lines: [string, string];
  styles: [LineStyle, LineStyle];
  order: FooterBlock[];
  showFooterImage: boolean;
  footerType: 'image' | 'qrcode';
  footerImage: string;
  footerQr: string;
}
type Stored = Record<string, any> | null | undefined;

const SIZES: Record<string, number> = { xs: 9, sm: 11, md: 13, lg: 15, xl: 17 };
const BLOCKS: FooterBlock[] = ['line1', 'line2', 'image'];
const style = (s: Stored): LineStyle => ({
  bold: !!s?.bold,
  italic: !!s?.italic,
  underline: !!s?.underline,
});

export function readReceiptConfig(store: Stored): ReceiptConfig {
  const type = store?.receiptTypography ?? {};
  const saved: string[] | undefined = store?.receiptFooterLines;
  const order = (
    Array.isArray(store?.receiptFooterOrder) ? store.receiptFooterOrder : []
  ).filter((b: FooterBlock) => BLOCKS.includes(b));
  return {
    template:
      (['fnb', 'minimarket', 'classic', 'minimalis'] as const).find(
        (t) => t === store?.receiptTemplate,
      ) ?? (store?.receiptTemplate === 'finedining' ? 'classic' : 'fnb'),
    showLogo: store?.receiptShowLogo ?? true,
    font: type.fontFamily ?? 'monospace',
    size: Math.min(
      18,
      Math.max(9, Number(type.fontSize) || SIZES[type.fontSize] || 12),
    ),
    lineHeight: type.lineHeight ?? 'tight',
    paper: type.paperWidth === '80mm' ? '80mm' : '58mm',
    lines: saved?.length
      ? [saved[0] ?? '', saved[1] ?? '']
      : [store?.receiptFooter || 'Terima kasih atas kunjungan Anda', ''],
    styles: [
      style(store?.receiptFooterStyles?.line1),
      style(store?.receiptFooterStyles?.line2),
    ],
    order: [...order, ...BLOCKS.filter((b) => !order.includes(b))],
    showFooterImage: store?.receiptShowFooterImg ?? true,
    footerType: store?.receiptFooterType === 'qrcode' ? 'qrcode' : 'image',
    footerImage: store?.receiptFooterImg ?? '',
    footerQr: store?.receiptFooterQrUrl ?? '',
  };
}
