// Guarda la app en el celular para que abra sin internet. Al subir una versión nueva, cambia VERSION.
const VERSION = 'punto-v2';
const ARCHIVOS = ['./', './index.html', './app.css', './app.js', './manifest.webmanifest',
  './fuentes/doto-latin-700-normal.woff2', './fuentes/doto-latin-900-normal.woff2',
  './icons/icono-192.png', './icons/icono-512.png', './icons/icono-maskable-192.png', './icons/icono-maskable-512.png',
  './icons/apple-touch-icon.png', './icons/favicon.png', './icons/atajo-mas.png', './icons/atajo-menos.png', './icons/atajo-check.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS))); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'actualizar') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  // la página: primero lo guardado (abre al instante y sin internet); los atajos traen ?nuevo=…
  if (r.mode === 'navigate') { e.respondWith(caches.match('./index.html').then(x => x || fetch(r))); return; }
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(x => x || fetch(r)));
});
