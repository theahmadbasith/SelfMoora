/** Pembagian tagihan di layar. Jumlah semua bagian selalu sama dengan total. */
export const MAX_PEOPLE = 6;

/** Dibagi sama rata. Selisih pembulatan masuk ke orang terakhir. */
export function evenSplit(total: number, people: number): number[] {
  const each = Math.floor(total / people);
  return Array.from({ length: people }, (_, index) =>
    index === people - 1 ? total - each * (people - 1) : each,
  );
}

/**
 * Mengubah bagian satu orang. Selisihnya ditanggung orang-orang sesudahnya, dan
 * bila yang diubah orang terakhir, ditanggung orang sebelumnya.
 */
export function changePortion(
  portions: number[],
  index: number,
  value: number,
): number[] {
  const total = portions.reduce((sum, portion) => sum + portion, 0);
  const next = [...portions];
  const last = portions.length - 1;
  const order =
    index === last
      ? Array.from({ length: last }, (_, step) => last - 1 - step)
      : Array.from({ length: last - index }, (_, step) => index + 1 + step);
  const available =
    next[index] + order.reduce((sum, person) => sum + next[person], 0);
  next[index] = Math.max(0, Math.min(Math.round(value) || 0, available, total));
  let rest = available - next[index];
  // Orang yang terdekat menyesuaikan lebih dulu, yang lain mempertahankan bagiannya selama cukup.
  for (const person of [...order].reverse()) {
    if (person === order[0]) continue;
    next[person] = Math.min(next[person], rest);
    rest -= next[person];
  }
  next[order[0]] = rest;
  return next;
}
