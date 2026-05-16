// Basic Service Worker to fulfill PWA requirements
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // Pass through all network requests
  event.respondWith(fetch(event.request).catch(() => new Response('Offline')));
});
