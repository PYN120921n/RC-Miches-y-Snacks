self.addEventListener('push', (event) => {
  const d = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification(d.title || 'Tu pedido', {
      body: d.body,
      tag: d.tag,
      renotify: true,
      vibrate: [200, 100, 200],
      data: { url: d.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data.url;
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => c.url.split('?')[0] === new URL(url, self.location.origin).href.split('?')[0]);
      return open ? open.focus() : clients.openWindow(url);
    }),
  );
});
