import { createHash } from 'node:crypto';
import {
  FieldValue,
  type DocumentData,
  type Firestore,
} from 'firebase-admin/firestore';
import { ApiError } from './http.js';
import { cancelOrder, recordPayment } from './orders.js';
import { tellCustomer } from './customer-notice.js';
import { tellNewOrder } from './push.js';

const HOLD_MINUTES = 35;

const production = () => process.env.MIDTRANS_IS_PRODUCTION === 'true';
const host = (kind: 'app' | 'api') =>
  `https://${kind}.${production() ? '' : 'sandbox.'}midtrans.com`;

/** Kunci dari environment, atau yang diisi admin di Moora POS. */
async function serverKey(db: Firestore): Promise<string> {
  const key =
    process.env.MIDTRANS_SERVER_KEY ||
    (await db.doc('private/midtrans').get()).get('server_key');
  if (!key)
    throw new ApiError(
      503,
      'Pembayaran online belum tersedia. Pilih bayar di kasir.',
    );
  return key;
}

async function call(db: Firestore, url: string, init: RequestInit = {}) {
  const key = await serverKey(db);
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(15_000),
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Basic ${Buffer.from(`${key}:`).toString('base64')}`,
      ...init.headers,
    },
  }).catch(() => {
    throw new ApiError(502, 'Midtrans tidak bisa dihubungi. Coba lagi.');
  });
  return { response, data: (await response.json().catch(() => ({}))) as any };
}

const CHANNELS: Record<string, string[]> = {
  qris: ['other_qris', 'gopay'],
  transfer: [
    'bca_va',
    'bni_va',
    'bri_va',
    'permata_va',
    'cimb_va',
    'echannel',
    'other_va',
  ],
  'e-wallet': ['gopay', 'shopeepay', 'other_qris'],
};
const PRIVATE = (id: string) => `self_order_private/${id}`;

/** Jumlah tagihan diambil dari pesanan di database, bukan dari pelanggan. */
export async function startPayment(
  db: Firestore,
  id: string,
  split: number,
  channel: string | null,
  webhook: string,
) {
  const order = (await db.doc(`transactions/${id}`).get()).data();
  if (!order || order.source !== 'self_order')
    throw new ApiError(404, 'Pesanan tidak ditemukan.');
  if (order.status !== 'belum lunas')
    throw new ApiError(
      409,
      order.status === 'lunas'
        ? 'Pesanan ini sudah lunas.'
        : 'Pesanan ini sudah dibatalkan.',
    );
  const portion = split > 0 ? order.split?.[split - 1] : null;
  if (split > 0 && !portion)
    throw new ApiError(400, 'Bagian tagihan tidak ditemukan.');
  if (split > 0 && order.payments?.some((p: any) => p.split === split))
    throw new ApiError(409, 'Bagian ini sudah dibayar.');
  const amount = Math.round(
    portion ? portion.amount : order.total - (order.payment_amount || 0),
  );
  if (amount < 1)
    throw new ApiError(409, 'Tidak ada tagihan yang perlu dibayar.');

  const category = (
    await db.doc(`payment_methods/${order.payment_method_id}`).get()
  ).get('category') as string | undefined;
  const allowed = order.split ? CHANNELS.qris : CHANNELS[category ?? ''];
  const ref = `${id}-${split}-${Date.now().toString(36)}`;
  await db
    .doc(PRIVATE(id))
    .set(
      { attempts: FieldValue.arrayUnion({ ref, split, amount }) },
      { merge: true },
    );
  const { response, data } = await call(
    db,
    `${host('app')}/snap/v1/transactions`,
    {
      method: 'POST',
      headers: { 'X-Override-Notification': webhook },
      body: JSON.stringify({
        transaction_details: { order_id: ref, gross_amount: amount },
        item_details: [
          {
            id: order.receipt_number,
            name: `Pesanan ${order.receipt_number}`.slice(0, 50),
            price: amount,
            quantity: 1,
          },
        ],
        customer_details: {
          first_name: String(order.customer_name).slice(0, 50),
        },
        ...(channel && allowed?.includes(channel)
          ? { enabled_payments: [channel] }
          : allowed
            ? { enabled_payments: allowed }
            : {}),
        expiry: { unit: 'minutes', duration: 30 },
      }),
    },
  );
  if (!response.ok || !data.token) {
    console.error('[midtrans]', response.status, data.error_messages);
    throw new ApiError(502, 'Midtrans menolak pembayaran. Coba metode lain.');
  }
  return {
    token: data.token as string,
    clientKey:
      process.env.MIDTRANS_CLIENT_KEY ||
      process.env.VITE_MIDTRANS_CLIENT_KEY ||
      '',
    production: production(),
  };
}

const LABEL: Record<string, string> = {
  qris: 'QRIS',
  gopay: 'GoPay',
  shopeepay: 'ShopeePay',
  bank_transfer: 'Transfer bank',
  echannel: 'Mandiri Bill',
  credit_card: 'Kartu',
  cstore: 'Gerai',
};
const settled = (s: any) =>
  s.transaction_status === 'settlement' ||
  (s.transaction_status === 'capture' &&
    s.fraud_status !== 'challenge' &&
    s.fraud_status !== 'deny');

/** Menanyakan langsung ke Midtrans, lalu mencatat yang benar-benar sudah dibayar. */
export async function syncPayments(
  db: Firestore,
  id: string,
): Promise<{ order: DocumentData; waiting: boolean }> {
  const [orderDoc, secret] = await Promise.all([
    db.doc(`transactions/${id}`).get(),
    db.doc(PRIVATE(id)).get(),
  ]);
  let order = orderDoc.data();
  if (!order) throw new ApiError(404, 'Pesanan tidak ditemukan.');
  const done = new Set((order.payments ?? []).map((p: any) => p.ref));
  const open = (
    (secret.get('attempts') ?? []) as {
      ref: string;
      split: number;
      amount: number;
    }[]
  )
    .filter((a) => !done.has(a.ref))
    .slice(-8);
  let waiting = false;
  const states = await Promise.all(
    open.map((a) =>
      call(db, `${host('api')}/v2/${a.ref}/status`).then((r) => ({
        a,
        s: r.data,
      })),
    ),
  );
  for (const { a, s } of states) {
    if (s.transaction_status === 'pending') waiting = true;
    if (
      !settled(s) ||
      s.order_id !== a.ref ||
      Math.round(Number(s.gross_amount)) !== a.amount
    )
      continue;
    const label = LABEL[s.payment_type] ?? 'Online';
    const before = order.status;
    order = await recordPayment(db, id, {
      ref: a.ref,
      split: a.split,
      amount: a.amount,
      method: a.split ? `${label} (Split ${a.split})` : label,
    });
    // Pesanan online baru dikabarkan ke kasir setelah uangnya benar-benar masuk.
    if (
      before === 'belum lunas' &&
      order.status === 'lunas' &&
      order.payment_channel === 'online'
    )
      // Halaman pelanggan sering sudah ditutup saat uang dari bank baru masuk.
      await Promise.all([
        tellNewOrder(db, { ...order, id }),
        tellCustomer(db, id),
      ]);
  }
  // Pesanan online yang ditinggal dilepas supaya stoknya bisa dijual lagi.
  const age = (Date.now() - Date.parse(order.date)) / 60_000;
  if (
    !waiting &&
    age > HOLD_MINUTES &&
    order.payment_channel === 'online' &&
    order.status === 'belum lunas' &&
    order.kitchen_status === 'pending' &&
    !order.payments?.length
  ) {
    order = await cancelOrder(db, id, 'Waktu pembayaran habis');
  }
  return { order, waiting };
}

/** Pemberitahuan Midtrans hanya dipercaya bila tanda tangannya cocok. */
export async function verifyNotice(db: Firestore, body: any): Promise<string> {
  const expected = createHash('sha512')
    .update(
      `${body?.order_id}${body?.status_code}${body?.gross_amount}${await serverKey(db)}`,
    )
    .digest('hex');
  if (body?.signature_key !== expected)
    throw new ApiError(403, 'Tanda tangan tidak cocok.');
  return String(body.order_id).slice(0, 36);
}
