import {
  FieldValue,
  type DocumentData,
  type Firestore,
} from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { noticeFor, type NoticeStage } from '../shared/notice.js';
import { placeOf } from '../shared/place.js';
import { ApiError } from './http.js';
import { GONE } from './push.js';

const PRIVATE = (id: string) => `self_order_private/${id}`;
/** Pelanggan bisa memantau dari ponsel dan tablet. Lebih dari ini tidak wajar untuk satu pesanan. */
const MAX_DEVICES = 5;
/** Kabar yang terlambat lebih lama dari ini sudah tidak berguna bagi pelanggan. */
const TTL_SECONDS: Record<NoticeStage, string> = {
  lunas: '900',
  dimasak: '900',
  siap: '3600',
  batal: '3600',
};

export interface NoticeResult {
  sent: boolean;
  stage: NoticeStage | null;
  /** Kabarnya belum sampai karena gangguan sementara, jadi pemanggil boleh mencoba lagi. */
  retry: boolean;
}

const tokensOf = (secret: DocumentData | undefined): string[] => [
  ...new Set(
    [...(Array.isArray(secret?.tokens) ? secret.tokens : []), secret?.token]
      .filter((token): token is string => typeof token === 'string' && !!token)
      .slice(0, MAX_DEVICES),
  ),
];

/** Menyimpan alamat kabar perangkat pelanggan. Alamat terlama dibuang bila sudah penuh. */
export async function followOrder(
  db: Firestore,
  id: string,
  token: string,
): Promise<void> {
  const order = await db.doc(`transactions/${id}`).get();
  if (order.get('source') !== 'self_order')
    throw new ApiError(404, 'Pesanan tidak ditemukan.');
  const ref = db.doc(PRIVATE(id));
  await db.runTransaction(async (tx) => {
    const known = tokensOf((await tx.get(ref)).data());
    if (known.includes(token)) return;
    tx.set(
      ref,
      {
        tokens: [...known, token].slice(-MAX_DEVICES),
        token: FieldValue.delete(),
      },
      { merge: true },
    );
  });
}

/**
 * Mengabari semua perangkat pelanggan tentang tahap pesanan saat ini. Tahapnya dibaca dari database, bukan dari
 * pemanggil, dan tiap tahap hanya dikirim sekali walau kasir, dapur, dan halaman pelanggan memintanya bersamaan.
 */
export async function tellCustomer(
  db: Firestore,
  id: string,
): Promise<NoticeResult> {
  const order = (await db.doc(`transactions/${id}`).get()).data();
  if (!order || order.source !== 'self_order')
    throw new ApiError(404, 'Pesanan tidak ditemukan.');
  const outlet = await db.doc(`outlets/${order.outlet_id}`).get();
  const notice = noticeFor({
    status: order.status,
    kitchenStatus: order.kitchen_status,
    queue: order.queue_number ?? order.receipt_number,
    pickup:
      outlet.get('delivery_mode') === 'ambil' ||
      !placeOf(order.table_number).table,
  });
  if (!notice) return { sent: false, stage: null, retry: false };
  const { stage } = notice;

  const ref = db.doc(PRIVATE(id));
  const tokens = await db.runTransaction(async (tx) => {
    const secret = (await tx.get(ref)).data();
    if (secret?.told?.[stage]) return [];
    const list = tokensOf(secret);
    if (list.length)
      tx.set(
        ref,
        { told: { [stage]: new Date().toISOString() } },
        { merge: true },
      );
    return list;
  });
  if (!tokens.length) return { sent: false, stage, retry: false };

  const release = () =>
    ref.update({ [`told.${stage}`]: FieldValue.delete() }).catch(() => null);
  try {
    const result = await getMessaging().sendEachForMulticast({
      tokens,
      data: {
        title: notice.title,
        body: notice.body,
        stage,
        url: '/?view=tracking',
        tag: id,
      },
      webpush: { headers: { Urgency: 'high', TTL: TTL_SECONDS[stage] } },
    });
    const gone = tokens.filter((_, index) =>
      GONE.has(result.responses[index].error?.code ?? ''),
    );
    if (gone.length)
      await ref.update({ tokens: FieldValue.arrayRemove(...gone) });
    const sent = result.successCount > 0;
    const retry = !sent && gone.length < tokens.length;
    if (retry) await release();
    return { sent, stage, retry };
  } catch (e) {
    console.error('[kabar pelanggan]', (e as Error).message);
    await release();
    return { sent: false, stage, retry: true };
  }
}
