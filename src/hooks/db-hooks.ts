import { useStore } from '@/data/store';

export interface ProductVariantOption { name: string; price: number; }
export interface ProductVariantGroup { name: string; type: 'single' | 'multiple'; required: boolean; options: ProductVariantOption[]; }
export interface Category { id?: string | number; name: string; color: string; icon: string; needsKitchen?: boolean; }
export interface Product { id?: string | number; name: string; sku: string; categoryId: string | number; price: number; stock: number; unit: string; variants?: ProductVariantGroup[]; photo?: string; barcode?: string; }
export interface PaymentMethod { id?: string | number; name: string; category: string; isDefault: boolean; provider?: string; qrisString?: string; accountName?: string; accountNumber?: string; bankName?: string; iconName?: string; sortOrder?: number; }
export interface Transaction { id?: string | number; subtotal: number; discountType: string | null; discountValue: number; discountAmount: number; taxAndService?: number; total: number; paymentMethodId: string | number; paymentAmount: number; payments?: any[]; change: number; profit: number; date: Date | string; receiptNumber: string; status: string; kitchenStatus?: string; orderNumber?: string; customerName?: string; tableNumber?: string; remarks?: string; needsKitchen?: boolean; cashierName?: string; }
export interface TransactionItemRecord { id?: string | number; transactionId: string | number; productId: string | number; productName: string; quantity: number; price: number; hpp: number; discountType: string | null; discountValue: number; discountAmount: number; subtotal: number; selectedVariants?: any[]; notes?: string; }
export interface StoreSettings { id?: string | number; storeName: string; address: string; phone: string; receiptFooter: string; onboardingDone: boolean; themeColor?: string; logo?: string; tables?: string[]; tableAreas?: string[]; promoBanners?: any[]; deliveryMode?: 'ambil' | 'diantar'; enableSplitBill?: boolean; enableWhatsappNotification?: boolean; enableKitchen?: boolean; enableTax?: boolean; taxPercentage?: number; enableAdminFee?: boolean; adminFeeValue?: number; customerUrl?: string; outletId?: string; outletName?: string; selfOrderTheme?: string; selfOrderOpen?: boolean; }
export interface Voucher { id?: string | number; code: string; type: string; value: number; isActive: boolean; description?: string; desc?: string; applicableProductIds?: (string | number)[]; validUntil: Date | string | null; }
export interface Banner { id?: string | number; type?: string; heading?: string; title: string; description?: string; imageUrl?: string | null; isActive: boolean; link?: string; overlayImageUrl?: string | null; headingPos?: { x: number; y: number; w?: number }; titlePos?: { x: number; y: number; w?: number }; descPos?: { x: number; y: number; w?: number }; buttonPos?: { x: number; y: number; w?: number }; overlayPos?: { x: number; y: number }; buttonText?: string; bgType?: 'image' | 'solid' | 'gradient'; bgColor?: string; bgGradient?: string; overlayFlipX?: boolean; overlayRotate?: number; overlayScale?: number; overlayBorderRadius?: number; badgeStyle?: string; canvasBgFilter?: any; canvasOverlayFilter?: any; bgGradientOverlay?: { enabled: boolean; color: string; opacityLeft: number; opacityRight: number; angle: number }; headingStyle?: string; overlays?: any[]; }

const EMPTY: any[] = [];

/** Data menu outlet dan pesanan di perangkat ini. Diperbarui otomatis oleh `startSync`. */
export function useDbQuery<T = any>(table: 'storeSettings' | 'products' | 'categories' | 'banners' | 'vouchers' | 'paymentMethods' | 'transactions'): T[] {
  return useStore(s => (s.tables[table] ?? EMPTY) as T[]);
}
