import type { DocumentData, Firestore } from 'firebase-admin/firestore';
import {
  applyPriceRules,
  nextPriceChange,
  readPriceRule,
  type PriceRule,
} from '../shared/price-rule.js';
import { ApiError } from './http.js';

export type Row = DocumentData & { id: string };
const rows = (snap: { docs: { id: string; data(): DocumentData }[] }): Row[] =>
  snap.docs.map((d) => ({ ...d.data(), id: d.id }));

/** Outlet yang melayani self order. Dimatikan admin berarti webnya menolak pesanan. */
export async function servingOutlets(db: Firestore): Promise<Row[]> {
  return rows(
    await db
      .collection('outlets')
      .where('self_order_enabled', '==', true)
      .get(),
  ).filter((o) => o.is_active !== false);
}

export async function servingOutlet(db: Firestore, id: string): Promise<Row> {
  const snap = await db.doc(`outlets/${id}`).get();
  const outlet = snap.data();
  if (
    !outlet ||
    outlet.is_active === false ||
    outlet.self_order_enabled !== true
  )
    throw new ApiError(404, 'Outlet ini belum melayani pesanan lewat web.');
  return { ...outlet, id };
}

export async function storeSettings(db: Firestore): Promise<Row | null> {
  return rows(await db.collection('store_settings').limit(1).get())[0] ?? null;
}

const strings = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.filter((t): t is string => typeof t === 'string' && !!t.trim())
    : [];
export const outletTables = (outlet: Row, store: Row | null): string[] =>
  Array.isArray(outlet.tables)
    ? strings(outlet.tables)
    : strings(store?.tables);

/** Menu outlet dengan aturan yang sama seperti kasir: setelah outlet punya menu sendiri, hanya isinya yang dijual. */
export function outletMenu(
  products: Row[],
  settings: Row[],
  outlet: Row,
): Row[] {
  const own = new Map(settings.map((s) => [String(s.product_id), s]));
  return products.flatMap((p) => {
    if (p.brand_id && outlet.brand_id && p.brand_id !== outlet.brand_id)
      return [];
    const setting = own.get(p.id);
    if (!setting) {
      const allowed =
        !Array.isArray(p.outlet_ids) ||
        !p.outlet_ids.length ||
        p.outlet_ids.map(String).includes(outlet.id);
      return own.size === 0 && allowed ? [p] : [];
    }
    return setting.is_active === false
      ? []
      : [{ ...p, price: setting.price ?? p.price, stock: setting.stock ?? 0 }];
  });
}

export const priceRules = async (db: Firestore): Promise<PriceRule[]> =>
  (
    await db.collection('price_rules').where('is_active', '==', true).get()
  ).docs.map((d) => readPriceRule(d.data()));

/** Harga terjadwal yang sedang berlaku, dihitung sama seperti di layar kasir. */
export const timedMenu = (
  menu: Row[],
  rules: PriceRule[],
  outletId: string,
  now: Date,
): Row[] =>
  applyPriceRules(
    menu.map((p) => ({
      ...p,
      price: Number(p.price) || 0,
      categoryId: p.category_id,
    })),
    rules,
    outletId,
    now,
  ).map(({ categoryId: _, normalPrice, priceRule, ...p }: any) => ({
    ...p,
    ...(normalPrice === undefined
      ? {}
      : { normal_price: normalPrice, price_rule: priceRule }),
  }));

const PRODUCT = [
  'id',
  'name',
  'sku',
  'category_id',
  'price',
  'normal_price',
  'price_rule',
  'stock',
  'track_stock',
  'unit',
  'photo',
  'variants',
  'description',
  'order',
];
const SETTINGS = [
  'id',
  'store_name',
  'logo',
  'instagram',
  'theme_color',
  'enable_tax',
  'tax_percentage',
  'tax_name',
];
const METHOD = [
  'id',
  'name',
  'category',
  'provider',
  'is_default',
  'is_active',
  'sort_order',
  'qris_string',
  'account_name',
  'account_number',
  'bank_name',
  'icon_name',
];
const VOUCHER = [
  'id',
  'code',
  'type',
  'value',
  'is_active',
  'description',
  'desc',
  'applicable_product_ids',
  'valid_from',
  'valid_until',
  'show_in_customer_app',
  'title',
  'photo',
  'color',
  'min_spend',
  'max_discount',
];
/** Hanya kolom yang disebut yang keluar, jadi HPP dan kolom baru tidak pernah ikut terbuka. */
export const pick = (row: DocumentData, keys: string[]) =>
  Object.fromEntries(
    keys.filter((k) => row[k] !== undefined).map((k) => [k, row[k]]),
  );

function dateOf(value: any): Date | null {
  const raw = value?.toDate?.() ?? value;
  const date = raw ? new Date(raw) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
}
export const voucherActive = (v: DocumentData, now = Date.now()) =>
  v.is_active !== false &&
  (dateOf(v.valid_from)?.getTime() ?? 0) <= now &&
  (dateOf(v.valid_until)?.getTime() ?? Infinity) >= now;
