// NashApts app service worker: shows alerts. Pushes carry no text; the alert is fetched from the app's API with the sign-in cookie.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  e.waitUntil(
    fetch('/api/app/push/alert', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((a) => self.registration.showNotification((a && a.title) || 'NashApts', {
        body: (a && a.body) || 'Something needs you',
        icon: '/app/assets/icon-192.png',
        badge: '/app/assets/badge-96.png', // status-bar icon: white AT&T (Batman) Building silhouette
        tag: (a && a.tag) || 'nal',
        renotify: true,
        data: { url: (a && a.url) || '/app/' },
      }))
  );
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/app/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if (c.url.startsWith(self.location.origin + '/app') && 'navigate' in c) return c.navigate(url).then((w) => (w || c).focus()); }
    return self.clients.openWindow(url);
  }));
});
