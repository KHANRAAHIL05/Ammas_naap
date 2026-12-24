self.addEventListener('push', event => {
  const data = event.data?.json() || {};
  event.waitUntil(self.registration.showNotification("Amma’s Naap · Deliveries", {
    body: data.body || 'Check upcoming deliveries', tag: data.tag || 'delivery',
    icon:'/naap-192.png', renotify:true
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/'));
});
