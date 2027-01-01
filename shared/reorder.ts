/** Mengisi keranjang dari pesanan lama dengan menu, harga, dan stok yang berlaku sekarang. */
export interface Choice {
  groupName: string;
  optionName: string;
  price: number;
}
interface Group {
  name: string;
  required?: boolean;
  options: { name: string; price?: number }[];
}
export interface MenuEntry {
  id: string | number;
  name: string;
  price: number;
  stock: number;
  variants?: Group[];
  [field: string]: unknown;
}
interface OldItem {
  productId: string | number;
  productName: string;
  quantity: number;
  notes?: string | null;
  selectedVariants?: Partial<Choice>[] | null;
}
export type CartLine<T extends MenuEntry> = T & {
  cartId: number;
  qty: number;
  notes: string;
  selectedVariants: Choice[];
};

export interface Reorder<T extends MenuEntry> {
  cart: CartLine<T>[];
  /** Menu yang tidak ikut: habis, tidak dijual lagi, atau pilihannya sudah berubah. */
  skipped: string[];
  /** Menu yang jumlahnya dikurangi karena stoknya tidak cukup. */
  reduced: string[];
  added: number;
}

/** Pilihan lama yang masih ada, dengan harga sekarang. Null bila ada yang hilang. */
function currentChoices(
  product: MenuEntry,
  old: Partial<Choice>[],
): Choice[] | null {
  const groups = product.variants ?? [];
  const known = old.every((pick) =>
    groups
      .find((group) => group.name === pick.groupName)
      ?.options.some((option) => option.name === pick.optionName),
  );
  if (!known) return null;
  const answered = groups.every(
    (group) =>
      !group.required || old.some((pick) => pick.groupName === group.name),
  );
  if (!answered) return null;
  // Urutannya mengikuti daftar pilihan, sama seperti saat memesan dari menu.
  return groups.flatMap((group) =>
    group.options
      .filter((option) =>
        old.some(
          (pick) =>
            pick.groupName === group.name && pick.optionName === option.name,
        ),
      )
      .map((option) => ({
        groupName: group.name,
        optionName: option.name,
        price: Number(option.price) || 0,
      })),
  );
}

export function reorder<T extends MenuEntry>(
  items: OldItem[],
  products: T[],
  current: CartLine<T>[],
  now = Date.now(),
): Reorder<T> {
  const cart = current.map((line) => ({ ...line }));
  const skipped = new Set<string>();
  const reduced = new Set<string>();
  let added = 0;
  items.forEach((item, index) => {
    const product = products.find(
      (entry) => String(entry.id) === String(item.productId),
    );
    const choices =
      product && currentChoices(product, item.selectedVariants ?? []);
    if (!product || !choices) {
      skipped.add(product?.name ?? item.productName);
      return;
    }
    const held = cart
      .filter((line) => String(line.id) === String(product.id))
      .reduce((total, line) => total + line.qty, 0);
    const quantity = Math.min(item.quantity, Math.max(0, product.stock - held));
    if (quantity <= 0) {
      skipped.add(product.name);
      return;
    }
    if (quantity < item.quantity) reduced.add(product.name);
    added += quantity;
    const notes = item.notes?.trim() ?? '';
    const same = cart.find(
      (line) =>
        String(line.id) === String(product.id) &&
        (line.notes ?? '') === notes &&
        JSON.stringify(line.selectedVariants ?? []) === JSON.stringify(choices),
    );
    if (same) same.qty += quantity;
    else
      cart.push({
        ...product,
        cartId: now + index,
        qty: quantity,
        notes,
        selectedVariants: choices,
      });
  });
  return { cart, skipped: [...skipped], reduced: [...reduced], added };
}

export const reorderText = (
  result: Pick<Reorder<MenuEntry>, 'skipped' | 'reduced'>,
): string =>
  [
    result.skipped.length &&
      `${result.skipped.join(', ')} sedang tidak tersedia.`,
    result.reduced.length &&
      `Jumlah ${result.reduced.join(', ')} disesuaikan dengan stok.`,
  ]
    .filter(Boolean)
    .join(' ');

/** Menu yang paling sering dipesan dari perangkat ini, yang terbaru didahulukan bila seri. */
export function usualMenu<T extends MenuEntry>(
  orders: { status: string; date: string; items: OldItem[] }[],
  products: T[],
  limit = 8,
): T[] {
  const seen = new Map<string, { count: number; last: number }>();
  for (const order of orders) {
    if (order.status === 'batal') continue;
    const time = Date.parse(order.date) || 0;
    // Dihitung per pesanan, supaya satu pesanan besar tidak menutupi kebiasaan.
    for (const id of new Set(
      order.items.map((item) => String(item.productId)),
    )) {
      const row = seen.get(id) ?? { count: 0, last: 0 };
      seen.set(id, {
        count: row.count + 1,
        last: Math.max(row.last, time),
      });
    }
  }
  return products
    .filter((product) => seen.has(String(product.id)) && product.stock > 0)
    .sort((a, b) => {
      const [first, second] = [
        seen.get(String(a.id))!,
        seen.get(String(b.id))!,
      ];
      return second.count - first.count || second.last - first.last;
    })
    .slice(0, limit);
}
