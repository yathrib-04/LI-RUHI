// Part of the service worker: shows the reminder, even when the app is closed.
self.addEventListener('push', (event) => {
  // The app leaves the words here, in the chosen language
  const words = caches
    .match('/reminder-words')
    .then((saved) => saved?.text())
    .catch(() => {})
  event.waitUntil(
    words.then((text) =>
      self.registration.showNotification(text || 'Time to update your planner', {
        tag: 'daily',
        renotify: true,
        icon: '/icon-192.png',
        badge: '/badge-96.png',
      }),
    ),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((open) => (open[0] ? open[0].focus() : self.clients.openWindow('/'))),
  )
})
