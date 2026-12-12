/* i12farm service worker
 * - App shell + static assets: cache-first (they are content-hashed).
 * - Pages: network-first, falling back to the last cached copy, then /offline.
 * - Farm photos: cache-first with a small cap, so recently seen farms work offline.
 * - Ebook reader pages: kept in their own cache so opened books still open
 *   offline (the PDFs themselves are saved by the reader, see Reader.tsx).
 * - API and auth calls are never cached.
 * - Push notifications: shows them, and opens the right page when tapped.
 * Bump VERSION to force every phone to drop old caches.
 */
const VERSION = 'v7';
const SHELL = `i12f-shell-${VERSION}`;
const PAGES = `i12f-pages-${VERSION}`;
const MEDIA = `i12f-media-${VERSION}`;
const READER = `i12f-reader-${VERSION}`;
const PRECACHE = ['/offline', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/badge-96.png'];
const MAX_PAGES = 30;
const MAX_MEDIA = 80;
const MAX_READER = 40;
// Personal pages are never stored: field agents often share one phone.
const PRIVATE = ['/my-farm', '/inbox', '/sign-in', '/account', '/orders', '/admin', '/checkout', '/vets', '/partner', '/auth'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('i12f-') && !k.endsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

async function cacheFirst(request, cacheName, max) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(cacheName);
    cache.put(request, response.clone());
    if (max) trim(cacheName, max);
  }
  return response;
}

async function networkFirstPage(request, cacheName = PAGES, max = MAX_PAGES) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
      trim(cacheName, max);
    }
    return response;
  } catch {
    return (await caches.match(request)) || (await caches.match('/offline'));
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Farm photos: /media/farms/... on our own server, or the same path on the
  // public bucket (e.g. Cloudflare R2) when NEXT_PUBLIC_MEDIA_URL points there.
  if (url.pathname.startsWith('/media/farms/') || url.pathname.startsWith('/farms/')) {
    event.respondWith(cacheFirst(request, MEDIA, MAX_MEDIA));
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')) return;

  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/vendor/')) {
    event.respondWith(cacheFirst(request, SHELL));
    return;
  }

  if (request.mode === 'navigate') {
    if (PRIVATE.some((p) => url.pathname.startsWith(p))) return;
    if (/^\/ebooks\/[^/]+\/read$/.test(url.pathname)) {
      event.respondWith(networkFirstPage(request, READER, MAX_READER));
      return;
    }
    event.respondWith(networkFirstPage(request));
  }
});

// The reader asks for its page to be kept (it is often opened by an in-app
// link, which never reaches the fetch handler as a navigation).
self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type !== 'keep-reader-page' || typeof data.url !== 'string') return;
  const url = new URL(data.url, self.location.origin);
  if (url.origin !== self.location.origin || !/^\/ebooks\/[^/]+\/read$/.test(url.pathname)) return;
  event.waitUntil(
    fetch(url.href, { credentials: 'same-origin' })
      .then(async (response) => {
        if (!response.ok) return;
        const cache = await caches.open(READER);
        await cache.put(url.href, response);
        await trim(READER, MAX_READER);
      })
      .catch(() => undefined),
  );
});

// Push notifications from i12farm (see src/lib/push.ts). The payload is
// {title, body, url, tag}; a notification with the same tag replaces the last.
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'i12farm', body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'i12farm', {
      body: data.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png', // Seed i as a white shape (brand guide)
      tag: data.tag,
      data: { url: data.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if (w.url.startsWith(self.location.origin) && 'focus' in w) {
          w.navigate(url);
          return w.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
