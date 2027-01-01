/* Change this number on EVERY release: it is what makes phones pick up the new version. */
const VERSION = '1.4.0';
const CACHE = 'compras-' + VERSION;
const FILES = ['./', 'index.html', 'css/style.css', 'js/i18n.js', 'js/products.js', 'js/app.js', 'manifest.webmanifest'];
/* The app still works offline if any of these is missing */
const HELP_PICTURES = ['1-create', '2-add', '3-tick', '4-price', '5-total', '6-edit', '7-new-trip', '8-menu'];
const EXTRA = ['icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png',
  'fonts/barlow-latin-500-normal.woff2', 'fonts/barlow-latin-700-normal.woff2', 'fonts/barlow-condensed-latin-700-normal.woff2',
  ...['pt', 'en'].flatMap(language => HELP_PICTURES.map(name => `help/${language}/${name}.webp`))];
const fresh = file => new Request(file, { cache: 'reload' });

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(FILES.map(fresh));
  await Promise.allSettled(EXTRA.map(file => cache.add(fresh(file))));
})()));

/* Versions up to 1.1.0 send 'atualizar' */
self.addEventListener('message', event => { if (['skip-waiting', 'atualizar'].includes(event.data)) self.skipWaiting(); });

self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('compras-') && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));

/* Saved copy first: opens at once, even with no signal or a weak one */
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return await cache.match(event.request.mode === 'navigate' ? './' : event.request, { ignoreSearch: true }) || fetch(event.request);
  })());
});
