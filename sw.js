/* Muda este número em CADA publicação. É isto que faz os telemóveis receberem a versão nova. */
const VERSION = '1.1.0';
const CACHE = 'compras-' + VERSION;
const FILES = ['./', 'index.html', 'css/style.css', 'js/app.js', 'manifest.webmanifest'];
/* Se faltar algum destes, a app continua a funcionar sem rede */
const EXTRA = ['icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png',
  'fonts/barlow-latin-500-normal.woff2', 'fonts/barlow-latin-700-normal.woff2', 'fonts/barlow-condensed-latin-700-normal.woff2',
  'ajuda/1-criar.webp', 'ajuda/2-juntar.webp', 'ajuda/3-marcar.webp', 'ajuda/4-preco.webp',
  'ajuda/5-total.webp', 'ajuda/6-editar.webp', 'ajuda/7-nova.webp', 'ajuda/8-menu.webp'];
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
