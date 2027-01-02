/** Mengukur hasil build dengan Lighthouse (kecepatan, aksesibilitas, SEO) dan memeriksa pratinjau link. Jalankan: npm run test:mutu */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { promisify } from 'node:util';
import { gzipSync } from 'node:zlib';

const PORT = 8097;
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = 'hasil-e2e';
mkdirSync(OUT, { recursive: true });

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
  '.xml': 'application/xml',
};
const names = ['Kopi Susu', 'Americano', 'Cafe Latte', 'Es Teh', 'Roti Bakar'];
const MENU = {
  settings: {
    store_name: 'Kedai Moora',
    outlet_id: 'o1',
    outlet_name: 'Outlet Pusat',
    address: 'Jl. Melati 1',
    phone: '081200000000',
    tables: ['Teras - 7'],
    delivery_mode: 'diantar',
    enable_split_bill: true,
    self_order_theme: 'standar',
    self_order_open: true,
    ask_whatsapp: 'tidak',
    service_mode: 'meja',
  },
  price_changes_at: null,
  products: names.map((name, i) => ({
    id: `p${i}`,
    name,
    price: 15_000 + i * 1_000,
    stock: 20,
    track_stock: true,
    category_id: i < 4 ? 'minum' : 'makan',
    variants: [],
  })),
  categories: [
    { id: 'minum', name: 'Minuman', order: 1 },
    { id: 'makan', name: 'Makanan', order: 2 },
  ],
  banners: [],
  vouchers: [],
  payment_methods: [],
  sales: {},
};

/** Melayani `dist` seperti di Vercel: dipadatkan, aset disimpan lama, alamat lain ke index.html. */
const server = createServer((req, res) => {
  const { pathname } = new URL(req.url, BASE);
  let body;
  let type = '.json';
  if (pathname.startsWith('/api/')) body = Buffer.from(JSON.stringify(MENU));
  else {
    try {
      body = readFileSync(join('dist', pathname));
      type = extname(pathname);
    } catch {
      if (pathname.startsWith('/assets/')) return res.writeHead(404).end();
      body = readFileSync('dist/index.html');
      type = '.html';
    }
  }
  const text = !['.png', '.ico', '.woff2', '.mp3'].includes(type);
  res.writeHead(200, {
    'Content-Type': TYPES[type] ?? 'application/octet-stream',
    'Cache-Control': pathname.startsWith('/assets/')
      ? 'public, max-age=31536000, immutable'
      : 'no-cache',
    ...(text ? { 'Content-Encoding': 'gzip' } : {}),
  });
  res.end(text ? gzipSync(body) : body);
});
await new Promise((done) => server.listen(PORT, '127.0.0.1', done));

/** WhatsApp membaca HTML mentah tanpa menjalankan JavaScript, jadi tagnya diperiksa dari sana. */
async function linkPreview() {
  const res = await fetch(`${BASE}/`, {
    headers: { 'User-Agent': 'WhatsApp/2.24.1' },
  });
  const html = await res.text();
  const meta = (key) =>
    html.match(
      new RegExp(`<meta\\s+(?:property|name)="${key}"\\s+content="([^"]*)"`),
    )?.[1];
  for (const key of ['og:title', 'og:description', 'og:url', 'description'])
    assert(meta(key), `${key} kosong`);
  assert(meta('og:title').length <= 65, 'judul pratinjau terpotong');
  const image = new URL(meta('og:image'));
  assert.equal(image.protocol, 'https:', 'gambar harus beralamat lengkap');
  const file = Buffer.from(
    await (await fetch(BASE + image.pathname)).arrayBuffer(),
  );
  assert.deepEqual(
    [file.readUInt32BE(16), file.readUInt32BE(20)],
    [1200, 630],
    'ukuran gambar pratinjau',
  );
  assert(file.length < 300_000, 'WhatsApp mengabaikan gambar besar');
  assert(
    Buffer.byteLength(html.split('og:image')[0]) < 100_000,
    'tag pratinjau terlalu jauh di bawah',
  );
  console.log(`ok   pratinjau link: ${meta('og:title')}, ${file.length} bita`);
}

const PAGES = [
  ['ponsel', '/?outlet=o1', false],
  ['desktop', '/?outlet=o1', true],
];
const MINIMUM = {
  performance: 85,
  accessibility: 100,
  'best-practices': 100,
  seo: 100,
};
const run = promisify(execFile);
async function lighthouse(name, path, desktop) {
  const report = `${OUT}/mutu-${name}.json`;
  const [command, ...prefix] = (
    process.env.LIGHTHOUSE || 'npx -y lighthouse@12'
  ).split(' ');
  await run(command, [
    ...prefix,
    BASE + path,
    '--quiet',
    '--output=json',
    `--output-path=${report}`,
    '--no-enable-error-reporting',
    '--chrome-flags=--headless=new --no-sandbox',
    ...(desktop ? ['--preset=desktop'] : []),
  ]);
  const { categories, audits } = JSON.parse(readFileSync(report, 'utf8'));
  const low = [];
  const scores = Object.entries(MINIMUM).map(([id, least]) => {
    const score = Math.round(categories[id].score * 100);
    if (score < least) low.push(`${id} ${score}, minimal ${least}`);
    for (const { id: audit, weight } of categories[id].auditRefs)
      if (weight && audits[audit].score !== null && audits[audit].score < 0.9) {
        console.log(
          `     ${audit}: ${audits[audit].displayValue ?? audits[audit].title}`,
        );
        for (const item of (audits[audit].details?.items ?? []).slice(0, 6))
          if (item.node) console.log(`       ${item.node.snippet}`);
      }
    return `${id} ${score}`;
  });
  console.log(`${low.length ? 'GAGAL' : 'ok  '} ${name}: ${scores.join(', ')}`);
  return low;
}

try {
  await linkPreview();
  const low = [];
  for (const [name, path, desktop] of PAGES) {
    let found = await lighthouse(name, path, desktop);
    // Kecepatan ikut beban mesin pengujinya, jadi angka rendah diukur sekali lagi.
    if (found.length) found = await lighthouse(name, path, desktop);
    low.push(...found);
  }
  assert.deepEqual(low, []);
} finally {
  server.close();
}
