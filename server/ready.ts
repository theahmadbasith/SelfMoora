import type { Firestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { placeOf } from '../shared/place.js';
import { ApiError } from './http.js';

/** Mengabari pelanggan sekali saja saat pesanannya siap, lewat notifikasi web. */
export async function tellReady(db: Firestore, id: string): Promise<boolean> {
  const order = (await db.doc(`transactions/${id}`).get()).data();
  if (!order || order.source !== 'self_order')
    throw new ApiError(404, 'Pesanan tidak ditemukan.');
  if (order.kitchen_status !== 'siap' || order.status === 'batal') return false;
  const ref = db.doc(`self_order_private/${id}`);
  const token = await db.runTransaction(async (tx) => {
    const secret = await tx.get(ref);
    if (secret.get('ready_at')) return null;
    tx.set(ref, { ready_at: new Date().toISOString() }, { merge: true });
    return (secret.get('token') as string | undefined) ?? '';
  });
  if (token === null) return false;
  if (!token) return false;
  const outletDoc = await db.doc(`outlets/${order.outlet_id}`).get();
  const pickup =
    outletDoc.get('delivery_mode') === 'ambil' ||
    !placeOf(order.table_number).table;
  const how = pickup
    ? 'Silakan ambil di kasir.'
    : 'Pesanan segera diantar ke meja Anda.';
  try {
    await getMessaging().send({
      token,
      data: {
        title: 'Pesanan Anda siap',
        body: `Nomor antrian ${order.queue_number ?? order.receipt_number}. ${how}`,
        url: '/?view=tracking',
        tag: id,
      },
      webpush: { headers: { Urgency: 'high', TTL: '3600' } },
    });
    return true;
  } catch (e) {
    console.error('[siap]', (e as Error).message);
    return false;
  }
}
