/* Muda este número em CADA publicação. É isto que faz os telemóveis receberem a versão nova. */
const VERSION = '1.0.1';
const CACHE = 'compras-' + VERSION;
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest'];
/* Se faltar algum destes, a app continua a funcionar sem rede */
const EXTRA = ['icon-192.png', 'icon-512.png', 'maskable-512.png', 'apple-touch-icon.png',
  'barlow-latin-500-normal.woff2', 'barlow-latin-700-normal.woff2', 'barlow-condensed-latin-700-normal.woff2'];
const fresh = f => new Request(f, { cache: 'reload' });

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(FILES.map(fresh));
  await Promise.allSettled(EXTRA.map(f => c.add(fresh(f))));
})()));

self.addEventListener('message', e => { if (e.data === 'atualizar') self.skipWaiting(); });

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('compras-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

/* Primeiro a cópia guardada: abre logo, mesmo sem rede ou com rede fraca */
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    return await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true }) || fetch(e.request);
  })());
});
