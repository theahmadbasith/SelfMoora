import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { ApiError } from './http.js';

const ABORTED = 10;
const waiting = new Map<string, Promise<unknown>>();

/**
 * Transaksi yang berebut dokumen yang sama (stok dan nomor antrian satu outlet) dijalankan bergiliran.
 * Giliran hanya berlaku di satu server. Perebutan antar server tetap dijaga transaksi Firestore,
 * dengan percobaan ulang yang cukup supaya pesanan yang masih kebagian stok tidak ikut ditolak.
 */
export async function inTurn<T>(
  db: Firestore,
  key: string,
  work: (tx: Transaction) => Promise<T>,
): Promise<T> {
  const before = waiting.get(key) ?? Promise.resolve();
  const mine = before.then(() => db.runTransaction(work, { maxAttempts: 12 }));
  const settled = mine.catch(() => null);
  waiting.set(key, settled);
  try {
    return await mine;
  } catch (e) {
    if ((e as { code?: unknown }).code === ABORTED)
      throw new ApiError(503, 'Pesanan sedang ramai. Coba lagi sebentar.');
    throw e;
  } finally {
    if (waiting.get(key) === settled) waiting.delete(key);
  }
}
