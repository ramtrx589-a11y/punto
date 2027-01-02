// Guarda la app en el celular para que abra sin internet. VERSION la pone build.mjs con la huella de los archivos,
// así cada cambio publicado se detecta solo.
const VERSION = 'punto-0215db80f6', MAPAS = 'punto-tierra-1'; // los mapas del planeta los guarda la app (12-tierra.js) y no cambian con cada versión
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
// ---------- AGENDA: qué hay en un día y cómo se resume en un aviso ----------
// Este archivo lo usan la app (panel «Próximos 7 días») y el service worker (avisos): así los dos dicen lo mismo.
// No depende de nada más. Recibe los datos y no los cambia. Nunca pone cantidades de dinero en el texto de un aviso.
const AGENDA = (() => {
  const dos = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
  const partes = f => f.split('-').map(Number);
  const mas = (f, n) => { const [a, m, d] = partes(f); return iso(new Date(a, m - 1, d + n)); };
  const lista = x => (Array.isArray(x) ? x : []);
  const ORDEN = ['examen', 'tarea', 'pendiente', 'cumple', 'pago', 'cobro', 'fijo'];
  // t: como se lee en la app · corto: como se lee en un aviso ("Mañana: …")
  function delDia(D, f) {
    const [a, m, d] = partes(f), ultimo = new Date(a, m, 0).getDate(), mes = f.slice(0, 7), r = [];
    for (const t of lista(D.tareas)) if (!t.hecha && t.fecha === f) r.push(t.tipo === 'examen'
      ? { tipo: 'examen', t: `Examen de ${t.materia}`, corto: `examen de ${t.materia}`, nota: t.texto, id: t.id } : { tipo: 'tarea', t: t.materia, corto: `entregar ${t.materia}`, nota: t.texto, id: t.id });
    for (const x of lista(D.pendientes)) if (!x.hecha && x.fecha === f) r.push({ tipo: 'pendiente', t: x.texto, corto: x.texto, nota: '', id: x.id });
    for (const p of lista(D.personas)) if ((p.mes === m && p.dia === d) || (p.mes === 2 && p.dia === 29 && m === 2 && d === 28 && ultimo === 28))
      r.push({ tipo: 'cumple', t: `Cumpleaños de ${p.nombre}`, corto: `cumpleaños de ${p.nombre}`, nota: p.anio && a > p.anio ? `Cumple ${a - p.anio}` : '', id: p.id });
    for (const x of lista(D.deudas)) if (x.limite === f) {
      const queda = Math.round((x.monto - lista(D.movs).reduce((s, v) => s + (v.deuda === x.id && (v.tipo === 'cobro' || v.tipo === 'pago') ? v.monto : 0), 0)) * 100) / 100;
      if (queda > 0) r.push(x.tipo === 'debo' ? { tipo: 'pago', t: `Pagarle a ${x.quien}`, corto: `pagarle a ${x.quien}`, nota: x.nota || '', monto: queda, id: x.id } : { tipo: 'cobro', t: `${x.quien} te paga`, corto: `${x.quien} te paga`, nota: x.nota || '', monto: queda, id: x.id });
    }
    for (const x of lista(D.fijos)) if (Math.min(x.dia, ultimo) === d && x.ultimo !== mes) r.push({ tipo: 'fijo', t: x.nombre, corto: `anotar ${x.nombre}`, nota: x.tipo === 'salida' ? 'Gasto fijo' : 'Te llega cada mes', monto: x.monto, id: x.id });
    return r.sort((x, y) => ORDEN.indexOf(x.tipo) - ORDEN.indexOf(y.tipo));
  }
  const GRUPO = { examen: 'examenes', tarea: 'tareas', pendiente: 'tareas', cumple: 'cumples', pago: 'dinero', cobro: 'dinero', fijo: 'dinero' };
  // Antes de las 2 de la tarde habla de hoy; después, de mañana. Sin nada que decir devuelve null (y no te molesta).
  function resumen(D, ahora) {
    const pref = (D.ajustes && D.ajustes.avisos) || {}, quiere = x => pref[GRUPO[x.tipo]] !== false;
    const hoy = iso(ahora), tarde = ahora.getHours() >= 14, dia = tarde ? mas(hoy, 1) : hoy, nombre = tarde ? 'Mañana' : 'Hoy';
    const cosas = delDia(D, dia).filter(quiere), faltaHoy = tarde ? delDia(D, hoy).filter(x => quiere(x) && (x.tipo === 'tarea' || x.tipo === 'pendiente')) : [];
    const atrasadas = pref.tareas === false ? 0 : lista(D.tareas).filter(t => !t.hecha && t.fecha < hoy).length;
    const examenes = []; // los que vienen pronto, para que haya tiempo de estudiar
    for (let i = tarde ? 2 : 1; i <= 4; i++) for (const x of delDia(D, mas(hoy, i))) if (x.tipo === 'examen' && quiere(x)) examenes.push(i === 1 ? `Mañana: ${x.corto}` : `En ${i} días: ${x.corto}`);
    if (!cosas.length && !faltaHoy.length && !atrasadas && !examenes.length) return null;
    const n = cosas.length + faltaHoy.length + examenes.length + (atrasadas ? 1 : 0);
    if (pref.detalle === false) return { titulo: cosas.length ? `${nombre} tienes ${cosas.length === 1 ? 'una cosa' : `${cosas.length} cosas`}` : 'Tienes algo por revisar', cuerpo: 'Toca para verlo en Punto.', n };
    const lineas = [];
    if (cosas.length > 1) lineas.push(`También: ${cosas.slice(1, 4).map(x => x.corto).join(', ')}${cosas.length > 4 ? ` y ${cosas.length - 4} más` : ''}`);
    else if (cosas.length && cosas[0].nota) lineas.push(cosas[0].nota);
    if (faltaHoy.length) lineas.push(`Para hoy te falta: ${faltaHoy.slice(0, 2).map(x => x.corto).join(', ')}${faltaHoy.length > 2 ? ` y ${faltaHoy.length - 2} más` : ''}`);
    lineas.push(...examenes.slice(0, 2));
    if (atrasadas) lineas.push(atrasadas === 1 ? 'Tienes 1 tarea atrasada' : `Tienes ${atrasadas} tareas atrasadas`);
    const titulo = cosas.length ? `${nombre}: ${cosas[0].corto}` : lineas.shift();
    return { titulo: titulo.slice(0, 120), cuerpo: lineas.join('\n').slice(0, 400), n };
  }
  return { iso, mas, delDia, resumen };
})();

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