const jakartaDay = (now: number): string =>
  new Date(now + 7 * 3_600_000).toISOString().slice(0, 10);
/** Jadwal banner memakai tanggal Jakarta, hari pertama dan terakhir ikut tampil. */
export const bannerShown = (b: DocumentData, now = Date.now()) =>
  b.is_active !== false &&
  (!b.starts_at || b.starts_at <= jakartaDay(now)) &&
  (!b.ends_at || b.ends_at >= jakartaDay(now));
export const publicVoucher = (v: DocumentData) => ({
  ...pick(v, VOUCHER),
  valid_from: dateOf(v.valid_from)?.toISOString() ?? null,
  valid_until: dateOf(v.valid_until)?.toISOString() ?? null,
});

export async function methodsFor(db: Firestore, outlet: Row): Promise<Row[]> {
  return rows(await db.collection('payment_methods').get())
    .filter(
      (m) =>
        m.is_active !== false &&
        (!m.outlet_id || String(m.outlet_id) === outlet.id),
    )
    .map((m) =>
      m.category === 'qris' && outlet.qris_string
        ? {
            ...m,
            qris_string: outlet.qris_string,
            account_name: outlet.qris_account_name || m.account_name,
          }
        : m,
    );
}

const popular = new Map<
  string,
  { at: number; sales: Record<string, number> }
>();
/** Menu terlaris dari 100 pesanan terakhir, dihitung paling sering sekali per 10 menit. */
async function bestSellers(
  db: Firestore,
  outletId: string,
): Promise<Record<string, number>> {
  const saved = popular.get(outletId);
  if (saved && Date.now() - saved.at < 600_000) return saved.sales;
  const sales: Record<string, number> = {};
  try {
    const snap = await db
      .collection('transactions')
      .where('outlet_id', '==', outletId)
      .orderBy('date', 'desc')
      .limit(100)
      .select('items', 'status')
      .get();
    for (const d of snap.docs)
      if (d.get('status') !== 'batal')
        for (const i of d.get('items') ?? [])
          sales[i.product_id] =
            (sales[i.product_id] ?? 0) + Number(i.quantity || 0);
  } catch (e) {
    console.warn('[menu] terlaris', (e as Error).message);
  }
  popular.set(outletId, { at: Date.now(), sales });
  return sales;
}

export async function publicMenu(db: Firestore, outlet: Row) {
  const [
    store,
    products,
    settings,
    categories,
    banners,
    vouchers,
    methods,
    sales,
    rules,
  ] = await Promise.all([
    storeSettings(db),
    db.collection('products').get().then(rows),
    db
      .collection('outlet_products')
      .where('outlet_id', '==', outlet.id)
      .get()
      .then(rows),
    db.collection('categories').get().then(rows),
    db.collection('banners').get().then(rows),
    db.collection('vouchers').get().then(rows),
    methodsFor(db, outlet),
    bestSellers(db, outlet.id),
    priceRules(db),
  ]);
  const now = new Date();
  const menu = timedMenu(
    outletMenu(products, settings, outlet),
    rules,
    outlet.id,
    now,
  ).map(
    (p) =>
      ({
        ...pick(p, PRODUCT),
        ...(p.track_stock === false ? { stock: 9999 } : {}),
      }) as unknown as Row,
  );
  const used = new Set(menu.map((p) => String(p.category_id)));
  return {
    settings: {
      ...pick(store ?? {}, SETTINGS),
      outlet_id: outlet.id,
      outlet_name: outlet.name,
      address: outlet.address || store?.address || '',
      phone: outlet.phone || store?.phone || '',
      tables: outletTables(outlet, store),
      delivery_mode: outlet.delivery_mode ?? 'diantar',
      enable_split_bill: outlet.split_bill_enabled !== false,
      enable_kitchen: outlet.kitchen_enabled === true,
      self_order_theme: outlet.self_order_theme ?? 'standar',
      self_order_open: outlet.self_order_open !== false,
      ask_whatsapp: outlet.ask_whatsapp ?? 'tidak',
      service_mode: outlet.service_mode ?? 'meja',
      latitude: outlet.latitude ?? null,
      longitude: outlet.longitude ?? null,
      ...Object.fromEntries(
        Object.entries(store ?? {}).filter(([k]) => k.startsWith('receipt_')),
      ),
    },
    price_changes_at: nextPriceChange(rules, outlet.id, now),
    products: menu,
    categories: categories
      .filter((c) => used.has(c.id))
      .map((c) =>
        pick(c, ['id', 'name', 'icon', 'color', 'order', 'needs_kitchen']),
      ),
    banners: banners.filter(
      (b) => bannerShown(b) && (!b.outlet_id || b.outlet_id === outlet.id),
    ),
    // Kode yang dibagikan khusus tidak ikut tampil; pelanggan tetap bisa mengetiknya.
    vouchers: vouchers
      .filter((v) => voucherActive(v) && v.show_in_customer_app === true)
      .map(publicVoucher),
    methods: methods.map((m) => pick(m, METHOD)),
    sales,
  };
}
