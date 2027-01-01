/** Kabar ke perangkat kasir dan dapur, serta jadwal tayang banner. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bannerShown, publicMenu, servingOutlet } from '../../server/catalog';
import { database } from '../../server/firebase';
import { staffOf, tellNewOrder, tellStaff } from '../../server/push';

interface Message {
  tokens: string[];
  data: Record<string, string>;
}
const multicast = vi.hoisted(() => vi.fn());
vi.mock('firebase-admin/messaging', () => ({
  getMessaging: () => ({ sendEachForMulticast: multicast }),
}));

const db = database();
const wipe = () =>
  fetch(
    `http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${process.env.GCLOUD_PROJECT || 'demo-moora'}/databases/(default)/documents`,
    { method: 'DELETE' },
  );
const sent = (): Message => multicast.mock.calls.at(-1)![0];
const delivered = (message: Message) => ({
  successCount: message.tokens.length,
  responses: message.tokens.map(() => ({ success: true })),
});

const account = (role: string, outlets: string[], modules: string[] = []) => ({
  role,
  outlet_ids: outlets,
  is_active: true,
  access: Object.fromEntries(
    outlets.map((id) => [
      id,
      Object.fromEntries(modules.map((module) => [module, 'edit'])),
    ]),
  ),
});
const notice = {
  title: 'Halo',
  body: 'Isi',
  url: '/admin/orders',
  tag: 't',
  kind: 'pesanan' as const,
};

beforeEach(async () => {
  multicast.mockReset().mockImplementation(async (m: Message) => delivered(m));
  await wipe();
  const batch = db.batch();
  const accounts = {
    admin: account('admin', []),
    kasir: account('kasir', ['o1'], ['activeOrders']),
    dapur: account('dapur', ['o1'], ['kitchen']),
    gudang: account('kasir', ['o1'], ['stockIn']),
    cabang: account('kasir', ['o2'], ['activeOrders']),
    keluar: {
      ...account('kasir', ['o1'], ['activeOrders']),
      is_active: false,
    },
  };
  for (const [id, data] of Object.entries(accounts)) {
    batch.set(db.doc(`accounts/${id}`), data);
    batch.set(db.doc(`devices/hp-${id}`), { uid: id, token: `token-${id}` });
  }
  await batch.commit();
});
afterEach(() => vi.restoreAllMocks());

describe('siapa yang dikabari', () => {
  it('akun aktif yang bertugas di outlet itu, ditambah admin', async () => {
    expect((await staffOf(db, 'o1', ['activeOrders'])).sort()).toEqual([
      'admin',
      'kasir',
    ]);
    expect((await staffOf(db, 'o1', ['kitchen'])).sort()).toEqual([
      'admin',
      'dapur',
    ]);
  });
  it('outlet lain tidak ikut terganggu', async () => {
    expect((await staffOf(db, 'o2', ['activeOrders'])).sort()).toEqual([
      'admin',
      'cabang',
    ]);
  });
  it('hak yang dicabut berlaku saat itu juga walau perangkatnya masih terdaftar', async () => {
    await db.doc('accounts/kasir').update({ access: { o1: {} } });
    await tellStaff(db, 'o1', notice);
    expect(sent().tokens).toEqual(['token-admin']);
  });
});

describe('pesanan web baru', () => {
  const order = {
    id: 'p1',
    outlet_id: 'o1',
    queue_number: 'W7',
    customer_name: 'Sari',
    table_number: 'Teras - 7',
    total: 30_800,
    status: 'belum_bayar',
    needs_kitchen: true,
  };
  it('yang belum dibayar hanya ke kasir, dengan isi yang jelas', async () => {
    expect(await tellNewOrder(db, order)).toBe(2);
    expect(sent().tokens.sort()).toEqual(['token-admin', 'token-kasir']);
    expect(sent().data).toMatchObject({
      title: 'Pesanan web W7',
      tag: 'p1',
      url: '/admin/orders',
    });
    expect(sent().data.body).toContain('Sari');
    expect(sent().data.body).toContain('Rp 30.800');
    expect(sent().data.body).toContain('bayar di kasir');
  });
  it('yang sudah lunas ikut dikabarkan ke dapur', async () => {
    await tellNewOrder(db, { ...order, status: 'lunas' });
    expect(sent().tokens).toContain('token-dapur');
    expect(sent().data.body).toContain('sudah dibayar');
  });
});

describe('perangkat', () => {
  it('yang aplikasinya sudah dihapus dikeluarkan dari daftar', async () => {
    multicast.mockImplementation(async (m: Message) => ({
      successCount: 1,
      responses: m.tokens.map((token) =>
        token === 'token-kasir'
          ? {
              success: false,
              error: { code: 'messaging/registration-token-not-registered' },
            }
          : { success: true },
      ),
    }));
    expect(await tellStaff(db, 'o1', notice)).toBe(1);
    expect((await db.doc('devices/hp-kasir').get()).exists).toBe(false);
    expect((await db.doc('devices/hp-admin').get()).exists).toBe(true);
  });
  it('gangguan layanan pesan tidak menggagalkan pesanan', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    multicast.mockRejectedValue(new Error('layanan mati'));
    await expect(tellStaff(db, 'o1', notice)).resolves.toBe(0);
  });
  it('tanpa perangkat, layanan pesan tidak dihubungi', async () => {
    await Promise.all(
      ['admin', 'kasir'].map((id) => db.doc(`devices/hp-${id}`).delete()),
    );
    expect(await tellStaff(db, 'o1', notice)).toBe(0);
    expect(multicast).not.toHaveBeenCalled();
  });
});

describe('jadwal banner', () => {
  const at = (time: string) => Date.parse(`${time}+07:00`);
  const week = { starts_at: '2027-01-04', ends_at: '2027-01-10' };
  it('hari pertama dan terakhir ikut tampil menurut waktu Jakarta', () => {
    expect(bannerShown(week, at('2027-01-03T23:59:59'))).toBe(false);
    expect(bannerShown(week, at('2027-01-04T00:00:00'))).toBe(true);
    expect(bannerShown(week, at('2027-01-10T23:59:59'))).toBe(true);
    expect(bannerShown(week, at('2027-01-11T00:00:00'))).toBe(false);
  });
  it('tanpa jadwal selalu tampil, yang dimatikan tidak pernah', () => {
    expect(bannerShown({})).toBe(true);
    expect(bannerShown({ is_active: false })).toBe(false);
  });
  it('pelanggan hanya menerima banner outletnya dan banner semua outlet', async () => {
    await db.doc('outlets/o1').set({
      name: 'Pusat',
      self_order_enabled: true,
      is_active: true,
    });
    await db.doc('banners/semua').set({ title: 'Semua', is_active: true });
    await db.doc('banners/sini').set({ title: 'Sini', outlet_id: 'o1' });
    await db.doc('banners/sana').set({ title: 'Sana', outlet_id: 'o2' });
    await db
      .doc('banners/usai')
      .set({ title: 'Usai', outlet_id: 'o1', ends_at: '2020-01-01' });
    const menu = await publicMenu(db, await servingOutlet(db, 'o1'));
    expect(menu.banners.map((banner) => banner.title).sort()).toEqual([
      'Semua',
      'Sini',
    ]);
  });
});
