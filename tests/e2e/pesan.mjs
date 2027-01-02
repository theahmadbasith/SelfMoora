/* Alur pelanggan dari pindai QR sampai pesanan siap, memakai emulator Firestore. Jalankan: npm run test:e2e */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { chromium } from 'playwright';

assert(
  process.env.FIRESTORE_EMULATOR_HOST,
  'Hanya boleh jalan dengan emulator.',
);
const out = 'hasil-e2e';
mkdirSync(out, { recursive: true });
if (!getApps().length) initializeApp({ projectId: 'demo-moora' });
const db = getFirestore();
const AXE = readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
/** Aturan aksesibilitas WCAG A dan AA pada layar yang sedang tampil. */
async function accessibility(page) {
  await page.evaluate(AXE);
  return page.evaluate(async () => {
    const { violations } = await window.axe.run(
      // Isi banner adalah rancangan pengguna, dan kabar singkat dipotret saat masih memudar.
      { exclude: ['[data-motion]', '[data-sonner-toaster]'] },
      {
        runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
        resultTypes: ['violations'],
        // Masih percobaan di axe: menganggap harga di kartu menu bagian dari nama tombolnya.
        rules: { 'label-content-name-mismatch': { enabled: false } },
      },
    );
    return violations.flatMap(({ id, nodes }) =>
      nodes.map(({ target, html, any }) => {
        const data = any.find((check) => check.id === 'color-contrast')?.data;
        const ratio = data
          ? ` ${data.fgColor} di ${data.bgColor} = ${data.contrastRatio}`
          : '';
        return `${id}${ratio}: ${target.join(' ')} ${html.slice(0, 120)}`;
      }),
    );
  });
}

const TABLE = 'Teras - 7';
const seed = {
  'store_settings/s': {
    store_name: 'Kedai Moora',
    enable_tax: true,
    tax_percentage: 10,
    receipt_footer: 'Terima kasih',
  },
  'outlets/o1': {
    name: 'Outlet Pusat',
    code: 'PST',
    address: 'Jl. Melati 1',
    phone: '081200000000',
    self_order_enabled: true,
    kitchen_enabled: true,
    tables: [TABLE],
    is_active: true,
    self_order_theme: 'standar',
    ask_whatsapp: 'opsional',
  },
  'outlets/o2': {
    name: 'Outlet Cabang',
    code: 'CBG',
    self_order_enabled: true,
    service_mode: 'antrian',
    latitude: -7.47,
    longitude: 110.21,
    is_active: true,
    address: 'Jl. Mawar 2',
  },
  'outlets/mati': { name: 'Outlet Mati', self_order_enabled: false },
  'categories/c': { name: 'Minuman', order: 1 },
  'categories/m': { name: 'Makanan', order: 2 },
  'products/teh': {
    name: 'Es Teh Manis',
    price: 8000,
    hpp: 2000,
    stock: 20,
    category_id: 'c',
  },
  'products/kopi': {
    name: 'Kopi Susu',
    price: 18000,
    hpp: 7000,
    stock: 20,
    category_id: 'c',
    variants: [
      {
        name: 'Ukuran',
        type: 'single',
        required: true,
        options: [
          { name: 'Reguler', price: 0 },
          { name: 'Besar', price: 4000 },
        ],
      },
    ],
  },
  'products/nasi': {
    name: 'Nasi Goreng Kampung',
    price: 25000,
    hpp: 12000,
    stock: 0,
    category_id: 'm',
  },
  'products/mie': {
    name: 'Mie Godog',
    price: 22000,
    hpp: 9000,
    stock: 3,
    category_id: 'm',
  },
  'price_rules/hemat': {
    name: 'Hemat mie',
    type: 'nominal',
    value: 4000,
    scope: 'product',
    target_ids: ['mie'],
    outlet_ids: ['o1'],
    days: [],
    from: '',
    until: '',
    start: '',
    end: '',
    is_active: true,
  },
  'payment_methods/tunai': {
    name: 'Tunai',
    category: 'tunai',
    provider: 'manual',
    sort_order: 1,
  },
  'payment_methods/qris': {
    name: 'QRIS',
    category: 'qris',
    provider: 'midtrans',
    sort_order: 2,
  },
  'banners/b': {
    title: '<b>Kopi hemat pagi</b><img src=x onerror="window.bocor=1">',
    description: 'Sampai jam 10',
    button_text: 'Lihat menu',
    bg_type: 'gradient',
    bg_gradient: 'linear-gradient(135deg, #15803d, #38bdf8)',
    is_active: true,
    order: 0,
    version: 2,
  },
  'vouchers/v': {
    code: 'HEMAT',
    type: 'nominal',
    value: 2000,
    is_active: true,
  },
  'vouchers/p': {
    code: 'PAGI',
    type: 'percentage',
    value: 10,
    is_active: true,
    show_in_customer_app: true,
    valid_until: '2099-12-31T23:59:59+07:00',
  },
};
await Promise.all(
  Object.entries(seed).map(([path, data]) => db.doc(path).set(data)),
);

