interface Attempt {
  table: string;
  methodId?: string;
  voucherCode?: string;
  split?: { amount: number; method: string }[];
  cart: {
    id: string | number;
    qty: number;
    notes?: string;
    selectedVariants?: { groupName?: string; optionName?: string }[];
  }[];
}

/** Ciri satu pesanan menurut pilihan pelanggan. Harga dan stok sengaja tidak ikut, karena bisa berubah sendiri. */
export const attemptKey = (outlet: string | null, order: Attempt): string =>
  JSON.stringify([
    outlet,
    order.table,
    order.methodId ?? '',
    order.voucherCode ?? '',
    (order.split ?? []).map((part) => part.method),
    order.cart.map((line) => [
      String(line.id),
      line.qty,
      line.notes ?? '',
      (line.selectedVariants ?? []).map((v) => [v.groupName, v.optionName]),
    ]),
  ]);
