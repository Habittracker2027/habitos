// Guarda la app completa para usarla sin internet. No toca IndexedDB: los datos no cambian al actualizar.
importScripts('js/version.js');
const PREFIJO = 'habitos-';
const CACHE = PREFIJO + self.VERSION_APP;
const ARCHIVOS = [
  './', 'estilos.css', 'manifest.webmanifest',
  'js/version.js', 'js/app.js', 'js/hojas.js', 'js/horizonte.js', 'js/ui.js', 'js/logica.js', 'js/db.js',
  'iconos/icono-180.png', 'iconos/icono-192.png', 'iconos/icono-512.png',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' evita mezclar archivos viejos que el navegador tuviera guardados.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const nombres = await caches.keys();
    await Promise.all(nombres.filter((n) => n.startsWith(PREFIJO) && n !== CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => { if (e.data === 'actualizar') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const guardado = await c.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true });
    return guardado || fetch(request);
  })());
});
