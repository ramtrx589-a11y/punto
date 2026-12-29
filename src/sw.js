// Guarda la app en el celular para que abra sin internet. VERSION la pone build.mjs con la huella de los archivos,
// así cada cambio publicado se detecta solo.
const VERSION = 'punto-__VERSION__', MAPAS = 'punto-tierra-1'; // los mapas del planeta los guarda la app (12-tierra.js) y no cambian con cada versión
const ARCHIVOS = ['./', './index.html', './manifest.webmanifest',
  './icons/icono-192.png', './icons/icono-512.png', './icons/icono-maskable-192.png', './icons/icono-maskable-512.png',
  './icons/apple-touch-icon.png', './icons/favicon.png', './icons/atajo-mas.png', './icons/atajo-menos.png', './icons/atajo-check.png', './icons/atajo-reloj.png', './icons/insignia.png'];
// cache: 'reload' pide los archivos a internet y no a la memoria del navegador, para no guardar una versión vieja
// Rutas fijas (Chrome 123 o más nuevo): al abrir la app, Chrome lee la página guardada sin tener que despertar antes este archivo.
// Solo para la dirección exacta; los atajos (?nuevo=…) y los navegadores sin esto siguen por el camino de siempre, el de «fetch».
self.addEventListener('install', e => {
  if (e.addRoutes) try {
    e.waitUntil(e.addRoutes({ condition: { urlPattern: { pathname: new URL('./', location).pathname, search: '' }, requestMode: 'navigate' }, source: { cacheName: VERSION } }).catch(() => {}));
  } catch (x) { /* sin rutas fijas */ }
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== MAPAS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => {
  if (e.data === 'actualizar') self.skipWaiting();
  // «Probar aviso» en Ajustes: pasa por aquí mismo, así prueba el camino completo
  else if (e.data && e.data.tipo === 'probar-aviso') e.waitUntil(avisar(true).catch(() => 'error').then(r => e.ports[0] && e.ports[0].postMessage(r)));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  // la página sale de lo guardado: abre al instante y sin internet (los atajos traen ?nuevo=…)
  if (r.mode === 'navigate') { e.respondWith(caches.match('./index.html').then(x => x || fetch(r))); return; }
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(x => x || fetch(r)));
});

// ---------- avisos sin servidor ----------
// Chrome despierta este archivo de vez en cuando (no antes de 12 h, y él elige la hora) si Punto está instalado y lo usas.
// Lee tus datos en el celular, arma el resumen y lo muestra. No sale nada a internet.
/*AGENDA*/
const abrir = (nombre, tabla) => new Promise((ok, mal) => {
  const r = indexedDB.open(nombre, 1); // misma versión y misma tabla que la app: si la base no existe todavía, queda bien creada
  r.onupgradeneeded = () => r.result.createObjectStore(tabla); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => mal(r.error);
});
const pedir = q => new Promise((ok, mal) => { q.onsuccess = () => ok(q.result); q.onerror = () => mal(q.error); });
async function leer(nombre, tabla, clave) { const b = await abrir(nombre, tabla); try { return await pedir(b.transaction(tabla).objectStore(tabla).get(clave)); } finally { b.close(); } }
async function anotar(v) { const b = await abrir('punto-avisos', 'estado'); try { await pedir(b.transaction('estado', 'readwrite').objectStore('estado').put(v, 'ultimo')); } finally { b.close(); } }
async function avisar(prueba) {
  const D = await leer('punto', 'datos', 'todo'), pref = D && D.ajustes && D.ajustes.avisos;
  if (!pref || (!pref.activo && !prueba)) return 'apagado';
  if (self.Notification && Notification.permission !== 'granted') return 'sin permiso';
  const ahora = new Date(); let a = AGENDA.resumen(D, ahora);
  if (!prueba) {
    if ((await self.clients.matchAll({ type: 'window' })).some(c => c.visibilityState === 'visible')) return 'abierta'; // ya lo estás viendo
    if (!a) return 'nada';
    const antes = await leer('punto-avisos', 'estado', 'ultimo').catch(() => null), clave = `${AGENDA.iso(ahora)}|${a.titulo}|${a.cuerpo}`;
    if (antes && antes.clave === clave) return 'repetido';
    await anotar({ t: Date.now(), clave }).catch(() => {});
  } else if (!a) a = { titulo: 'Así se ven tus avisos', cuerpo: 'Ahorita no tienes nada próximo que avisarte.' };
  await self.registration.showNotification(a.titulo, { body: a.cuerpo, icon: 'icons/icono-192.png', badge: 'icons/insignia.png', tag: 'punto-resumen', lang: 'es-MX', data: { punto: true } });
  return 'mostrado';
}
self.addEventListener('periodicsync', e => { if (e.tag === 'punto-avisos') e.waitUntil(avisar(false).catch(() => {})); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => { const c = l.find(x => 'focus' in x); return c ? c.focus() : self.clients.openWindow('./'); }));
});
