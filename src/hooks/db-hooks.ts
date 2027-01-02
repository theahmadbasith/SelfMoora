import { useStore } from '@/data/store';

export interface ProductVariantOption {
  name: string;
  price: number;
}
export interface ProductVariantGroup {
  name: string;
  type: 'single' | 'multiple';
  required: boolean;
  options: ProductVariantOption[];
}
export interface Category {
  id?: string | number;
  name: string;
  color: string;
  icon: string;
  needsKitchen?: boolean;
}
export interface Product {
  id?: string | number;
  name: string;
  sku: string;
  categoryId: string | number;
  price: number;
  /** Harga biasa, hanya terisi saat harga terjadwal berlaku. */
  normalPrice?: number;
  stock: number;
  unit: string;
  variants?: ProductVariantGroup[];
  photo?: string;
  barcode?: string;
}
export interface Transaction {
  id?: string | number;
  subtotal: number;
  discountType: string | null;
  discountValue: number;
  discountAmount: number;
  taxAndService?: number;
  total: number;
  paymentMethodId: string | number;
  paymentAmount: number;
  payments?: any[];
  change: number;
  profit: number;
  date: Date | string;
  receiptNumber: string;
  status: string;
  kitchenStatus?: string;
  orderNumber?: string;
  customerName?: string;
  tableNumber?: string;
  remarks?: string;
  needsKitchen?: boolean;
  cashierName?: string;
}
export interface TransactionItemRecord {
  id?: string | number;
  transactionId: string | number;
  productId: string | number;
  productName: string;
  quantity: number;
  price: number;
  hpp: number;
  discountType: string | null;
  discountValue: number;
  discountAmount: number;
  subtotal: number;
  selectedVariants?: any[];
  notes?: string;
}
export interface StoreSettings {
  id?: string | number;
  /** Nama akun tanpa @. */ instagram?: string;
  storeName: string;
  address: string;
  phone: string;
  receiptFooter: string;
  onboardingDone: boolean;
  themeColor?: string;
  logo?: string;
  tables?: string[];
  tableAreas?: string[];
  promoBanners?: any[];
  deliveryMode?: 'ambil' | 'diantar';
  enableSplitBill?: boolean;
  enableKitchen?: boolean;
  enableTax?: boolean;
  /** Nama pajak di struk. */ taxName?: string;
  taxPercentage?: number;
  enableAdminFee?: boolean;
  adminFeeValue?: number;
  customerUrl?: string;
  outletId?: string;
  outletName?: string;
  selfOrderTheme?: string;
  selfOrderOpen?: boolean;
  askWhatsapp?: 'tidak' | 'opsional' | 'wajib';
}
export interface Voucher {
  id?: string | number;
  code: string;
  type: string;
  value: number;
  isActive: boolean;
  description?: string;
  desc?: string;
  applicableProductIds?: (string | number)[];
  validFrom?: string | null;
  validUntil?: string | null;
  title?: string | null;
  photo?: string | null;
  color?: string | null;
  minSpend?: number | null;
  maxDiscount?: number | null;
}
/** Isi lengkapnya dibaca oleh `readBanner`. */
export interface Banner {
  id?: string | number;
  title: string;
  link?: string;
  isActive: boolean;
  order?: number;
  [field: string]: any;
}

const EMPTY: any[] = [];

/** Data menu outlet dan pesanan di perangkat ini. Diperbarui otomatis oleh `startSync`. */
export function useDbQuery<T = any>(
  table:
    | 'storeSettings'
    | 'products'
    | 'categories'
    | 'banners'
    | 'vouchers'
    | 'paymentMethods'
    | 'transactions',
): T[] {
  return useStore((s) => (s.tables[table] ?? EMPTY) as T[]);
}
