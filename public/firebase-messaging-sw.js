/* Menampilkan kabar "pesanan siap" saat halaman ditutup. Konfigurasi dikirim lewat alamat pendaftaran. */
importScripts(
  'https://www.gstatic.com/firebasejs/12.13.0/firebase-app-compat.js',
);
importScripts(
  'https://www.gstatic.com/firebasejs/12.13.0/firebase-messaging-compat.js',
);

const config = Object.fromEntries(new URL(self.location.href).searchParams);
firebase.initializeApp(config);

firebase.messaging().onBackgroundMessage(({ data = {} }) =>
  self.registration.showNotification(data.title || 'Moora', {
    body: data.body || '',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    vibrate: [500, 200, 500, 200, 500],
    tag: `moora-${data.tag || 'pesanan'}`,
    renotify: true,
    requireInteraction: true,
    data: { url: data.url || '/' },
  }),
);

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(
    event.notification.data?.url || '/',
    self.location.origin,
  );
  if (url.origin !== self.location.origin) return;
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((list) => {
        const open = list[0];
        return open
          ? open.navigate(url.href).then((c) => (c || open).focus())
          : self.clients.openWindow(url.href);
      }),
  );
});
