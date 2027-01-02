/*
 * Menampilkan kabar pesanan walau halamannya sudah ditutup. Isi push dibaca langsung tanpa memuat pustaka dari
 * internet, jadi kabarnya tetap muncul saat jaringan pelanggan lambat.
 */
const PATTERNS = {
  siap: [800, 250, 800, 250, 800, 250, 1200],
  batal: [500, 200, 500],
  lunas: [250, 120, 250],
  dimasak: [200],
};
/** Pesanan siap diingatkan dua kali lagi bila kabarnya belum disentuh. */
const REMIND_AFTER = [9000, 9000];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) =>
  event.waitUntil(self.clients.claim()),
);

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const windows = () =>
  self.clients.matchAll({ type: 'window', includeUncontrolled: true });

async function show(data) {
  const ready = data.stage === 'siap';
  const tag = `moora-${data.tag || 'pesanan'}`;
  const options = {
    body: data.body || '',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    vibrate: PATTERNS[data.stage] || PATTERNS.lunas,
    tag,
    renotify: true,
    silent: false,
    requireInteraction: ready || data.stage === 'batal',
    data: { url: data.url || '/' },
  };
  await self.registration.showNotification(data.title, options);
  for (const client of await windows())
    client.postMessage({ mooraStage: data.stage, orderId: data.tag });
  if (!ready) return;
  for (const delay of REMIND_AFTER) {
    await wait(delay);
    // Halaman yang sedang dilihat sudah berbunyi sendiri, dan kabar yang ditutup berarti sudah dibaca.
    if ((await windows()).some((c) => c.visibilityState === 'visible')) return;
    if (!(await self.registration.getNotifications({ tag })).length) return;
    await self.registration.showNotification(data.title, options);
  }
}

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data?.json().data ?? {};
  } catch {
    // Isi yang rusak tetap ditampilkan sebagai kabar umum: browser mencabut izin bila push tidak menampilkan apa pun.
  }
  event.waitUntil(show({ title: 'Kabar pesanan Anda', ...data }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(
    event.notification.data?.url || '/',
    self.location.origin,
  );
  if (url.origin !== self.location.origin) return;
  event.waitUntil(
    windows().then((list) => {
      const open = list[0];
      return open
        ? open.navigate(url.href).then((c) => (c || open).focus())
        : self.clients.openWindow(url.href);
    }),
  );
});