const web = spawn('npx', ['vite', '--port', '8090', '--strictPort'], {
  stdio: 'inherit',
  detached: true,
  env: {
    ...process.env,
    GCLOUD_PROJECT: 'demo-moora',
    VITE_FIREBASE_PROJECT_ID: 'demo-moora',
    VITE_FIREBASE_API_KEY: 'tes',
    VITE_FIREBASE_APP_ID: 'tes',
    VITE_FIRESTORE_EMULATOR: process.env.FIRESTORE_EMULATOR_HOST,
  },
});
const base = 'http://localhost:8090';
let browser;
try {
  for (let i = 0; i < 60; i++) {
    if (
      await fetch(base).then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    await new Promise((r) => setTimeout(r, 500));
  }
  browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome',
  });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    locale: 'id-ID',
  });
  page.setDefaultTimeout(15_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const barriers = new Set();
  const shot = async (name) => {
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${out}/${name}.png` });
    for (const problem of await accessibility(page))
      barriers.add(`${name}: ${problem}`);
  };

  await page.goto(`${base}/?outlet=o1&table=${encodeURIComponent(TABLE)}`);
  assert.equal(
    await page.locator('#boot').count(),
    0,
    'web tidak memakai splash',
  );
  await page.getByPlaceholder(/budi/i).first().fill('Sari');
  await page.getByPlaceholder(/0812/).fill('0812 3456 789');
  await shot('1-data-pemesan');
  await page.locator('form button[type=submit]').click();
  await page.getByText('Kedai Moora').first().waitFor();
  await page.waitForTimeout(800);
  await page.getByText('Kopi hemat pagi').waitFor();
  assert.equal(
    await page.evaluate(() => window.bocor),
    undefined,
    'isi banner tidak boleh menjalankan kode',
  );
  await shot('2-beranda');
  await page.setViewportSize({ width: 1280, height: 800 });
  await shot('2-beranda-desktop');
  await page.setViewportSize({ width: 390, height: 844 });

  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: 'Tambah Es Teh Manis' }).click();
  await page.getByText('Kopi Susu').first().click();
  await page.getByText('Besar').first().click();
  await shot('3-varian');
  await page.getByRole('button', { name: '+ Keranjang' }).click();
  await page.waitForTimeout(600);
  await shot('4-menu');
  // Tombol tambah harus utuh di dalam kartunya, juga di ponsel kecil dan saat ada harga coret.
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const cut = await page.evaluate(() =>
      [...document.querySelectorAll('li button[aria-label^="Tambah "]')]
        .filter((button) => {
          const inner = button.getBoundingClientRect();
          const card = button.closest('li').getBoundingClientRect();
          return inner.right > card.right + 1 || inner.left < card.left;
        })
        .map((button) => button.getAttribute('aria-label')),
    );
    assert.deepEqual(cut, [], `tombol terpotong di layar ${width}`);
    await shot(`4-menu-${width}`);
  }
  const mie = page.getByRole('listitem').filter({ hasText: 'Mie Godog' });
  await mie
    .locator('s')
    .getByText(/22\.000/)
    .waitFor();
  await mie.getByText(/18\.000/).waitFor();
  await page.getByRole('button', { name: /Checkout/ }).click();
  await page
    .getByRole('list', { name: 'Voucher tersedia' })
    .getByRole('button', { name: 'Pakai' })
    .click();
  await page.getByText('Voucher PAGI Aktif').waitFor();
  await shot('5-voucher');
  await page.getByPlaceholder('Masukkan kode voucher').fill('hemat');
  await page.getByRole('button', { name: 'Terapkan' }).click();
  await page.getByText('Voucher HEMAT Aktif').waitFor();
  await page.getByText('Pilih cara bayar').click();
  await page.getByText('Tunai', { exact: true }).last().click();
  await page.waitForTimeout(600);
  const confirm = page.getByRole('button', {
    name: /gunakan|pilih metode|konfirmasi|simpan/i,
  });
  if (await confirm.count()) await confirm.last().click();
  await page.waitForTimeout(500);
  await shot('5-checkout');
  await page.getByRole('button', { name: /Pesan sekarang/ }).click();
  await page.getByText('Pesanan tercatat').waitFor();
  await shot('6-tercatat');

  const [saved] = (await db.collection('transactions').get()).docs.map((d) =>
    d.data(),
  );
  // (8.000 + 18.000 + 4.000 - 2.000) + pajak 10%
  assert.equal(saved.total, 30800);
  assert.equal(saved.table_number, TABLE);
  assert.equal(saved.whatsapp, '628123456789');
  assert.equal(saved.queue_number, 'W1');
  assert.equal(saved.items.length, 2);
  assert.equal((await db.doc('products/teh').get()).get('stock'), 19);

  const kasir = async (patch) => {
    await db.doc(`transactions/${saved.id}`).update(patch);
    await db.doc(`self_order_status/${saved.id}`).set({
      outlet_id: 'o1',
      status: patch.status ?? 'lunas',
      kitchen_status: patch.kitchen_status,
    });
  };
  await page.getByRole('button', { name: /Lacak pesanan/ }).click();
  await page.getByText('Bayar di kasir').first().waitFor();
  await shot('7-menunggu');
  await kasir({
    status: 'lunas',
    kitchen_status: 'dimasak',
    payment_amount: 30800,
  });
  await page.getByText('Sedang dimasak').first().waitFor({ timeout: 10_000 });
  await shot('8-dimasak');
  await kasir({ kitchen_status: 'siap' });
  await page.getByText('Pesanan siap!').waitFor({ timeout: 10_000 });
  await shot('9-siap');
  await page.getByRole('button', { name: 'Tutup' }).last().click();

  await page.getByRole('button', { name: 'Profil' }).click();
  await page.getByRole('button', { name: /Panggil pelayan/ }).click();
  await page.getByText('Pelayan sudah dipanggil').waitFor();
  await shot('10-lainnya');
  assert.equal(
    (await db.collection('waiter_calls').get()).docs[0].get('table'),
    TABLE,
  );
  await page.getByRole('button', { name: /Riwayat pesanan/ }).click();
  await page.getByText(saved.receipt_number).first().waitFor();
  await shot('11-riwayat');

  // Pesanan yang sudah selesai bisa diulang dengan harga dan stok sekarang.
  await page.getByRole('button', { name: 'Pesan lagi' }).click();
  await page.getByText('Pilih cara bayar').waitFor();
  await page.getByText('Kopi Susu').first().waitFor();
  await page.goto(`${base}/?outlet=o1&view=menu`);
  await page
    .getByRole('button', { name: 'Jadikan Es Teh Manis favorit' })
    .click();
  await page.getByRole('button', { name: /Favorit$/ }).click();
  await page.getByText('1 menu').waitFor();
  await shot('11-favorit');
  await page.goto(`${base}/?outlet=o1&view=landing`);
  await page.getByText('Biasa Anda pesan').waitFor();
  await shot('11-biasa-dipesan');

  for (const theme of ['neobrutalism', 'glashmorphism', 'claymorphism']) {
    await db.doc('outlets/o1').update({ self_order_theme: theme });
    await page.goto(`${base}/?outlet=o1&view=menu`);
    await page.locator(`html[data-theme=${theme}]`).waitFor();
    await page.waitForTimeout(900);
    await shot(`12-tema-${theme}`);
  }

  await page.goto(`${base}/?outlet=mati&view=landing`);
  await page.getByText('Menu belum bisa dibuka').waitFor();
  await shot('13-outlet-mati');
  await page.getByRole('button', { name: 'Pilih outlet' }).click();
  await page.getByText('Outlet Cabang').waitFor();
  await shot('14-pilih-outlet');

  // Kafe tanpa nomor meja: satu QR outlet, pesanan dipanggil dengan nomor antrian.
  await page.getByText('Outlet Cabang').click();
  await page.getByText('Makan di tempat').first().waitFor();
  await shot('15-antrian');
  await page.getByRole('link', { name: 'Buka di peta' }).waitFor();
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: 'Tambah Es Teh Manis' }).click();
  await page.getByRole('button', { name: /Checkout/ }).click();
  await page.getByRole('button', { name: 'Bawa pulang' }).click();
  await page.getByRole('button', { name: 'Makan di tempat' }).click();
  await page.getByText('Pilih cara bayar').click();
  await page.getByText('Tunai', { exact: true }).last().click();
  await page.waitForTimeout(600);
  if (await confirm.count()) await confirm.last().click();
  await page.waitForTimeout(500);
  await shot('16-checkout-antrian');
  await page.getByRole('button', { name: /Pesan sekarang/ }).click();
  await page.getByText('Nomor antrian', { exact: true }).first().waitFor();
  await shot('17-nomor-antrian');
  const queued = (
    await db.collection('transactions').where('outlet_id', '==', 'o2').get()
  ).docs[0].data();
  assert.equal(queued.table_number, 'Makan di Tempat');
  assert.equal(queued.queue_number, 'W1');

  await page.setViewportSize({ width: 1280, height: 800 });
  for (const view of ['landing', 'menu', 'tracking', 'others', 'history']) {
    await page.goto(`${base}/?view=${view}`);
    await page.waitForTimeout(900);
    await shot(`18-desktop-${view}`);
  }

  // Mode gelap dan warna toko lain harus sama terbacanya.
  for (const [mode, hue] of [
    ['gelap', '217'],
    ['gelap', '25'],
    ['terang', '25'],
    ['terang', '45'],
  ]) {
    await db.doc('store_settings/s').update({ theme_color: hue });
    await page.evaluate(
      (dark) => localStorage.setItem('moora_darkMode', String(dark)),
      mode === 'gelap',
    );
    for (const view of ['landing', 'menu', 'others', 'history']) {
      await page.goto(`${base}/?view=${view}`);
      await page.waitForTimeout(900);
      await shot(`19-${mode}-${hue}-${view}`);
    }
  }

  assert.deepEqual(errors, []);
  assert.equal(
    barriers.size,
    0,
    `Aksesibilitas:\n- ${[...barriers].join('\n- ')}`,
  );
  console.log('Alur pelanggan berhasil.');
} catch (e) {
  const page = browser?.contexts()[0]?.pages()[0];
  await page?.screenshot({ path: `${out}/gagal.png` }).catch(() => {});
  throw e;
} finally {
  await browser?.close();
  process.kill(-web.pid);
}
