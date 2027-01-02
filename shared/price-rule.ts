/** Harga berdasarkan waktu. Aturannya harus sama dengan `src/domain/price-rule.ts` di Moora POS. */
export type PriceRuleType = 'percentage' | 'nominal' | 'price';
export type PriceRuleScope = 'all' | 'category' | 'product';

export interface PriceRule {
  id?: string;
  name: string;
  type: PriceRuleType;
  value: number;
  scope: PriceRuleScope;
  targetIds: string[];
  /** Kosong berarti semua outlet. */
  outletIds: string[];
  /** 0 = Minggu. Kosong berarti setiap hari. */
  days: number[];
  /** Tanggal yyyy-mm-dd, kosong berarti tanpa batas. */
  from: string;
  until: string;
  /** Jam HH:MM. Kosong berarti sepanjang hari. Jam tutup lebih kecil berarti lewat tengah malam. */
  start: string;
  end: string;
  isActive: boolean;
}

export interface PricedProduct {
  id?: string | number;
  price: number;
  categoryId?: string | number | null;
  /** Harga sebelum aturan waktu, hanya terisi saat ada aturan yang berlaku. */
  normalPrice?: number;
  priceRule?: string;
}

const clock = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function jakarta(now: Date) {
  const part = Object.fromEntries(
    clock.formatToParts(now).map((p) => [p.type, p.value]),
  );
  return {
    date: `${part.year}-${part.month}-${part.day}`,
    time: `${part.hour}:${part.minute}`,
  };
}

const weekday = (date: string): number =>
  new Date(`${date}T00:00:00Z`).getUTCDay();
const dayBefore = (date: string): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) - 86_400_000)
    .toISOString()
    .slice(0, 10);

const onDate = (rule: PriceRule, date: string): boolean =>
  (!rule.from || date >= rule.from) &&
  (!rule.until || date <= rule.until) &&
  (!rule.days.length || rule.days.includes(weekday(date)));

export function ruleRuns(rule: PriceRule, now: Date): boolean {
  if (!rule.isActive) return false;
  const { date, time } = jakarta(now);
  const { start, end } = rule;
  if (!start || !end || start === end) return onDate(rule, date);
  if (start < end) return time >= start && time < end && onDate(rule, date);
  // Lewat tengah malam: jam dini hari masih milik hari sebelumnya.
  return time >= start
    ? onDate(rule, date)
    : time < end && onDate(rule, dayBefore(date));
}

export const ruleAt = (rule: PriceRule, outletId: string): boolean =>
  !rule.outletIds.length || rule.outletIds.includes(outletId);

const covers = (rule: PriceRule, product: PricedProduct): boolean =>
  rule.scope === 'all' ||
  rule.targetIds.includes(
    String(rule.scope === 'product' ? product.id : product.categoryId),
  );

export function rulePrice(price: number, rule: PriceRule): number {
  const value = Math.max(0, rule.value);
  if (rule.type === 'price') return Math.round(value);
  const cut =
    rule.type === 'percentage' ? (price * Math.min(100, value)) / 100 : value;
  return Math.max(0, Math.round(price - cut));
}

/** Bila beberapa aturan kena produk yang sama, pembeli mendapat harga terendah dan aturannya tidak ditumpuk. */
export function applyPriceRules<T extends PricedProduct>(
  menu: T[],
  rules: PriceRule[],
  outletId: string,
  now: Date,
): T[] {
  const running = rules.filter((r) => ruleAt(r, outletId) && ruleRuns(r, now));
  if (!running.length) return menu;
  return menu.map((product) => {
    const [best] = running
      .filter((rule) => covers(rule, product))
      .map((rule) => ({ rule, price: rulePrice(product.price, rule) }))
      .sort((a, b) => a.price - b.price);
    return best && best.price !== product.price
      ? {
          ...product,
          price: best.price,
          normalPrice: product.price,
          priceRule: best.rule.name,
        }
      : product;
  });
}

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.map(String) : [];

/** Dokumen `price_rules` seperti yang disimpan Moora POS. */
export const readPriceRule = (row: Record<string, any>): PriceRule => ({
  name: String(row.name ?? ''),
  type: row.type,
  value: Number(row.value) || 0,
  scope: row.scope,
  targetIds: strings(row.target_ids),
  outletIds: strings(row.outlet_ids),
  days: Array.isArray(row.days) ? row.days.map(Number) : [],
  from: row.from ?? '',
  until: row.until ?? '',
  start: row.start ?? '',
  end: row.end ?? '',
  isActive: row.is_active === true,
});

/** Saat harga berikutnya berganti dalam 24 jam ke depan, supaya layar pelanggan memuat ulang tepat waktu. */
export function nextPriceChange(
  rules: PriceRule[],
  outletId: string,
  now: Date,
): number | null {
  const here = rules.filter((r) => r.isActive && ruleAt(r, outletId));
  const state = (at: number) =>
    here.map((r) => ruleRuns(r, new Date(at))).join();
  const [hour, minute] = jakarta(now).time.split(':').map(Number);
  const midnight =
    Math.floor(now.getTime() / 60_000) * 60_000 - (hour * 60 + minute) * 60_000;
  const moments = ['00:00', ...here.flatMap((r) => [r.start, r.end])]
    .filter(Boolean)
    .map((time) => {
      const [h, m] = time.split(':').map(Number);
      const at = midnight + (h * 60 + m) * 60_000;
      return at > now.getTime() ? at : at + 86_400_000;
    })
    .sort((a, b) => a - b);
  const current = state(now.getTime());
  return moments.find((at) => state(at) !== current) ?? null;
}
