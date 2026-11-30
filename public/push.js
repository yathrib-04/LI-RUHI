// Part of the service worker: shows the reminder, even when the app is closed.
self.addEventListener('push', (event) => {
  // The app leaves the words here, in the chosen language
  const words = caches
    .match('/reminder-words')
    .then((saved) => saved?.text())
    .catch(() => {})
  event.waitUntil(
    words.then((text) =>
      self.registration.showNotification(text || 'Time to tick your day', {
        tag: 'daily',
        renotify: true,
        icon: '/icon-192.png',
        badge: '/badge-96.png',
      }),
    ),
  )
})

