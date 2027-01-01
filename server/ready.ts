import type { Firestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { storeSettings } from './catalog.js';
import { ApiError } from './http.js';

/** Mengabari pelanggan sekali saja saat pesanannya siap, lewat notifikasi web dan WhatsApp. */
export async function tellReady(db: Firestore, id: string): Promise<boolean> {
  const order = (await db.doc(`transactions/${id}`).get()).data();
  if (!order || order.source !== 'self_order') throw new ApiError(404, 'Pesanan tidak ditemukan.');
  if (order.kitchen_status !== 'siap' || order.status === 'batal') return false;
  const ref = db.doc(`self_order_private/${id}`);
  const token = await db.runTransaction(async tx => {
    const secret = await tx.get(ref);
    if (secret.get('ready_at')) return null;
    tx.set(ref, { ready_at: new Date().toISOString() }, { merge: true });
    return (secret.get('token') as string | undefined) ?? '';
  });
  if (token === null) return false;
  const [store, outletDoc] = await Promise.all([storeSettings(db), db.doc(`outlets/${order.outlet_id}`).get()]);
  const pickup = outletDoc.get('delivery_mode') === 'ambil' || order.table_number === 'Bawa Pulang';
  const how = pickup ? 'Silakan ambil di kasir.' : 'Pesanan segera diantar ke meja Anda.';
  const jobs: Promise<unknown>[] = [];
  if (token) {
    jobs.push(getMessaging().send({ token, data: { title: 'Pesanan Anda siap', body: `${order.receipt_number}. ${how}`, url: '/?view=tracking', tag: id }, webpush: { headers: { Urgency: 'high', TTL: '3600' } } }));
  }
  const key = process.env.FONNTE_TOKEN;
  if (key && outletDoc.get('ask_whatsapp') === true && order.customer_phone) {
    const body = new URLSearchParams({
      target: String(order.customer_phone).replace(/^0/, '62'),
      message: `Halo ${order.customer_name}, pesanan Anda sudah siap.\n\nNo. pesanan: ${order.receipt_number}\n${how}\n\nTerima kasih sudah memesan di ${store?.store_name || outletDoc.get('name') || 'Moora'}.`,
    });
    jobs.push(fetch('https://api.fonnte.com/send', { method: 'POST', headers: { Authorization: key }, body, signal: AbortSignal.timeout(10_000) }).then(async r => {
      const result = await r.json().catch(() => null);
      if (!r.ok || !result?.status) throw new Error(`Fonnte: ${result?.reason ?? r.status}`);
    }));
  }
  for (const r of await Promise.allSettled(jobs)) if (r.status === 'rejected') console.error('[siap]', r.reason?.message ?? r.reason);
  return jobs.length > 0;
}
