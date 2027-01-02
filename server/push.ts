import type { DocumentData, Firestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { placeText } from '../shared/place.js';

type StaffModule = 'activeOrders' | 'kitchen';
export interface StaffNotice {
  title: string;
  body: string;
  url: string;
  /** Kabar dengan penanda sama saling menggantikan di layar. */ tag: string;
  kind: 'pesanan' | 'dapur' | 'pelayan';
}

const CHUNK = 30;
export const GONE = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument',
]);

/** Akun aktif yang bertugas di outlet ini. Hak aksesnya dibaca saat itu juga, bukan dari catatan perangkat. */
export async function staffOf(
  db: Firestore,
  outletId: string,
  modules: StaffModule[],
): Promise<string[]> {
  const [local, admins] = await Promise.all([
    db
      .collection('accounts')
      .where('outlet_ids', 'array-contains', outletId)
      .get(),
    db.collection('accounts').where('role', '==', 'admin').get(),
  ]);
  const works = (account: DocumentData) =>
    account.role === 'admin' ||
    modules.some((module) => !!account.access?.[outletId]?.[module]);
  return [
    ...new Map(
      [...local.docs, ...admins.docs].map((doc) => [doc.id, doc.data()]),
    ).entries(),
  ]
    .filter(([, account]) => account.is_active === true && works(account))
    .map(([id]) => id);
}

/** Mengabari perangkat kasir walau aplikasinya tertutup. Kegagalan di sini tidak boleh menggagalkan pesanan. */
export async function tellStaff(
  db: Firestore,
  outletId: string,
  notice: StaffNotice,
  modules: StaffModule[] = ['activeOrders'],
): Promise<number> {
  try {
    const staff = await staffOf(db, outletId, modules);
    if (!staff.length) return 0;
    const groups = Array.from(
      { length: Math.ceil(staff.length / CHUNK) },
      (_, index) => staff.slice(index * CHUNK, (index + 1) * CHUNK),
    );
    const devices = (
      await Promise.all(
        groups.map((uids) =>
          db.collection('devices').where('uid', 'in', uids).get(),
        ),
      )
    )
      .flatMap((snap) => snap.docs)
      .filter((doc) => doc.get('token'))
      .slice(0, 500);
    if (!devices.length) return 0;
    const result = await getMessaging().sendEachForMulticast({
      tokens: devices.map((doc) => doc.get('token') as string),
      data: { ...notice },
      android: { priority: 'high', ttl: 600_000 },
      webpush: { headers: { Urgency: 'high', TTL: '600' } },
    });
    // Perangkat yang sudah menghapus aplikasinya dibuang supaya daftar tidak menumpuk.
    const gone = devices.filter((_, index) =>
      GONE.has(result.responses[index].error?.code ?? ''),
    );
    await Promise.all(gone.map((doc) => doc.ref.delete()));
    return result.successCount;
  } catch (e) {
    console.error('[kabar kasir]', (e as Error).message);
    return 0;
  }
}

const rupiah = (amount: number): string =>
  `Rp ${Math.round(amount).toLocaleString('id-ID')}`;

/** Pesanan web yang sudah boleh dikerjakan kasir. Yang menunggu pembayaran online belum dikabarkan. */
export function tellNewOrder(
  db: Firestore,
  order: DocumentData,
): Promise<number> {
  const paid = order.status === 'lunas';
  return tellStaff(
    db,
    order.outlet_id,
    {
      kind: 'pesanan',
      tag: order.id,
      url: '/admin/orders',
      title: `Pesanan web ${order.queue_number ?? order.receipt_number}`,
      body: [
        order.customer_name,
        placeText(order.table_number),
        rupiah(order.total),
        paid ? 'sudah dibayar' : 'bayar di kasir',
      ]
        .filter(Boolean)
        .join(', '),
    },
    paid && order.needs_kitchen
      ? ['activeOrders', 'kitchen']
      : ['activeOrders'],
  );
}
