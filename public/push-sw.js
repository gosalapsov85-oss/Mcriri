self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { /* generic notification */ }
  event.waitUntil(self.registration.showNotification('МС Рири 💿', {
    body: typeof payload.body === 'string' ? payload.body : 'Новое сообщение от клиента',
    tag: 'mcriri-message',
    data: { url: '/admin' },
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const target = new URL('/admin', self.location.origin).href;
    const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (client.url === target && 'focus' in client) return client.focus();
    }
    return clients.openWindow(target);
  })());
});
