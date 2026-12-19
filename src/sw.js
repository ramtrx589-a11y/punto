// Guarda la app en el celular para que abra sin internet. VERSION la pone build.mjs con la huella de los archivos,
// así cada cambio publicado se detecta solo.
const VERSION = 'punto-__VERSION__';
const ARCHIVOS = ['./', './index.html', './manifest.webmanifest',
  './icons/icono-192.png', './icons/icono-512.png', './icons/icono-maskable-192.png', './icons/icono-maskable-512.png',
  './icons/apple-touch-icon.png', './icons/favicon.png', './icons/atajo-mas.png', './icons/atajo-menos.png', './icons/atajo-check.png', './icons/atajo-reloj.png'];
// cache: 'reload' pide los archivos a internet y no a la memoria del navegador, para no guardar una versión vieja
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache: 'reload' }))))); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'actualizar') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  // la página sale de lo guardado: abre al instante y sin internet (los atajos traen ?nuevo=…)
  if (r.mode === 'navigate') { e.respondWith(caches.match('./index.html').then(x => x || fetch(r))); return; }
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(x => x || fetch(r)));
});
