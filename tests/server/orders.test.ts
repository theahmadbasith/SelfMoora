import { createHash, randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { publicMenu, servingOutlet } from '../../server/catalog';
import { database } from '../../server/firebase';
import {
  startPayment,
  syncPayments,
  verifyNotice,
} from '../../server/midtrans';
import {
  cancelOrder,
  createOrder,
  publicOrder,
  recordPayment,
} from '../../server/orders';
import { followOrder, tellCustomer } from '../../server/customer-notice';

type Answer = { success: boolean; error?: { code: string } };
const answer = vi.hoisted(() =>
  vi.fn((_token: string): any => ({ success: true })),
);
const send = vi.hoisted(() =>
  vi.fn(async ({ tokens }: any) => {
    const responses: Answer[] = tokens.map((token: string) => answer(token));
    return {
      responses,
      successCount: responses.filter((r) => r.success).length,
    };
  }),
);
vi.mock('firebase-admin/messaging', () => ({
  getMessaging: () => ({ sendEachForMulticast: send }),
}));

const db = database();
const wipe = () =>
  fetch(
    `http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${process.env.GCLOUD_PROJECT || 'demo-moora'}/databases/(default)/documents`,
    { method: 'DELETE' },
  );

const body = (extra: object = {}) => ({
  id: randomUUID(),
  outletId: 'o1',
  customerName: 'Sari',
  table: 'Lantai 1 - 3',
  methodId: 'tunai',
  items: [
    {
      productId: 'kopi',
      quantity: 2,
      variants: [{ groupName: 'Ukuran', optionName: 'Besar' }],
    },
  ],
  ...extra,
});
const stock = async () =>
  (await db.doc('outlet_products/o1_kopi').get()).get('stock');
const read = async (path: string) => (await db.doc(path).get()).data();

beforeEach(async () => {
  answer.mockReset().mockReturnValue({ success: true });
  await wipe();
  const batch = db.batch();
  batch.set(db.doc('store_settings/s'), {
    store_name: 'Kedai',
    enable_tax: false,
    secret_note: 'internal',
  });
  batch.set(db.doc('outlets/o1'), {
    name: 'Pusat',
    code: 'PST',
    self_order_enabled: true,
    kitchen_enabled: true,
    tables: ['Lantai 1 - 3'],
    is_active: true,
  });
  batch.set(db.doc('outlets/o2'), {
    name: 'Cabang',
    self_order_enabled: false,
  });
  batch.set(db.doc('categories/c'), { name: 'Minuman' });
  batch.set(db.doc('products/kopi'), {
    name: 'Kopi',
    price: 9_000,
    hpp: 4_000,
    stock: 0,
    category_id: 'c',
    variants: [
      {
        name: 'Ukuran',
        type: 'single',
        required: true,
        options: [
          { name: 'Besar', price: 3_000 },
          { name: 'Kecil', price: 0 },
        ],
      },
    ],
  });
  batch.set(db.doc('products/teh'), {
    name: 'Teh',
    price: 5_000,
    hpp: 1_000,
    stock: 9,
    category_id: 'c',
  });
  batch.set(db.doc('outlet_products/o1_kopi'), {
    outlet_id: 'o1',
    product_id: 'kopi',
    is_active: true,
    price: 10_000,
    stock: 5,
  });
  batch.set(db.doc('payment_methods/tunai'), {
    name: 'Tunai',
    category: 'tunai',
    provider: 'manual',
  });
  batch.set(db.doc('payment_methods/qris'), {
    name: 'QRIS',
    category: 'qris',
    provider: 'midtrans',
  });
  batch.set(db.doc('vouchers/v'), {
    code: 'HEMAT',
    type: 'nominal',
    value: 6_000,
    is_active: true,
  });
  batch.set(db.doc('vouchers/p'), {
    code: 'PAGI',
    type: 'percentage',
    value: 10,
    is_active: true,
    show_in_customer_app: true,
    valid_until: '2099-12-31T23:59:59+07:00',
  });
  batch.set(db.doc('vouchers/x'), {
    code: 'LAMA',
    type: 'nominal',
    value: 6_000,
    is_active: false,
  });
  batch.set(db.doc('private/midtrans'), { server_key: 'kunci-tes' });
  await batch.commit();
});
afterEach(() => vi.unstubAllGlobals());

describe('menu', () => {
  it('memakai harga outlet dan tidak membocorkan HPP atau kolom internal', async () => {
    const menu = await publicMenu(db, await servingOutlet(db, 'o1'));
    expect(menu.products.map((p) => [p.id, p.price, p.stock])).toEqual([
      ['kopi', 10_000, 5],
    ]);
    expect(menu.vouchers).toMatchObject([
      { code: 'PAGI', valid_until: '2099-12-31T16:59:59.000Z' },
    ]);
    const text = JSON.stringify(menu);
    for (const hidden of ['hpp', 'secret_note', 'LAMA', 'HEMAT', 'kunci-tes'])
      expect(text).not.toContain(hidden);
  });
  it('harga terjadwal sama di menu dan di pesanan, tanpa mengubah harga varian', async () => {
    const rule = {
      name: 'Jam tenang',
      type: 'percentage',
      value: 50,
      scope: 'product',
      target_ids: ['kopi'],
      outlet_ids: ['o1'],
      days: [],
      is_active: true,
    };
    await db.doc('price_rules/r').set(rule);
    await db
      .doc('price_rules/mati')
      .set({ ...rule, value: 90, is_active: false });
    const menu = await publicMenu(db, await servingOutlet(db, 'o1'));
    expect(menu.products).toMatchObject([
      {
        id: 'kopi',
        price: 5_000,
        normal_price: 10_000,
        price_rule: 'Jam tenang',
      },
    ]);
    // Dua kopi besar: (5.000 + 3.000) x 2.
    const order = await createOrder(db, body({ expectedTotal: 16_000 }));
    expect(order.total).toBe(16_000);
    await expect(
      createOrder(db, body({ expectedTotal: 26_000 })),
    ).rejects.toThrow('Harga baru saja berubah');
  });
  it('menolak outlet yang self ordernya mati', async () => {
    await expect(servingOutlet(db, 'o2')).rejects.toThrow('belum melayani');
  });
});

describe('membuat pesanan', () => {
  it('menghitung harga dari database, mengurangi stok, dan membuat dokumen status', async () => {
    const b = body({
      items: [
        {
          productId: 'kopi',
          quantity: 2,
          price: 1,
          variants: [
            { groupName: 'Ukuran', optionName: 'Besar', price: -9_999 },
          ],
        },
      ],
    });
    const order = await createOrder(db, b);
    expect(order).toMatchObject({
      total: 26_000,
      profit: 18_000,
      status: 'belum lunas',
      kitchen_status: 'pending',
      outlet_id: 'o1',
      source: 'self_order',
      revision: 1,
      payment_channel: 'kasir',
    });
    expect(await stock()).toBe(3);
    expect(await read(`self_order_status/${b.id}`)).toMatchObject({
      status: 'belum lunas',
      kitchen_status: 'pending',
      outlet_id: 'o1',
    });
    expect(JSON.stringify(publicOrder(order))).not.toMatch(/hpp|profit/);
  });
  it('nomor WhatsApp dicatat hanya bila outlet memintanya, dan tidak dikirim balik', async () => {
    const one = [
      {
        productId: 'kopi',
        quantity: 1,
        variants: [{ groupName: 'Ukuran', optionName: 'Kecil' }],
      },
    ];
    expect(
      (await createOrder(db, body({ items: one, whatsapp: '0812 3456 789' })))
        .whatsapp,
    ).toBeNull();
    await db.doc('outlets/o1').update({ ask_whatsapp: 'wajib' });
    await expect(createOrder(db, body({ items: one }))).rejects.toThrow(
      'wajib',
    );
    await expect(
      createOrder(db, body({ items: one, whatsapp: '12' })),
    ).rejects.toThrow('belum benar');
    const order = await createOrder(
      db,
      body({ items: one, whatsapp: '0812 3456 789' }),
    );
    expect(order.whatsapp).toBe('628123456789');
    expect(publicOrder(order)).not.toHaveProperty('whatsapp');
    await db.doc('outlets/o1').update({ ask_whatsapp: 'opsional' });
    expect((await createOrder(db, body({ items: one }))).whatsapp).toBeNull();
  });
  it('pengiriman ulang tidak membuat pesanan ganda', async () => {
    const b = body();
    await createOrder(db, b);
    await createOrder(db, b);
    expect(await stock()).toBe(3);
    expect((await db.collection('transactions').get()).size).toBe(1);
  });
  it('dua pembeli tidak bisa mengambil stok terakhir bersamaan', async () => {
    const four = () =>
      createOrder(
        db,
        body({
          items: [
            {
              productId: 'kopi',
              quantity: 4,
              variants: [{ groupName: 'Ukuran', optionName: 'Kecil' }],
            },
          ],
        }),
      );
    const results = await Promise.allSettled([four(), four()]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await stock()).toBe(1);
  });
  it.each([
    ['meja tidak terdaftar', { table: 'Lantai 9 - 9' }, 'Meja tidak terdaftar'],
    [
      'varian wajib kosong',
      { items: [{ productId: 'kopi', quantity: 1 }] },
      'Pilih Ukuran',
    ],
    [
      'varian tidak ada',
      {
        items: [
          {
            productId: 'kopi',
            quantity: 1,
            variants: [{ groupName: 'Ukuran', optionName: 'Raksasa' }],
          },
        ],
      },
      'sudah tidak ada',
    ],
    [
      'menu di luar outlet',
      { items: [{ productId: 'teh', quantity: 1 }] },
      'tidak dijual',
    ],
    [
      'jumlah negatif',
      { items: [{ productId: 'kopi', quantity: -1 }] },
      'Jumlah menu',
    ],
    ['voucher mati', { voucherCode: 'LAMA' }, 'tidak berlaku'],
    ['tanpa nama', { customerName: ' ' }, 'Nama pemesan'],
    ['harga berubah', { expectedTotal: 20_000 }, 'Harga baru saja berubah'],
    ['metode tidak ada', { methodId: 'gratis' }, 'Metode pembayaran'],
  ])('menolak: %s', async (_name, extra, message) => {
    await expect(createOrder(db, body(extra))).rejects.toThrow(message);
    expect(await stock()).toBe(5);
  });
  it('menolak saat outlet tutup', async () => {
    await db.doc('outlets/o1').update({ self_order_open: false });
    await expect(createOrder(db, body())).rejects.toThrow(
      'tidak menerima pesanan',
    );
  });
  it('voucher dengan belanja minimal ditolak saat total yang diharapkan keliru', async () => {
    await db.doc('vouchers/m').set({
      code: 'BESAR',
      type: 'percentage',
      value: 50,
      is_active: true,
      min_spend: 1_000_000,
    });
    await db.doc('vouchers/n').set({
      code: 'NANTI',
      type: 'nominal',
      value: 1_000,
      is_active: true,
      valid_from: '2099-01-01T00:00:00+07:00',
    });
    expect(
      (
        await createOrder(
          db,
          body({ voucherCode: 'besar', expectedTotal: undefined }),
        )
      ).total,
    ).toBe(26_000);
    await expect(
      createOrder(db, body({ voucherCode: 'nanti' })),
    ).rejects.toThrow('tidak berlaku');
  });
  it('voucher mengurangi total', async () => {
    expect((await createOrder(db, body({ voucherCode: 'hemat' }))).total).toBe(
      20_000,
    );
  });
});

describe('nomor antrian dan tempat', () => {
  it('nomor antrian berurutan per outlet per hari', async () => {
    const first = await createOrder(db, body({ table: '' }));
    const second = await createOrder(db, body());
    expect([first.queue_number, second.queue_number]).toEqual(['W1', 'W2']);
  });
  // Vercel bisa menjalankan beberapa server sekaligus, jadi perebutannya diuji lintas server juga.
  it.for([1, 3])(
    '25 pelanggan memesan bersamaan lewat %i server: nomor tidak kembar dan stok tepat habis',
    { timeout: 60_000, repeats: 2 },
    async (count) => {
      const servers: (typeof createOrder)[] = [];
      for (let i = 0; i < count; i++) {
        vi.resetModules();
        servers.push((await import('../../server/orders')).createOrder);
      }
      await db.doc('outlet_products/o1_kopi').update({ stock: 20 });
      const order = () =>
        body({
          items: [
            {
              productId: 'kopi',
              quantity: 1,
              variants: [{ groupName: 'Ukuran', optionName: 'Besar' }],
            },
          ],
        });
      const results = await Promise.allSettled(
        Array.from({ length: 25 }, (_, i) => servers[i % count](db, order())),
      );
      const saved = results.flatMap((r) =>
        r.status === 'fulfilled' ? [r.value.queue_number] : [],
      );
      const refused = results.flatMap((r) =>
        r.status === 'rejected' ? [String(r.reason.message)] : [],
      );
      expect(refused).toHaveLength(5);
      for (const reason of refused) expect(reason).toContain('sudah habis');
      expect(new Set(saved).size).toBe(20);
      expect(await stock()).toBe(0);
    },
  );
  it('outlet antrian menerima makan di tempat tanpa meja, outlet bermeja tidak', async () => {
    await expect(
      createOrder(db, body({ table: 'Makan di Tempat' })),
    ).rejects.toThrow('Meja tidak terdaftar');
    await db.doc('outlets/o1').update({ service_mode: 'antrian' });
    await expect(createOrder(db, body())).rejects.toThrow(
      'Meja tidak terdaftar',
    );
    expect(
      (await createOrder(db, body({ table: 'Makan di Tempat' }))).table_number,
    ).toBe('Makan di Tempat');
  });
});

describe('pembatalan', () => {
  it('mengembalikan stok satu kali', async () => {
    const b = body();
    await createOrder(db, b);
    await cancelOrder(db, b.id);
    await cancelOrder(db, b.id);
    expect(await stock()).toBe(5);
    expect(await read(`self_order_status/${b.id}`)).toMatchObject({
      status: 'batal',
    });
  });
  it('menolak pesanan yang sudah dikerjakan', async () => {
    const b = body();
    await createOrder(db, b);
    await db.doc(`transactions/${b.id}`).update({ kitchen_status: 'dimasak' });
    await expect(cancelOrder(db, b.id)).rejects.toThrow('sudah diproses');
  });
});

describe('pembayaran online', () => {
  const sent: any[] = [];
  const answers: Record<string, any> = {};
  beforeEach(() => {
    sent.length = 0;
    for (const k of Object.keys(answers)) delete answers[k];
    const real = globalThis.fetch;
    vi.stubGlobal('fetch', async (url: string, init?: any) => {
      if (!String(url).includes('midtrans.com')) return real(url, init);
      if (String(url).includes('/snap/')) {
        sent.push(JSON.parse(init.body));
        return new Response(JSON.stringify({ token: 't' }), { status: 201 });
      }
      const ref = String(url).split('/v2/')[1].split('/')[0];
      return new Response(
        JSON.stringify(answers[ref] ?? { status_code: '404' }),
      );
    });
  });
  const pay = (ref: string, amount: number, extra = {}) => {
    answers[ref] = {
      order_id: ref,
      transaction_status: 'settlement',
      payment_type: 'qris',
      gross_amount: `${amount}.00`,
      ...extra,
    };
  };

  it('menagih jumlah dari database lalu mencatat lunas tepat satu kali', async () => {
    const b = body({ methodId: 'qris' });
    const order = await createOrder(db, b);
    await startPayment(db, b.id, 0, null, 'https://contoh/api/midtrans');
    const { order_id: ref, gross_amount } = sent[0].transaction_details;
    expect(gross_amount).toBe(order.total);
    expect((await syncPayments(db, b.id)).order.status).toBe('belum lunas');
    pay(ref, order.total);
    await Promise.all([syncPayments(db, b.id), syncPayments(db, b.id)]);
    const saved = await read(`transactions/${b.id}`);
    expect(saved).toMatchObject({
      status: 'lunas',
      kitchen_status: 'diproses',
      payment_amount: order.total,
    });
    expect(saved!.payments).toHaveLength(1);
    expect(await read(`daily_stats/o1_${order.business_date}`)).toMatchObject({
      total: order.total,
      count: 1,
    });
  });
  it('mengabaikan nominal yang tidak cocok dan pembayaran yang gagal', async () => {
    const b = body({ methodId: 'qris' });
    const order = await createOrder(db, b);
    await startPayment(db, b.id, 0, null, 'x');
    const ref = sent[0].transaction_details.order_id;
    pay(ref, 1);
    expect((await syncPayments(db, b.id)).order.status).toBe('belum lunas');
    pay(ref, order.total, { transaction_status: 'expire' });
    expect((await syncPayments(db, b.id)).order.status).toBe('belum lunas');
  });
  it('split bill lunas setelah semua bagian dibayar', async () => {
    const b = body({
      split: [
        { amount: 13_000, method: 'qris' },
        { amount: 13_000, method: 'qris' },
      ],
    });
    await createOrder(db, b);
    for (const part of [1, 2]) {
      await startPayment(db, b.id, part, null, 'x');
      pay(sent[part - 1].transaction_details.order_id, 13_000);
      expect((await syncPayments(db, b.id)).order.status).toBe(
        part === 1 ? 'belum lunas' : 'lunas',
      );
    }
    await expect(startPayment(db, b.id, 1, null, 'x')).rejects.toThrow(
      'sudah lunas',
    );
  });
  it('split bill dengan bagian tunai langsung tampil ke kasir', async () => {
    const order = await createOrder(
      db,
      body({
        split: [
          { amount: 13_000, method: 'qris' },
          { amount: 13_000, method: 'tunai' },
        ],
      }),
    );
    expect(order.payment_channel).toBe('kasir');
  });
  it('pesanan online yang ditinggal dibatalkan dan stoknya kembali', async () => {
    const b = body({ methodId: 'qris' });
    await createOrder(db, b);
    await db
      .doc(`transactions/${b.id}`)
      .update({ date: new Date(Date.now() - 40 * 60_000).toISOString() });
    expect((await syncPayments(db, b.id)).order.status).toBe('batal');
    expect(await stock()).toBe(5);
  });
  it('uang yang masuk setelah batal ditandai untuk dikembalikan', async () => {
    const b = body({ methodId: 'qris' });
    await createOrder(db, b);
    await cancelOrder(db, b.id);
    const order = await recordPayment(db, b.id, {
      ref: 'r',
      split: 0,
      amount: 26_000,
      method: 'QRIS',
    });
    expect(order.status).toBe('batal');
    expect(order.remarks).toContain('kembalikan dananya');
  });
  it('menolak pemberitahuan dengan tanda tangan palsu', async () => {
    const notice = {
      order_id: `${randomUUID()}-0-a`,
      status_code: '200',
      gross_amount: '26000.00',
    };
    await expect(
      verifyNotice(db, { ...notice, signature_key: 'palsu' }),
    ).rejects.toThrow('tidak cocok');
    const signature_key = createHash('sha512')
      .update(`${notice.order_id}200${notice.gross_amount}kunci-tes`)
      .digest('hex');
    expect(await verifyNotice(db, { ...notice, signature_key })).toBe(
      notice.order_id.slice(0, 36),
    );
  });
});

describe('kabar untuk pelanggan', () => {
  const ordered = async (...tokens: string[]) => {
    const b = body();
    await createOrder(db, b);
    for (const token of tokens) await followOrder(db, b.id, token);
    send.mockClear();
    return b.id;
  };
  const stage = (id: string, kitchen_status: string) =>
    db.doc(`transactions/${id}`).update({ kitchen_status });

  it('terkirim sekali untuk tiap tahap', async () => {
    const id = await ordered('ponsel');
    expect((await tellCustomer(db, id)).stage).toBeNull();
    await stage(id, 'dimasak');
    expect(await tellCustomer(db, id)).toMatchObject({ sent: true });
    expect(await tellCustomer(db, id)).toMatchObject({ sent: false });
    await stage(id, 'siap');
    expect(await tellCustomer(db, id)).toMatchObject({
      sent: true,
      stage: 'siap',
    });
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1][0]).toMatchObject({
      tokens: ['ponsel'],
      data: { title: 'Pesanan Anda siap', stage: 'siap', tag: id },
    });
  });

  it('tidak dobel walau kasir, dapur, dan pelanggan memintanya bersamaan', async () => {
    const id = await ordered('ponsel');
    await stage(id, 'siap');
    const results = await Promise.all(
      Array.from({ length: 6 }, () => tellCustomer(db, id)),
    );
    expect(results.filter((r) => r.sent)).toHaveLength(1);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('sampai ke semua perangkat dan membuang yang sudah tidak ada', async () => {
    const id = await ordered('ponsel', 'mati', 'ponsel');
    answer.mockImplementation((token) =>
      token === 'mati'
        ? {
            success: false,
            error: { code: 'messaging/registration-token-not-registered' },
          }
        : { success: true },
    );
    await stage(id, 'siap');
    expect((await tellCustomer(db, id)).sent).toBe(true);
    expect(send.mock.calls[0][0].tokens).toEqual(['ponsel', 'mati']);
    expect((await read(`self_order_private/${id}`))?.tokens).toEqual([
      'ponsel',
    ]);
  });

  it('boleh dicoba lagi setelah gangguan sementara', async () => {
    const id = await ordered('ponsel');
    await stage(id, 'siap');
    answer.mockReturnValueOnce({
      success: false,
      error: { code: 'messaging/internal-error' },
    });
    expect(await tellCustomer(db, id)).toMatchObject({
      sent: false,
      retry: true,
    });
    expect(await tellCustomer(db, id)).toMatchObject({ sent: true });
  });

  it('tetap mengenali alamat dari versi lama', async () => {
    const id = await ordered();
    await db
      .doc(`self_order_private/${id}`)
      .set({ token: 'lama' }, { merge: true });
    await stage(id, 'siap');
    expect((await tellCustomer(db, id)).sent).toBe(true);
  });

  it('menolak pesanan yang bukan dari web', async () => {
    await expect(tellCustomer(db, randomUUID())).rejects.toThrow(
      'tidak ditemukan',
    );
  });
});
