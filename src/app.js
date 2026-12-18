// Punto: tareas de la prepa, dinero y cumpleaños. Todo se guarda en este celular, sin servidor.
// Para abrir al instante lee una copia en localStorage y dibuja; IndexedDB es la copia segura y se compara después.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const vista = $('#vista');
  const menosMov = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- fechas (siempre en la hora del celular, nunca en UTC) ----------
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const deIso = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
  const hoyD = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const hoyIso = () => iso(hoyD());
  const masDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const difDias = (a, b) => Math.round((deIso(b) - deIso(a)) / 864e5);
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const DIAS_C = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const mayus = s => s[0].toUpperCase() + s.slice(1);
  const larga = d => `${mayus(DIAS[d.getDay()])} ${d.getDate()} de ${MESES[d.getMonth()]}`;
  function cuando(f) {
    const n = difDias(hoyIso(), f);
    if (n < 0) return n === -1 ? 'era ayer' : `hace ${-n} días`;
    if (n === 0) return 'hoy'; if (n === 1) return 'mañana';
    if (n < 7) return `${DIAS_C[deIso(f).getDay()]} ${deIso(f).getDate()}`;
    return `${deIso(f).getDate()} ${MESES[deIso(f).getMonth()].slice(0, 3)}`;
  }
  const saludoHora = () => { const h = new Date().getHours(); return h >= 5 && h < 12 ? 'Buenos días' : h >= 12 && h < 19 ? 'Buenas tardes' : 'Buenas noches'; };

  // ---------- dinero ----------
  // formato $1,234.50 hecho a mano: Intl.NumberFormat tarda en cargar sus datos al abrir la app en frío
  const pesosReal = n => {
    const c = Math.round(Math.abs(n) * 100), e = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ','), d = c % 100;
    return (n < 0 && c ? '-' : '') + '$' + e + (d ? '.' + String(d).padStart(2, '0') : '');
  };
  // con "ocultar cantidades" todo el dinero sale como $•••
  const pesos = n => (D && D.ajustes.oculto ? '$•••' : pesosReal(n));
  // comparar textos sin localeCompare (también carga datos de idioma); las fechas ISO se ordenan bien así
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  // acepta 150, 85.50, 85,50 (coma decimal del teclado), 1,250 y $1 250
  const leerMonto = s => {
    let t = String(s).replace(/[$\s]/g, '');
    t = /^\d+,\d{1,2}$/.test(t) ? t.replace(',', '.') : t.replace(/,/g, '');
    t = t.replace(/\.$/, '');
    return /^(\d+(\.\d{1,2})?|\.\d{1,2})$/.test(t) ? Number(t) : NaN;
  };

  // ---------- datos ----------
  const CLAVE = 'punto-datos';
  const VACIO = () => ({
    v: 1, t: 0,
    ajustes: { moodle: 'https://moodlesanjose.sems.udg.mx/', pin: null, huella: null, ultimoRespaldo: null, bloqueoMin: 1, vibrar: true, letra: 'normal', oculto: false,
      materias: ['Matemáticas', 'Ciencias', 'Química', 'Tutoría', 'Deportes', 'Tecno', 'Educación socioemocional', 'Español', 'Inglés'] },
    tareas: [], movs: [], metas: [], personas: [], deudas: [], pendientes: [],
    cuentas: [{ id: 'efectivo', nombre: 'Efectivo', inicial: 0 }, { id: 'bienestar', nombre: 'Tarjeta del Bienestar', inicial: 0 }, { id: 'mama', nombre: 'Con mi mamá', inicial: 0 }],
    categorias: { salida: ['Comida', 'Escuela', 'Salidas', 'Ropa', 'Celular', 'Bici', 'Regalos', 'Otros'], entrada: ['Beca', 'Trabajo', 'Páginas web', 'Regalo', 'Otros'] },
  });
  // completa lo que falte (datos de una versión anterior o un respaldo viejo)
  function normalizar(v) {
    const b = VACIO(), d = Object.assign(b, v, { ajustes: Object.assign(VACIO().ajustes, v.ajustes) });
    for (const k of ['tareas', 'movs', 'metas', 'personas', 'cuentas', 'deudas', 'pendientes']) if (!Array.isArray(d[k])) d[k] = VACIO()[k];
    if (!d.cuentas.length) d.cuentas = VACIO().cuentas;
    d.categorias = Object.assign(VACIO().categorias, d.categorias);
    for (const k of ['salida', 'entrada']) if (!Array.isArray(d.categorias[k]) || !d.categorias[k].length) d.categorias[k] = VACIO().categorias[k];
    if (!d.ajustes.moodle) d.ajustes.moodle = VACIO().ajustes.moodle;
    if (!Array.isArray(d.ajustes.materias) || !d.ajustes.materias.length) d.ajustes.materias = VACIO().ajustes.materias;
    return limpiar(d);
  }
  // cada dato con su tipo y forma correctos: un respaldo dañado o editado a mano no puede romper la app ni meter HTML
  const FECHA = /^\d{4}-\d{2}-\d{2}$/, TIPOS = ['entrada', 'salida', 'traspaso', 'ahorro', 'retiro', 'prestar', 'prestamo', 'cobro', 'pago'];
  // prestar: le das dinero a alguien (te debe) · prestamo: alguien te da (le debes) · cobro: te paga · pago: le pagas
  const idOk = x => String(x ?? '').replace(/[^\w-]/g, '').slice(0, 40) || uid();
  const txt = (x, n) => (x == null ? '' : String(x)).slice(0, n);
  const num = x => (Number.isFinite(Number(x)) ? Number(x) : 0);
  const fechaOk = x => (typeof x === 'string' && FECHA.test(x) ? x : null);
  function limpiar(d) {
    d.tareas = d.tareas.filter(t => t && fechaOk(t.fecha)).map(t => ({ ...t, id: idOk(t.id), materia: txt(t.materia, 60), texto: txt(t.texto, 300),
      tipo: t.tipo === 'examen' ? 'examen' : 'tarea', hecha: !!t.hecha, hechaEn: fechaOk(t.hechaEn), creada: num(t.creada) }));
    d.movs = d.movs.filter(m => m && TIPOS.includes(m.tipo) && fechaOk(m.fecha) && num(m.monto) > 0).map(m => ({ ...m, id: idOk(m.id), monto: num(m.monto), cuenta: m.cuenta == null ? null : idOk(m.cuenta), ...(m.deuda != null && { deuda: idOk(m.deuda) }),
      ...(m.destino != null && { destino: idOk(m.destino) }), ...(m.meta != null && { meta: idOk(m.meta) }), ...(m.categoria != null && { categoria: txt(m.categoria, 40) }),
      nota: txt(m.nota, 120), creado: num(m.creado) }));
    d.metas = d.metas.filter(m => m && num(m.objetivo) > 0).map(m => ({ ...m, id: idOk(m.id), nombre: txt(m.nombre, 40) || 'Meta', objetivo: num(m.objetivo), fecha: fechaOk(m.fecha) }));
    const entero = (x, a, b) => Number.isInteger(Number(x)) && Number(x) >= a && Number(x) <= b;
    d.personas = d.personas.filter(p => p && entero(p.dia, 1, 31) && entero(p.mes, 1, 12)).map(p => ({ ...p, id: idOk(p.id), nombre: txt(p.nombre, 50) || 'Sin nombre',
      dia: Number(p.dia), mes: Number(p.mes), anio: entero(p.anio, 1900, 2200) ? Number(p.anio) : null, relacion: txt(p.relacion, 40), ideas: txt(p.ideas, 200) }));
    d.deudas = d.deudas.filter(x => x && num(x.monto) > 0 && (x.tipo === 'meDeben' || x.tipo === 'debo') && fechaOk(x.fecha)).map(x => ({ ...x, id: idOk(x.id), quien: txt(x.quien, 50) || 'Alguien',
      monto: num(x.monto), nota: txt(x.nota, 120), limite: fechaOk(x.limite), creada: num(x.creada) }));
    const deudasOk = new Set(d.deudas.map(x => x.id)); d.movs = d.movs.filter(m => !m.deuda || deudasOk.has(m.deuda));
    d.pendientes = d.pendientes.filter(x => x && txt(x.texto, 200).trim()).map(x => ({ ...x, id: idOk(x.id), texto: txt(x.texto, 200), fecha: fechaOk(x.fecha), hecha: !!x.hecha, hechaEn: fechaOk(x.hechaEn), creada: num(x.creada) }));
    d.cuentas = d.cuentas.filter(c => c && c.id != null).map(c => ({ ...c, id: idOk(c.id), nombre: txt(c.nombre, 30) || 'Cuenta', inicial: num(c.inicial) }));
    if (!d.cuentas.length) d.cuentas = VACIO().cuentas;
    const a = d.ajustes;
    a.materias = a.materias.map(x => txt(x, 40)).filter(Boolean); if (!a.materias.length) a.materias = VACIO().ajustes.materias;
    for (const k of ['salida', 'entrada']) { d.categorias[k] = d.categorias[k].map(x => txt(x, 30)).filter(Boolean); if (!d.categorias[k].length) d.categorias[k] = VACIO().categorias[k]; }
    if (typeof a.moodle !== 'string' || !/^https?:\/\//.test(a.moodle)) a.moodle = VACIO().ajustes.moodle;
    if (![0, 1, 5, 15].includes(a.bloqueoMin)) a.bloqueoMin = 1;
    a.ultimoRespaldo = fechaOk(a.ultimoRespaldo);
    if (!(a.pin && typeof a.pin.sal === 'string' && typeof a.pin.hash === 'string')) a.pin = null;
    if (!(a.pin && a.huella && typeof a.huella.id === 'string')) a.huella = null;
    a.vibrar = a.vibrar !== false; a.oculto = a.oculto === true;
    if (!['chica', 'normal', 'grande'].includes(a.letra)) a.letra = 'normal';
    d.v = 1; d.t = num(d.t);
    return d;
  }
  let D = null, desdeLocal = false;
  try { const s = localStorage.getItem(CLAVE); if (s) { D = normalizar(JSON.parse(s)); desdeLocal = true; } } catch (e) { D = null; }
  if (!D) D = VACIO();

  let bd = null;
  const bdLista = new Promise(ok => {
    try {
      const r = indexedDB.open('punto', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('datos');
      r.onsuccess = () => { bd = r.result; ok(bd); }; r.onerror = () => ok(null); r.onblocked = () => ok(null);
    } catch (e) { ok(null); }
  });
  const leerBD = () => bdLista.then(b => b && new Promise(ok => {
    try { const q = b.transaction('datos').objectStore('datos').get('todo'); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); } catch (e) { ok(null); }
  }));
  let guardando = Promise.resolve();
  function escribirBD(obj) {
    guardando = guardando.then(() => bdLista).then(b => new Promise(ok => {
      if (!b) return ok();
      try {
        const t = b.transaction('datos', 'readwrite'); t.objectStore('datos').put(obj, 'todo');
        t.oncomplete = ok; t.onerror = t.onabort = () => { aviso('No se guardó. Intenta otra vez.'); ok(); };
      } catch (e) { ok(); }
    }));
  }
  function espejo(txt) { try { localStorage.setItem(CLAVE, txt); } catch (e) { try { localStorage.removeItem(CLAVE); } catch (_) { /* sin espacio */ } } }
  function guardar() { D.t = Date.now(); const txt = JSON.stringify(D); espejo(txt); escribirBD(JSON.parse(txt)); }

  // saldos y metas se calculan de los movimientos
  function saldo(cid) {
    const c = D.cuentas.find(x => x.id === cid); let s = c ? Number(c.inicial) || 0 : 0;
    for (const m of D.movs) {
      if (m.tipo === 'entrada' && m.cuenta === cid) s += m.monto;
      if (m.tipo === 'salida' && m.cuenta === cid) s -= m.monto;
      if (m.tipo === 'traspaso') { if (m.cuenta === cid) s -= m.monto; if (m.destino === cid) s += m.monto; }
      if (m.tipo === 'ahorro' && m.cuenta === cid) s -= m.monto;
      if ((m.tipo === 'retiro' || m.tipo === 'prestamo' || m.tipo === 'cobro') && m.cuenta === cid) s += m.monto;
      if ((m.tipo === 'prestar' || m.tipo === 'pago') && m.cuenta === cid) s -= m.monto;
    }
    return s;
  }
  const ahorrado = mid => D.movs.reduce((s, m) => s + (m.meta === mid ? (m.tipo === 'ahorro' ? m.monto : m.tipo === 'retiro' ? -m.monto : 0) : 0), 0);
  const totalCuentas = () => D.cuentas.reduce((s, c) => s + saldo(c.id), 0);
  const totalMetas = () => D.metas.reduce((s, m) => s + ahorrado(m.id), 0);
  const nombreCuenta = id => (D.cuentas.find(c => c.id === id) || {}).nombre || 'Cuenta borrada';
  const nombreMeta = id => (D.metas.find(x => x.id === id) || {}).nombre;
  // deudas: lo que falta = monto − abonos
  const abonos = id => D.movs.filter(m => m.deuda === id && (m.tipo === 'cobro' || m.tipo === 'pago'));
  const falta = x => Math.round((x.monto - abonos(x.id).reduce((s, m) => s + m.monto, 0)) * 100) / 100;
  const deudasActivas = tipo => D.deudas.filter(x => (!tipo || x.tipo === tipo) && falta(x) > 0);
  const totalDeudas = tipo => deudasActivas(tipo).reduce((s, x) => s + falta(x), 0);

  // cumpleaños: cuántos días faltan y cuántos cumple
  function proximo(p) {
    const h = hoyD(); let f = new Date(h.getFullYear(), p.mes - 1, p.dia);
    if (p.mes === 2 && p.dia === 29 && f.getMonth() !== 1) f = new Date(h.getFullYear(), 1, 28); // año no bisiesto
    if (f < h) { f = new Date(h.getFullYear() + 1, p.mes - 1, p.dia); if (p.mes === 2 && p.dia === 29 && f.getMonth() !== 1) f = new Date(h.getFullYear() + 1, 1, 28); }
    return { dias: Math.round((f - h) / 864e5), fecha: f, cumple: p.anio ? f.getFullYear() - p.anio : null };
  }
  const proximos = () => D.personas.map(p => ({ p, ...proximo(p) })).sort((a, b) => a.dias - b.dias || cmp(a.p.nombre.toLowerCase(), b.p.nombre.toLowerCase()));

  // ---------- avisos, vibración, chispas y números que cuentan ----------
  let tAviso;
  function aviso(txt, boton) {
    const a = $('#aviso'); a.innerHTML = esc(txt) + (boton ? `<button>${esc(boton.texto)}</button>` : '');
    if (boton) a.querySelector('button').onclick = () => { boton.accion(); a.classList.remove('ver'); };
    a.classList.add('ver'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('ver'), boton ? 6000 : 2600);
  }
  const vibra = p => { if (D.ajustes.vibrar !== false && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* sin vibrador */ } };
  const error = txt => { vibra([18, 40, 18]); aviso(txt); };
  function chispas(el, n = 14) {
    if (menosMov || !el) return; const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    for (let i = 0; i < n; i++) {
      const c = document.createElement('i'), a = (Math.PI * 2 * i) / n + Math.random() * .4, d = 34 + Math.random() * 40;
      c.className = 'chispa' + (i % 4 === 0 ? ' r' : ''); c.style.left = x - 3 + 'px'; c.style.top = y - 3 + 'px';
      c.style.setProperty('--dx', Math.cos(a) * d + 'px'); c.style.setProperty('--dy', Math.sin(a) * d + 'px');
      document.body.appendChild(c); setTimeout(() => c.remove(), 800);
    }
  }
  // al entrar a una sección los números cuentan desde 0; al refrescarla, desde el valor que ya se veía
  const ultimos = new Map(); let animar = true;
  function contar(root = vista) {
    $$('[data-cuenta]', root).forEach(el => {
      const fin = Number(el.dataset.cuenta), clave = el.dataset.clave, fmt = el.dataset.fmt === 'pesos' ? pesos : n => String(Math.round(n));
      const ini = animar ? 0 : clave && ultimos.has(clave) ? ultimos.get(clave) : fin;
      if (clave) ultimos.set(clave, fin);
      if (menosMov || ini === fin) { el.textContent = fmt(fin); return; }
      el.textContent = fmt(ini);
      const t0 = performance.now(), dur = 700;
      const paso = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(ini + (fin - ini) * e); if (k < 1) requestAnimationFrame(paso); else el.textContent = fmt(fin); };
      requestAnimationFrame(paso);
    });
    requestAnimationFrame(() => {
      $$('[data-ancho]', root).forEach(i => { i.style.width = i.dataset.ancho; });
      $$('.anillo .avance', root).forEach(c => { c.style.strokeDashoffset = c.dataset.off; });
    });
  }
  // el cargador de matriz de puntos (como el de la app vieja)
  function matriz(gira = false) {
    let p = '';
    for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 + i * Math.PI / 6, x = 32 + 24 * Math.cos(a), y = 32 + 24 * Math.sin(a); p += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2" fill="#fff" opacity="${(0.25 + 0.75 * i / 11).toFixed(2)}"/>`; }
    return `<svg class="matriz" viewBox="0 0 64 64" aria-hidden="true"><g class="${gira ? 'gira' : ''}">${p}</g><circle cx="32" cy="32" r="5" class="r"/></svg>`;
  }
  const anillo = (pct, txt) => { const r = 36, c = 2 * Math.PI * r, k = Math.max(0, Math.min(1, pct || 0));
    return `<svg class="anillo" viewBox="0 0 84 84" aria-hidden="true"><circle class="base" cx="42" cy="42" r="${r}"/><circle class="avance" cx="42" cy="42" r="${r}" stroke-dasharray="${c.toFixed(1)}" style="stroke-dashoffset:${(animar ? c : c * (1 - k)).toFixed(1)}" data-off="${(c * (1 - k)).toFixed(1)}"/><text x="42" y="50" text-anchor="middle">${esc(txt)}</text></svg>`; };
  const pct = (a, b) => (b > 0 ? Math.floor(100 * Math.max(0, a) / b) : 0) + '%';
  // dibujos de puntos (# blanco, r rojo) que se encienden uno por uno
  const GLIFOS = {
    tareas: ['........#', '.......##', '......##.', '#....##..', '##..##...', '.####....', '..##.....'],
    dinero: ['...r...', '.#####.', '##.#...', '.###...', '...###.', '...#.##', '.#####.', '...#...'],
    cumple: ['..r.r.r..', '..#.#.#..', '.#######.', '.#.#.#.#.', '#########', '#.......#', '#########'],
  };
  function glifo(nombre) {
    const f = GLIFOS[nombre], s = 12; let k = 0, p = '';
    f.forEach((fila, y) => [...fila].forEach((ch, x) => {
      p += ch === '.' ? `<circle class="off" cx="${x * s + 6}" cy="${y * s + 6}" r="3.6"/>` : `<circle class="on${ch === 'r' ? ' r' : ''}" style="--k:${k++}" cx="${x * s + 6}" cy="${y * s + 6}" r="4.6"/>`;
    }));
    return `<svg class="glifo" viewBox="0 0 ${f[0].length * s} ${f.length * s}" aria-hidden="true">${p}</svg>`;
  }
  const vacioGlifo = (g, txt) => `<div class="vacio-glifo">${glifo(g)}<p>${txt}</p></div>`;
  const ICO = {
    ajustes: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/></svg>',
    candado: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    izq: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    ojo: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    ojoNo: '<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a18 18 0 0 1-3.2 4.1M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7c1.8 0 3.4-.5 4.7-1.3M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
    lupa: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>', der: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  };
  const PALOMITA = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  // ---------- botón de atrás del celular ----------
  // La pila es: Hoy → otra sección → hoja abierta. Atrás cierra la hoja, luego regresa a Hoy, luego sale de la app.
  let prof = (history.state && history.state.p) || 0, ignorarPop = 0, ignorarHasta = 0, tHist = 0;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  function historial() {
    clearTimeout(tHist);
    tHist = setTimeout(() => {
      const t = (seccion && seccion !== 'hoy' ? 1 : 0) + (hojaAbierta ? 1 : 0);
      if (t > prof) while (prof < t) { prof++; history.pushState({ p: prof }, ''); }
      else if (t < prof) { ignorarPop++; ignorarHasta = Date.now() + 1000; history.go(t - prof); prof = t; }
    }, 0);
  }
  addEventListener('popstate', e => {
    if (ignorarPop && Date.now() < ignorarHasta) { ignorarPop--; return; }
    ignorarPop = 0; prof = (e.state && e.state.p) || 0;
    if (bloqueada) return;
    if (hojaAbierta) cerrarHoja(); else if (seccion !== 'hoy') ir('hoy'); else historial();
  });

  // ---------- hoja de abajo ----------
  let hojaAbierta = false, tCierre = 0;
  const hoja = $('#hoja'), panel = $('.hoja-panel'), fondo = $('.hoja-fondo');
  function abrirHoja(html, montar) {
    clearTimeout(tCierre);
    $('#hoja-cuerpo').innerHTML = html; hoja.hidden = false; panel.scrollTop = 0; panel.style.transform = '';
    hojaAbierta = true; document.documentElement.classList.add('con-hoja');
    requestAnimationFrame(() => requestAnimationFrame(() => { if (hojaAbierta) hoja.classList.add('abierta'); }));
    if (montar) montar($('#hoja-cuerpo'));
    if (!panel.contains(document.activeElement)) panel.focus({ preventScroll: true });
    historial();
  }
  function cerrarHoja() {
    if (!hojaAbierta) return;
    hojaAbierta = false; hoja.classList.remove('abierta'); document.documentElement.classList.remove('con-hoja');
    if (panel.contains(document.activeElement)) document.activeElement.blur();
    tCierre = setTimeout(() => { hoja.hidden = true; $('#hoja-cuerpo').innerHTML = ''; }, 380);
    historial();
  }
  hoja.addEventListener('click', e => { if (e.target.closest('[data-cerrar]')) cerrarHoja(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && hojaAbierta) cerrarHoja(); });
  // arrastrar la hoja hacia abajo la cierra
  (() => {
    let y0 = 0, x0 = 0, t0 = 0, dy = 0, posible = false, activo = false;
    panel.addEventListener('touchstart', e => {
      activo = false; dy = 0;
      if (e.touches.length !== 1 || !hojaAbierta) { posible = false; return; }
      const t = e.touches[0]; y0 = t.clientY; x0 = t.clientX; t0 = performance.now();
      posible = !!e.target.closest('.hoja-agarre') || (panel.scrollTop <= 0 && !e.target.closest('input, textarea, select, .desliza'));
    }, { passive: true });
    panel.addEventListener('touchmove', e => {
      if (!posible) return;
      const t = e.touches[0], d = t.clientY - y0, dx = t.clientX - x0;
      if (!activo) {
        if (d > 10 && d > Math.abs(dx) * 1.2) { activo = true; panel.classList.add('arrastra'); }
        else { if (d < -6 || Math.abs(dx) > 10) posible = false; return; }
      }
      if (e.cancelable) e.preventDefault();
      dy = Math.max(0, d - 10); panel.style.transform = `translateY(${dy}px)`; fondo.style.opacity = String(Math.max(0, 1 - dy / 420));
    }, { passive: false });
    const soltar = () => {
      posible = false; if (!activo) return; activo = false;
      panel.classList.remove('arrastra'); fondo.style.opacity = ''; panel.style.transform = '';
      const v = dy / Math.max(1, performance.now() - t0);
      if (dy > 120 || (v > .5 && dy > 40)) cerrarHoja();
    };
    panel.addEventListener('touchend', soltar); panel.addEventListener('touchcancel', soltar);
  })();

  // pastillas que se eligen (una a la vez); "Otra fecha" no tiene data-v y abre el calendario
  function pastillas(cont, alElegir) {
    cont.addEventListener('click', e => {
      const b = e.target.closest('.pastilla[data-v]'); if (!b || !cont.contains(b)) return;
      $$('.pastilla', cont).forEach(x => x.classList.toggle('sel', x === b)); vibra(5); alElegir && alElegir(b.dataset.v, b);
    });
  }

  // ---------- navegación ----------
  const ORDEN = ['hoy', 'tareas', 'dinero', 'gente'];
  let seccion = null, diaVisto = hoyIso();
  const VISTAS = { hoy: vHoy, tareas: vTareas, dinero: vDinero, gente: vGente, ajustes: vAjustes };
  function ir(s, anim = true) {
    if (!VISTAS[s]) s = 'hoy';
    const antes = seccion, cambia = s !== antes, y = cambia ? 0 : scrollY; // leer o mover el scroll obliga a medir la página: solo cuando hace falta
    seccion = s; animar = anim; diaVisto = hoyIso(); vista.onclick = null;
    $$('.barra [data-ir]').forEach(b => { const on = b.dataset.ir === s; b.classList.toggle('activo', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    moverPunto(cambia && antes !== null);
    VISTAS[s]();
    // el contenido es nuevo cada vez, así que sus animaciones empiezan solas: no hace falta forzar un reflow
    const a = ORDEN.indexOf(antes), b = ORDEN.indexOf(s);
    vista.className = !anim ? 'quieta' : cambia && a >= 0 && b >= 0 ? `entra ${b > a ? 'der' : 'izq'}` : 'entra';
    contar();
    if (cambia) { if (antes !== null) scrollTo(0, 0); historial(); } else if (y) scrollTo(0, y);
  }
  const refrescar = () => { if (seccion) ir(seccion, false); };
  const enSeccion = (s, f) => { if (seccion === s && !bloqueada) f(); };
  // el punto rojo de la barra se desliza a la sección activa (la columna se calcula con CSS, sin medir nada)
  const COLUMNA = { hoy: 0, tareas: 1, dinero: 3, gente: 4 };
  function moverPunto(deslizar) {
    const p = $('.barra-punto'), i = COLUMNA[seccion];
    if (i === undefined) { p.style.opacity = '0'; return; }
    p.style.setProperty('--i', i); p.style.opacity = '1';
    if (deslizar && !menosMov) { p.classList.remove('estira'); requestAnimationFrame(() => p.classList.add('estira')); }
    if (!p.classList.contains('listo')) requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add('listo')));
  }
  // con el teclado abierto se esconde la barra de abajo (se revisa un poco después del cambio de tamaño, sin frenar el dibujo)
  let altoMax = 0, tAlto = 0;
  addEventListener('resize', () => { clearTimeout(tAlto); tAlto = setTimeout(() => {
    altoMax = Math.max(altoMax, innerHeight);
    document.documentElement.classList.toggle('teclado-abierto', innerHeight < altoMax * .78);
  }, 90); });
  addEventListener('load', () => { altoMax = innerHeight; }, { once: true });
  $$('.barra [data-ir]').forEach(b => b.onclick = () => {
    if (b.dataset.ir === seccion) { scrollTo({ top: 0, behavior: menosMov ? 'auto' : 'smooth' }); return; }
    vibra(6); ir(b.dataset.ir);
  });
  $('#btn-mas').onclick = () => { vibra(8); abrirHoja(`<h3>¿Qué anotas?</h3><div class="opciones-mas entra">
      <button data-n="salida"><span class="dot rojo">−$</span>Gasto</button><button data-n="entrada"><span class="dot">+$</span>Entrada</button>
      <button data-n="tarea"><span class="dot">✓</span>Tarea</button><button data-n="pendiente"><span class="dot">○</span>Pendiente</button>
      <button data-n="deuda"><span class="dot">⇄</span>Préstamo o deuda</button><button data-n="cumple"><span class="dot">*</span>Cumpleaños</button></div>`,
    c => c.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (!b) return; cerrarHoja(); setTimeout(() => nuevo(b.dataset.n), 340); })); };
  function nuevo(que) {
    if (que === 'salida' || que === 'entrada') hojaMov({ tipo: que });
    else if (que === 'tarea') { ir('tareas'); setTimeout(() => { const t = $('#t-texto'); if (t) { t.focus(); t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, 140); }
    else if (que === 'cumple') hojaPersona();
    else if (que === 'deuda') hojaDeuda();
    else if (que === 'pendiente') { tLista = 'personal'; if (seccion === 'tareas') refrescar(); else ir('tareas'); setTimeout(() => { const t = $('#pe-texto'); if (t) { t.focus(); t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, 140); }
  }
  // ojo para tapar o mostrar las cantidades de dinero
  const botonOjo = () => `<button class="icono-btn" id="ojo" aria-label="${D.ajustes.oculto ? 'Mostrar cantidades' : 'Ocultar cantidades'}" aria-pressed="${D.ajustes.oculto}">${D.ajustes.oculto ? ICO.ojoNo : ICO.ojo}</button>`;
  function conectarOjo() { const b = $('#ojo'); if (b) b.onclick = () => { D.ajustes.oculto = !D.ajustes.oculto; guardar(); vibra(8); ultimos.clear(); refrescar(); aviso(D.ajustes.oculto ? 'Cantidades ocultas.' : 'Cantidades visibles.'); }; }
  const aplicarLetra = () => { document.documentElement.dataset.letra = D.ajustes.letra; };

  // ---------- HOY ----------
  function vHoy() {
    const h = hoyD(), hoyS = iso(h), pend = D.tareas.filter(t => !t.hecha).sort((a, b) => cmp(a.fecha, b.fecha) || a.creada - b.creada);
    const prox = proximos(), hoyC = prox.filter(x => x.dias === 0), sig = prox.find(x => x.dias > 0);
    const masMes = sig ? prox.filter(x => x.dias > 0 && x.dias <= 30).length - 1 : 0;
    const inicioMes = iso(new Date(h.getFullYear(), h.getMonth(), 1));
    const gastosMes = D.movs.filter(m => m.tipo === 'salida' && m.fecha >= inicioMes && m.fecha <= hoyS).reduce((s, m) => s + m.monto, 0);
    const meta = D.metas[0], total = totalCuentas(), apartado = totalMetas(), hayDatos = D.tareas.length + D.movs.length + D.personas.length > 0;
    const sinRespaldo = (hayDatos || D.deudas.length + D.pendientes.length > 0) && (!D.ajustes.ultimoRespaldo || difDias(D.ajustes.ultimoRespaldo, hoyS) >= 7);
    const lunes = masDias(h, -((h.getDay() + 6) % 7)), semana = Array.from({ length: 7 }, (_, i) => iso(masDias(lunes, i)));
    const atrasadas = pend.filter(t => t.fecha < hoyS).length, paraHoy = pend.filter(t => t.fecha === hoyS).length;
    const examen = pend.find(t => t.tipo === 'examen' && t.fecha >= hoyS && difDias(hoyS, t.fecha) <= 1);
    const urgentes = deudasActivas().filter(x => x.limite && difDias(hoyS, x.limite) <= 3).sort((a, b) => cmp(a.limite, b.limite));
    const teDeben = totalDeudas('meDeben'), debes = totalDeudas('debo');
    const misPend = D.pendientes.filter(x => !x.hecha).sort(ordenPend);
    const nota = atrasadas ? `Tienes ${atrasadas} ${atrasadas === 1 ? 'tarea atrasada' : 'tareas atrasadas'}.`
      : examen ? `${examen.fecha === hoyS ? 'Hoy' : 'Mañana'} tienes examen de ${esc(examen.materia)}.`
      : paraHoy ? `Hoy entregas ${paraHoy === 1 ? 'una tarea' : `${paraHoy} tareas`}.`
      : pend.length ? 'Vas al día con tus tareas.' : 'No tienes nada pendiente.';
    vista.innerHTML = `
      <header class="portada">
        <div class="portada-btns">${botonOjo()}${D.ajustes.pin ? `<button class="icono-btn" id="bloquear" aria-label="Bloquear">${ICO.candado}</button>` : ''}<button class="icono-btn" id="a-ajustes" aria-label="Ajustes">${ICO.ajustes}</button></div>
        <h1 class="dot dia-num" aria-label="${larga(h)}">${h.getDate()}<i class="punto-rojo"></i></h1>
        <div class="portada-txt" aria-hidden="true"><b>${mayus(DIAS[h.getDay()])}</b><span>${MESES[h.getMonth()]} ${h.getFullYear()}</span></div>
        <p class="portada-saludo">${saludoHora()}. ${nota}</p>
      </header>
      ${hoyC.map(x => `<section class="tarjeta hoy-cumple"><span class="dot rojo">Cumpleaños</span><b style="font-size:22px">Hoy cumple ${esc(x.p.nombre)}${x.cumple ? ` ${x.cumple} años` : ''}</b>${x.p.ideas ? `<p class="tenue" style="margin:8px 0 0">Ideas: ${esc(x.p.ideas)}</p>` : ''}</section>`).join('')}
      <div class="widgets">
        <button class="widget" data-va="tareas" aria-label="Tareas: ${pend.length} pendientes">
          <span class="w-et">Tareas</span>
          <span class="dot w-num" data-cuenta="${pend.length}" data-clave="w-pend">${pend.length}</span>
          <small>${pend.length ? `${pend.length === 1 ? 'pendiente' : 'pendientes'} · la más cercana <b>${cuando(pend[0].fecha)}</b>` : 'Todo entregado'}</small>
          <span class="puntos7" aria-hidden="true">${semana.map(f => { const ts = pend.filter(t => t.fecha === f); return `<i class="${ts.some(t => t.tipo === 'examen') ? 'ex' : ts.length ? 'con' : ''} ${f === hoyS ? 'hoy' : ''}"></i>`; }).join('')}</span>
        </button>
        <button class="widget" data-va="gente" aria-label="Cumpleaños">
          <span class="w-et">Cumpleaños</span>
          ${hoyC.length ? `<span class="dot w-num rojo">HOY</span><small>cumple <b>${esc(hoyC[0].p.nombre)}</b></small>`
            : sig ? `<span class="dot w-num" data-cuenta="${sig.dias}" data-clave="w-cumple">${sig.dias}</span><small>${sig.dias === 1 ? 'día' : 'días'} para el de <b>${esc(sig.p.nombre)}</b>${masMes > 0 ? ` y ${masMes} más este mes` : ''}</small>`
            : `<span class="dot w-num tenue">0</span><small>Agrega los cumpleaños de tu familia y amigos</small>`}
        </button>
        <button class="widget ancho" data-va="dinero" aria-label="Dinero">
          <span class="w-et">Tu dinero</span>
          <span class="dot w-dinero" data-cuenta="${total}" data-fmt="pesos" data-clave="total">${pesos(total)}</span>
          <small>Gastaste <b>${pesos(gastosMes)}</b> en ${MESES[h.getMonth()]}${apartado ? ` · ${pesos(apartado)} apartado en metas` : ''}${teDeben ? ` · te deben ${pesos(teDeben)}` : ''}${debes ? ` · debes ${pesos(debes)}` : ''}</small>
        </button>
        ${meta ? `<button class="widget ancho w-meta" data-va="dinero" aria-label="Meta ${esc(meta.nombre)}">${anillo(ahorrado(meta.id) / meta.objetivo, pct(ahorrado(meta.id), meta.objetivo))}
          <span><span class="w-et">Meta</span><b>${esc(meta.nombre)}</b><small>${pesos(ahorrado(meta.id))} de ${pesos(meta.objetivo)} · ${ritmo(meta)}</small></span></button>` : ''}
      </div>
      ${pend.length ? `<section class="tarjeta"><h2>Para entregar <button data-va="tareas">Ver todas</button></h2>
        <ul class="mini-lista">${pend.slice(0, 4).map(t => { const n = difDias(hoyS, t.fecha); return `<li><span>${esc(t.materia)}${t.tipo === 'examen' ? ' · <span class="rojo">examen</span>' : ''}<br><span class="tenue">${esc(t.texto)}</span></span><span class="cuando ${n <= 1 ? 'rojo' : ''}">${cuando(t.fecha)}</span></li>`; }).join('')}</ul>
      </section>` : ''}
      ${urgentes.length ? `<section class="tarjeta"><h2>Cobros y pagos <button data-va="dinero" data-ancla="deudas">Ver deudas</button></h2>
        <ul class="mini-lista">${urgentes.slice(0, 4).map(x => { const n = difDias(hoyS, x.limite); return `<li><span>${x.tipo === 'meDeben' ? `${esc(x.quien)} te debe` : `Le debes a ${esc(x.quien)}`}<br><span class="tenue">${pesos(falta(x))}</span></span><span class="cuando ${n <= 0 ? 'rojo' : ''}">${n < 0 ? `venció ${cuando(x.limite)}` : cuando(x.limite)}</span></li>`; }).join('')}</ul>
      </section>` : ''}
      ${misPend.length ? `<section class="tarjeta"><h2>Tus pendientes <button data-va="tareas" data-lista="personal">Ver todos</button></h2>
        <ul class="mini-lista">${misPend.slice(0, 3).map(x => `<li><span>${esc(x.texto)}</span><span class="cuando ${x.fecha && x.fecha <= hoyS ? 'rojo' : ''}">${x.fecha ? cuando(x.fecha) : ''}</span></li>`).join('')}</ul>
      </section>` : ''}
      ${sinRespaldo ? `<section class="tarjeta recordatorio"><p><b>Haz un respaldo.</b> Tus datos solo viven en este celular. ${D.ajustes.ultimoRespaldo ? `El último fue ${cuando(D.ajustes.ultimoRespaldo)}.` : 'Todavía no haces ninguno.'}</p><button class="btn sec" id="respaldar">Guardar respaldo</button></section>` : ''}`;
    $$('[data-va]').forEach(b => b.onclick = () => { vibra(6); if (b.dataset.va === 'tareas') tLista = b.dataset.lista || 'prepa'; ir(b.dataset.va);
      if (b.dataset.ancla) setTimeout(() => { const a = document.getElementById(b.dataset.ancla); if (a) a.scrollIntoView({ behavior: menosMov ? 'auto' : 'smooth', block: 'start' }); }, 120); });
    $('#a-ajustes').onclick = () => ir('ajustes'); conectarOjo();
    const bq = $('#bloquear'); if (bq) bq.onclick = () => bloquear(false);
    const rs = $('#respaldar'); if (rs) rs.onclick = respaldar;
    if (hoyC.length && animar) setTimeout(() => enSeccion('hoy', () => chispas($('.hoy-cumple'), 22)), 500);
  }
  function ritmo(m) {
    const falta = m.objetivo - ahorrado(m.id);
    if (falta <= 0) return '¡Ya la alcanzaste!';
    if (!m.fecha) return `Te faltan ${pesos(falta)}.`;
    const meses = Math.max(1, (deIso(m.fecha).getFullYear() - hoyD().getFullYear()) * 12 + deIso(m.fecha).getMonth() - hoyD().getMonth());
    return `Para ${MESES[deIso(m.fecha).getMonth()]} de ${deIso(m.fecha).getFullYear()}: aparta ${pesos(falta / meses)} al mes.`;
  }

  // ---------- TAREAS ----------
  let tMateria = null, tTipo = 'tarea', tFecha = null, tTexto = '', tLista = 'prepa';
  const segmento = () => { const n = D.pendientes.filter(x => !x.hecha).length;
    return `<div class="alterna segmento" id="t-lista" role="tablist"><button role="tab" data-v="prepa" class="${tLista === 'prepa' ? 'sel' : ''}" aria-selected="${tLista === 'prepa'}">Prepa</button><button role="tab" data-v="personal" class="${tLista === 'personal' ? 'sel' : ''}" aria-selected="${tLista === 'personal'}">Personal${n ? ` · ${n}` : ''}</button></div>`; };
  function conectarSegmento() { $('#t-lista').onclick = e => { const b = e.target.closest('[data-v]'); if (!b || b.dataset.v === tLista) return; vibra(5); tLista = b.dataset.v; ir('tareas', true); }; }
  function vTareas() {
    if (tLista === 'personal') return vPersonal();
    const h = hoyD(), hoyS = iso(h), pend = D.tareas.filter(t => !t.hecha).sort((a, b) => cmp(a.fecha, b.fecha) || a.creada - b.creada);
    const nHechas = D.tareas.filter(t => t.hecha).length, hechas = D.tareas.filter(t => t.hecha).sort((a, b) => cmp(b.hechaEn || '', a.hechaEn || '')).slice(0, 15);
    const lunes = masDias(h, -((h.getDay() + 6) % 7)), semana = Array.from({ length: 7 }, (_, i) => masDias(lunes, i));
    const tareasSemana = pend.filter(t => t.fecha >= iso(semana[0]) && t.fecha <= iso(semana[6]));
    const n = pend.length, primera = pend[0];
    if (!D.ajustes.materias.includes(tMateria)) tMateria = null;
    if (!tFecha || tFecha < hoyS) tFecha = hoyS;
    const fechas = Array.from({ length: 8 }, (_, i) => masDias(h, i)), enLista = fechas.some(d => iso(d) === tFecha);
    const grupos = {}; pend.forEach(t => { (grupos[t.fecha] = grupos[t.fecha] || []).push(t); });
    vista.innerHTML = `
      <div class="cab"><div><h1>Tareas prepa</h1><p>${larga(h)}</p></div><button class="btn-chico" id="moodle">Moodle</button></div>
      ${segmento()}
      <div class="estado">${matriz(n > 0)}<div><b>${n ? `${n} ${n === 1 ? 'pendiente' : 'pendientes'}` : 'Todo entregado'}</b><span>${n ? `La más cercana: ${cuando(primera.fecha)}` : 'Nada pendiente'}</span></div></div>
      <section class="tarjeta"><h2>Esta semana <span>${tareasSemana.length ? `${tareasSemana.length} ${tareasSemana.length === 1 ? 'tarea' : 'tareas'}` : 'Sin tareas'}</span></h2>
        <div class="semana">${'LMMJVSD'.split('').map(l => `<span class="ld" aria-hidden="true">${l}</span>`).join('')}
        ${semana.map(d => { const f = iso(d), ts = pend.filter(t => t.fecha === f), cls = f < hoyS ? 'pasado' : f === hoyS ? 'hoy' : 'futuro';
          return `<span class="d ${cls} ${ts.length ? 'con' : ''} ${ts.some(t => t.tipo === 'examen') ? 'examen' : ''}" ${ts.length ? `aria-label="${d.getDate()}: ${ts.length} pendientes"` : ''}>${d.getDate()}</span>`; }).join('')}</div>
      </section>
      <section class="tarjeta">
        <h2>Materia <button id="ed-materias">Editar</button></h2>
        <div class="pastillas" id="t-materias">${D.ajustes.materias.map(m => `<button class="pastilla ${m === tMateria ? 'sel' : ''}" data-v="${esc(m)}">${esc(m)}</button>`).join('')}</div>
        <span class="etq">Qué hay que hacer</span>
        <div class="dos"><textarea class="campo" id="t-texto" rows="2" placeholder="Ej. ejercicios pág. 45, del 1 al 20" maxlength="300">${esc(tTexto)}</textarea>
          <div class="alterna" id="t-tipo"><button data-v="tarea" class="${tTipo === 'tarea' ? 'sel' : ''}">Tarea</button><button data-v="examen" class="${tTipo === 'examen' ? 'sel' : ''}">Examen</button></div></div>
        <span class="etq">Para cuándo</span>
        <div class="pastillas desliza" id="t-fechas">${fechas.map((d, i) => `<button class="pastilla ${iso(d) === tFecha ? 'sel' : ''}" data-v="${iso(d)}">${i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : `${DIAS_C[d.getDay()]} ${d.getDate()}`}</button>`).join('')}
          <label class="pastilla ${enLista ? '' : 'sel'}" style="position:relative"><span id="t-otra-txt">${enLista ? 'Otra fecha' : cuando(tFecha)}</span><input type="date" id="t-otra" min="${hoyS}" aria-label="Elegir otra fecha" style="position:absolute;inset:0;opacity:0;width:100%"></label></div>
        <div class="acciones"><button class="btn" id="t-anotar">Anotar ${tTipo}</button></div>
      </section>
      <section class="tarjeta" id="lista-pend"><h2>Pendientes</h2>
        ${n ? Object.entries(grupos).map(([f, ts]) => { const dd = difDias(hoyS, f); return `<p class="grupo-t ${dd <= 1 ? 'rojo' : ''}">${dd < 0 ? `Se pasó la fecha (${cuando(f)})` : dd === 0 ? 'Vence hoy' : dd === 1 ? 'Mañana' : larga(deIso(f))}</p>${ts.map(filaTarea).join('')}`; }).join('')
          : vacioGlifo('tareas', 'No tienes nada pendiente. Cuando anotes algo aparece aquí.')}
      </section>
      ${hechas.length ? `<section class="tarjeta"><details><summary class="tenue" style="cursor:pointer">Entregadas (${nHechas})</summary><div style="margin-top:10px">${hechas.map(filaTarea).join('')}</div></details></section>` : ''}`;
    $('#moodle').onclick = abrirMoodle; conectarSegmento();
    pastillas($('#t-materias'), v => { tMateria = v; });
    $('#t-texto').oninput = e => { tTexto = e.target.value; };
    $('#t-tipo').onclick = e => { const b = e.target.closest('button'); if (!b) return; vibra(5); tTipo = b.dataset.v; $$('#t-tipo button').forEach(x => x.classList.toggle('sel', x === b)); $('#t-anotar').textContent = `Anotar ${tTipo}`; };
    pastillas($('#t-fechas'), v => { tFecha = v; $('#t-otra-txt').textContent = 'Otra fecha'; });
    $('#t-otra').onchange = e => { if (!e.target.value || e.target.value < hoyIso()) return; tFecha = e.target.value; refrescar(); };
    $('#ed-materias').onclick = () => hojaLista('Materias', D.ajustes.materias, l => { D.ajustes.materias = l; });
    $('#t-anotar').onclick = e => {
      const texto = $('#t-texto').value.trim();
      if (!tMateria) return error('Elige la materia.');
      if (!texto) { $('#t-texto').focus(); return error('Escribe qué hay que hacer.'); }
      D.tareas.push({ id: uid(), materia: tMateria, texto, tipo: tTipo, fecha: tFecha, hecha: false, creada: Date.now() });
      guardar(); vibra(12); chispas(e.target); aviso(`Anotada para ${cuando(tFecha)}.`);
      tMateria = null; tTipo = 'tarea'; tTexto = ''; $('#t-texto').blur();
      setTimeout(() => enSeccion('tareas', refrescar), 250);
    };
    conectarTareas();
  }
  const filaTarea = t => `<div class="tarea ${t.hecha ? 'hecha' : ''}" data-id="${t.id}"><button class="palomita ${t.hecha ? 'on' : ''}" aria-label="${t.hecha ? 'Marcar como pendiente' : 'Marcar como entregada'}" aria-pressed="${t.hecha}">${PALOMITA}</button>
    <div><span class="materia">${esc(t.materia)}${t.tipo === 'examen' ? '<span class="marca-examen">examen</span>' : ''}</span><p>${esc(t.texto)}</p></div><button class="mas-op" aria-label="Opciones">⋯</button></div>`;
  function conectarTareas() {
    vista.onclick = e => {
      const fila = e.target.closest('.tarea'); if (!fila) return;
      const t = D.tareas.find(x => x.id === fila.dataset.id); if (!t) return;
      const b = e.target.closest('.palomita');
      if (b) {
        if (b.disabled) return; b.disabled = true;
        t.hecha = !t.hecha; t.hechaEn = t.hecha ? hoyIso() : null; guardar();
        b.classList.toggle('on', t.hecha);
        if (t.hecha) {
          vibra([10, 30, 16]); chispas(b, 16);
          setTimeout(() => fila.classList.add('sale'), 380); setTimeout(() => enSeccion('tareas', refrescar), 720);
          aviso('¡Entregada!', { texto: 'Deshacer', accion: () => { t.hecha = false; t.hechaEn = null; guardar(); refrescar(); } });
        } else { vibra(6); setTimeout(() => enSeccion('tareas', refrescar), 200); }
      } else if (e.target.closest('.mas-op')) hojaTarea(t);
    };
  }
  function hojaTarea(t) {
    abrirHoja(`<h3>${esc(t.materia)}</h3><p class="tenue" style="margin:0 0 14px">${t.tipo === 'examen' ? 'Examen' : 'Tarea'} para ${cuando(t.fecha)}</p>
      <span class="etq">Qué hay que hacer</span><textarea class="campo" id="e-texto" rows="3" maxlength="300">${esc(t.texto)}</textarea>
      <span class="etq">Fecha de entrega</span><input class="campo" type="date" id="e-fecha" value="${t.fecha}">
      <div class="acciones"><button class="btn" id="e-guardar">Guardar cambios</button><button class="btn peligro" id="e-borrar">Borrar</button></div>`, c => {
      $('#e-guardar', c).onclick = () => { const tx = $('#e-texto', c).value.trim(), f = $('#e-fecha', c).value; if (!tx || !f) return error('Falta el texto o la fecha.'); t.texto = tx; t.fecha = f; guardar(); vibra(10); cerrarHoja(); refrescar(); };
      $('#e-borrar', c).onclick = () => { const i = D.tareas.indexOf(t); if (i < 0) return; D.tareas.splice(i, 1); guardar(); cerrarHoja(); refrescar();
        aviso('Tarea borrada.', { texto: 'Deshacer', accion: () => { D.tareas.splice(Math.min(i, D.tareas.length), 0, t); guardar(); refrescar(); } }); };
    });
  }
  // ---------- PENDIENTES PERSONALES ----------
  let peFecha = null, peTexto = '';
  const ordenPend = (a, b) => (a.fecha && b.fecha ? cmp(a.fecha, b.fecha) : a.fecha ? -1 : b.fecha ? 1 : 0) || a.creada - b.creada;
  function vPersonal() {
    const h = hoyD(), hoyS = iso(h), pend = D.pendientes.filter(x => !x.hecha).sort(ordenPend);
    const hechos = D.pendientes.filter(x => x.hecha).sort((a, b) => cmp(b.hechaEn || '', a.hechaEn || '')), n = pend.length;
    if (peFecha && peFecha < hoyS) peFecha = null;
    const opciones = [['', 'Sin fecha'], [hoyS, 'Hoy'], [iso(masDias(h, 1)), 'Mañana']], enLista = opciones.some(o => o[0] === (peFecha || ''));
    vista.innerHTML = `
      <div class="cab"><div><h1>Pendientes</h1><p>Lo que no es de la prepa</p></div></div>
      ${segmento()}
      <div class="estado">${matriz(n > 0)}<div><b>${n ? `${n} ${n === 1 ? 'pendiente' : 'pendientes'}` : 'Nada pendiente'}</b><span>${n ? (pend[0].fecha ? `El más cercano: ${cuando(pend[0].fecha)}` : 'Ninguno tiene fecha') : 'Anota lo que tengas que hacer o comprar'}</span></div></div>
      <section class="tarjeta">
        <span class="etq">Qué tienes que hacer</span>
        <input class="campo" id="pe-texto" maxlength="200" placeholder="Ej. comprar cadena para la bici" value="${esc(peTexto)}" autocomplete="off">
        <span class="etq">Para cuándo</span>
        <div class="pastillas desliza" id="pe-fechas">${opciones.map(([v, t]) => `<button class="pastilla ${(peFecha || '') === v ? 'sel' : ''}" data-v="${v}">${t}</button>`).join('')}
          <label class="pastilla ${enLista ? '' : 'sel'}" style="position:relative"><span id="pe-otra-txt">${enLista ? 'Otra fecha' : cuando(peFecha)}</span><input type="date" id="pe-otra" min="${hoyS}" aria-label="Elegir otra fecha" style="position:absolute;inset:0;opacity:0;width:100%"></label></div>
        <div class="acciones"><button class="btn" id="pe-anotar">Anotar pendiente</button></div>
      </section>
      <section class="tarjeta" id="lista-personal"><h2>Por hacer</h2>
        ${n ? pend.map(filaPend).join('') : vacioGlifo('tareas', 'No tienes pendientes. Lo que anotes aquí también sale en Hoy.')}
      </section>
      ${hechos.length ? `<section class="tarjeta"><details><summary class="tenue" style="cursor:pointer">Hechos (${hechos.length})</summary><div style="margin-top:10px">${hechos.slice(0, 20).map(filaPend).join('')}</div>
        <button class="btn-chico" id="pe-limpiar" style="margin-top:12px">Borrar los hechos</button></details></section>` : ''}`;
    conectarSegmento();
    $('#pe-texto').oninput = e => { peTexto = e.target.value; };
    $('#pe-texto').onkeydown = e => { if (e.key === 'Enter') $('#pe-anotar').click(); };
    pastillas($('#pe-fechas'), v => { peFecha = v || null; $('#pe-otra-txt').textContent = 'Otra fecha'; });
    $('#pe-otra').onchange = e => { if (!e.target.value || e.target.value < hoyIso()) return; peFecha = e.target.value; refrescar(); };
    $('#pe-anotar').onclick = e => {
      const texto = $('#pe-texto').value.trim(); if (!texto) { $('#pe-texto').focus(); return error('Escribe qué tienes que hacer.'); }
      D.pendientes.push({ id: uid(), texto, fecha: peFecha, hecha: false, hechaEn: null, creada: Date.now() });
      guardar(); vibra(12); chispas(e.target); aviso(peFecha ? `Anotado para ${cuando(peFecha)}.` : 'Anotado.');
      peTexto = ''; $('#pe-texto').blur(); setTimeout(() => enSeccion('tareas', refrescar), 250);
    };
    const lim = $('#pe-limpiar'); if (lim) lim.onclick = () => { const antes = D.pendientes.slice(); D.pendientes = D.pendientes.filter(x => !x.hecha); guardar(); refrescar();
      aviso('Hechos borrados.', { texto: 'Deshacer', accion: () => { D.pendientes = antes; guardar(); refrescar(); } }); };
    vista.onclick = e => {
      const fila = e.target.closest('[data-pid]'); if (!fila) return;
      const x = D.pendientes.find(y => y.id === fila.dataset.pid); if (!x) return;
      const b = e.target.closest('.palomita');
      if (b) {
        if (b.disabled) return; b.disabled = true;
        x.hecha = !x.hecha; x.hechaEn = x.hecha ? hoyIso() : null; guardar(); b.classList.toggle('on', x.hecha);
        if (x.hecha) { vibra([10, 30, 16]); chispas(b, 16); setTimeout(() => fila.classList.add('sale'), 380); setTimeout(() => enSeccion('tareas', refrescar), 720);
          aviso('¡Hecho!', { texto: 'Deshacer', accion: () => { x.hecha = false; x.hechaEn = null; guardar(); refrescar(); } }); }
        else { vibra(6); setTimeout(() => enSeccion('tareas', refrescar), 200); }
      } else if (e.target.closest('.mas-op')) hojaPend(x);
    };
  }
  const filaPend = x => `<div class="tarea ${x.hecha ? 'hecha' : ''}" data-pid="${x.id}"><button class="palomita ${x.hecha ? 'on' : ''}" aria-label="${x.hecha ? 'Marcar como pendiente' : 'Marcar como hecho'}" aria-pressed="${x.hecha}">${PALOMITA}</button>
    <div><p style="margin:0">${esc(x.texto)}</p>${x.fecha ? `<span class="materia ${!x.hecha && x.fecha < hoyIso() ? 'rojo' : ''}">${x.fecha < hoyIso() && !x.hecha ? `Se pasó: ${cuando(x.fecha)}` : cuando(x.fecha)}</span>` : ''}</div><button class="mas-op" aria-label="Opciones">⋯</button></div>`;
  function hojaPend(x) {
    abrirHoja(`<h3>Pendiente</h3><span class="etq">Qué tienes que hacer</span><textarea class="campo" id="pe-e-texto" rows="2" maxlength="200">${esc(x.texto)}</textarea>
      <span class="etq">Para cuándo (opcional)</span><input class="campo" type="date" id="pe-e-fecha" value="${x.fecha || ''}">
      <div class="acciones"><button class="btn" id="pe-e-ok">Guardar cambios</button><button class="btn peligro" id="pe-e-borrar">Borrar</button></div>`, c => {
      $('#pe-e-ok', c).onclick = () => { const t = $('#pe-e-texto', c).value.trim(); if (!t) return error('Escribe qué tienes que hacer.'); x.texto = t; x.fecha = $('#pe-e-fecha', c).value || null; guardar(); vibra(10); cerrarHoja(); refrescar(); };
      $('#pe-e-borrar', c).onclick = () => { const i = D.pendientes.indexOf(x); if (i < 0) return; D.pendientes.splice(i, 1); guardar(); cerrarHoja(); refrescar();
        aviso('Pendiente borrado.', { texto: 'Deshacer', accion: () => { D.pendientes.splice(Math.min(i, D.pendientes.length), 0, x); guardar(); refrescar(); } }); };
    });
  }

  function abrirMoodle() { if (D.ajustes.moodle) window.open(D.ajustes.moodle, '_blank', 'noopener'); else hojaMoodle(false); }
  function hojaMoodle(desdeAjustes) {
    abrirHoja(`<h3>Link de Moodle</h3><p class="tenue">El botón Moodle de Tareas abre este link.</p>
      <input class="campo" id="m-url" type="url" inputmode="url" value="${esc(D.ajustes.moodle || '')}" placeholder="https://…" autocomplete="off" aria-label="Link de Moodle">
      <div class="acciones"><button class="btn" id="m-ok">${desdeAjustes ? 'Guardar' : 'Guardar y abrir'}</button></div>`, c => {
      $('#m-ok', c).onclick = () => {
        const u = $('#m-url', c).value.trim();
        if (!/^https?:\/\/[^\s/]+\.[^\s]+$/.test(u)) return error('Ese link no parece válido. Debe empezar con https://');
        D.ajustes.moodle = u; guardar(); cerrarHoja();
        if (desdeAjustes) { aviso('Link guardado.'); refrescar(); } else window.open(u, '_blank', 'noopener');
      };
    });
  }

  // ---------- DINERO ----------
  let mesVer = null;
  function graficaMeses(h) {
    const meses = Array.from({ length: 6 }, (_, i) => new Date(h.getFullYear(), h.getMonth() - 5 + i, 1)), N = 8;
    const tot = meses.map(m => { const a = iso(m), b = iso(new Date(m.getFullYear(), m.getMonth() + 1, 0)); return D.movs.reduce((s, x) => s + (x.tipo === 'salida' && x.fecha >= a && x.fecha <= b ? x.monto : 0), 0); });
    const max = Math.max(...tot);
    return `<div class="grafica" role="group" aria-label="Lo que gastaste en los últimos 6 meses">${meses.map((m, c) => {
      const lleno = tot[c] > 0 ? Math.max(1, Math.round(N * tot[c] / max)) : 0, sel = m.getFullYear() === mesVer.getFullYear() && m.getMonth() === mesVer.getMonth();
      let pts = ''; for (let r = 0; r < N; r++) for (let q = 0; q < 2; q++) pts += N - r <= lleno ? `<i class="on" style="--k:${N - 1 - r};--c:${c}"></i>` : '<i></i>';
      return `<button class="col ${c === 5 ? 'actual' : ''} ${sel ? 'sel' : ''}" data-mes="${iso(m)}" aria-label="${MESES[m.getMonth()]}: gastaste ${pesos(tot[c])}" aria-pressed="${sel}"><span class="pts" aria-hidden="true">${pts}</span><span>${MESES[m.getMonth()].slice(0, 3)}</span></button>`;
    }).join('')}</div>`;
  }
  function vDinero() {
    const h = hoyD(); if (!mesVer) mesVer = new Date(h.getFullYear(), h.getMonth(), 1);
    const ini = iso(mesVer), fin = iso(new Date(mesVer.getFullYear(), mesVer.getMonth() + 1, 0));
    const delMes = D.movs.filter(m => m.fecha >= ini && m.fecha <= fin).sort((a, b) => cmp(b.fecha, a.fecha) || b.creado - a.creado);
    const ent = delMes.filter(m => m.tipo === 'entrada').reduce((s, m) => s + m.monto, 0), sal = delMes.filter(m => m.tipo === 'salida').reduce((s, m) => s + m.monto, 0);
    const porCat = {}; delMes.filter(m => m.tipo === 'salida').forEach(m => { porCat[m.categoria] = (porCat[m.categoria] || 0) + m.monto; });
    const cats = Object.entries(porCat).sort((a, b) => b[1] - a[1]), maxCat = cats.length ? cats[0][1] : 1;
    const esteMes = mesVer.getFullYear() === h.getFullYear() && mesVer.getMonth() === h.getMonth(), total = totalCuentas(), apartado = totalMetas();
    vista.innerHTML = `
      <div class="cab"><div><h1>Tu dinero</h1><p>Lo que tienes entre todas tus cuentas</p></div><div class="cab-btns"><button class="icono-btn" id="buscar" aria-label="Buscar movimientos">${ICO.lupa}</button>${botonOjo()}</div></div>
      <section class="tarjeta"><div class="dot saldo-total" data-cuenta="${total}" data-fmt="pesos" data-clave="total">${pesos(total)}</div>
        ${apartado ? `<p class="tenue" style="margin:4px 0 0">Además, ${pesos(apartado)} apartados en tus metas</p>` : ''}
        <div class="cuentas" style="margin-top:16px">${D.cuentas.map(c => `<div class="cuenta"><span>${esc(c.nombre)}</span><b>${pesos(saldo(c.id))}</b></div>`).join('')}</div>
        <div class="tres" style="margin-top:14px"><button class="btn-chico" data-mov="salida"><span class="rojo">−</span> Gasto</button><button class="btn-chico" data-mov="entrada">+ Entrada</button><button class="btn-chico" data-mov="traspaso">⇄ Pasar</button></div>
      </section>
      ${tarjetaDeudas()}
      <section class="tarjeta"><div class="mes-nav"><button class="icono-btn" id="mes-ant" aria-label="Mes anterior">${ICO.izq}</button><b>${MESES[mesVer.getMonth()]} ${mesVer.getFullYear()}</b><button class="icono-btn" id="mes-sig" aria-label="Mes siguiente" ${esteMes ? 'disabled style="opacity:.3"' : ''}>${ICO.der}</button></div>
        ${graficaMeses(h)}
        <div class="resumen"><div><span>Entró</span><b>${pesos(ent)}</b></div><div><span>Salió</span><b class="rojo">${pesos(sal)}</b></div></div>
        ${cats.length ? `<h2>En qué se fue</h2>${cats.map(([c, v], i) => `<div class="cat"><div class="fila"><span>${esc(c)}</span><b>${pesos(v)}</b></div><div class="barrita ${i === 0 ? 'r' : ''}"><i data-ancho="${(100 * v / maxCat).toFixed(1)}%"${animar ? '' : ` style="width:${(100 * v / maxCat).toFixed(1)}%"`}></i></div></div>`).join('')}` : ''}
        <h2 style="margin-top:18px">Movimientos</h2>
        ${delMes.length ? delMes.map(filaMov).join('') : D.movs.length ? `<p class="vacio">Sin movimientos en ${MESES[mesVer.getMonth()]}.</p>` : vacioGlifo('dinero', 'Anota tu primer gasto o entrada con el botón + de abajo.')}
      </section>
      <section class="tarjeta"><h2>Metas de ahorro <button id="nueva-meta">Nueva meta</button></h2>
        ${D.metas.length ? D.metas.map(m => { const a = ahorrado(m.id); return `<div class="meta" data-meta="${m.id}">${anillo(a / m.objetivo, pct(a, m.objetivo))}
          <div><b>${esc(m.nombre)}</b><br><span class="tenue">${pesos(a)} de ${pesos(m.objetivo)}</span><br><span class="tenue" style="font-size:14px">${ritmo(m)}</span>
          <div class="botones"><button class="btn-chico" data-abona="${m.id}">Apartar</button><button class="btn-chico" data-retira="${m.id}">Sacar</button><button class="btn-chico" data-edmeta="${m.id}">Editar</button></div></div></div>`; }).join('')
          : '<p class="vacio">Pon una meta (por ejemplo tu camioneta) y ve apartando dinero hacia ella.</p>'}
      </section>`;
    const verMes = d => { mesVer = d; vibra(5); refrescar(); };
    $$('[data-mov]').forEach(b => b.onclick = () => hojaMov({ tipo: b.dataset.mov }));
    $('#mes-ant').onclick = () => verMes(new Date(mesVer.getFullYear(), mesVer.getMonth() - 1, 1));
    $('#mes-sig').onclick = () => { if (!esteMes) verMes(new Date(mesVer.getFullYear(), mesVer.getMonth() + 1, 1)); };
    $$('.col').forEach(b => b.onclick = () => verMes(deIso(b.dataset.mes)));
    $('#nueva-meta').onclick = () => hojaMeta();
    $$('[data-abona]').forEach(b => b.onclick = () => hojaMov({ tipo: 'ahorro', meta: b.dataset.abona }));
    $$('[data-retira]').forEach(b => b.onclick = () => hojaMov({ tipo: 'retiro', meta: b.dataset.retira }));
    $$('[data-edmeta]').forEach(b => b.onclick = () => hojaMeta(D.metas.find(m => m.id === b.dataset.edmeta)));
    $$('.mov').forEach(b => b.onclick = () => abrirMovimiento(b.dataset.id));
    $$('[data-deuda]').forEach(b => b.onclick = () => { const x = D.deudas.find(y => y.id === b.dataset.deuda); if (x) hojaVerDeuda(x); });
    $$('[data-nueva-deuda]').forEach(b => b.onclick = () => hojaDeuda(null, b.dataset.nuevaDeuda));
    $('#buscar').onclick = hojaBuscar; conectarOjo();
  }
  const abrirMovimiento = id => { const m = D.movs.find(x => x.id === id); if (!m) return; const x = m.deuda && D.deudas.find(y => y.id === m.deuda); if (x) hojaVerDeuda(x); else hojaMov(m); };

  // ---------- DEUDAS ----------
  const filaDeuda = x => { const f = falta(x), pagado = x.monto - f, n = x.limite ? difDias(hoyIso(), x.limite) : null;
    return `<button class="deuda" data-deuda="${x.id}"><span><b>${esc(x.quien)}</b> <span class="tenue">${x.tipo === 'meDeben' ? 'te debe' : 'le debes'}</span>
      <small>${f <= 0 ? 'Saldada' : x.limite ? `<span class="${n < 0 ? 'rojo' : ''}">${n < 0 ? `Venció ${cuando(x.limite)}` : `Para ${cuando(x.limite)}`}</span>` : 'Sin fecha'}${x.nota ? ` · ${esc(x.nota)}` : ''}</small></span>
      <span class="m ${x.tipo === 'debo' && f > 0 ? 'sal' : ''}">${pesos(Math.max(0, f))}${pagado > 0 && f > 0 ? `<small>de ${pesos(x.monto)}</small>` : ''}</span>
      ${pagado > 0 && f > 0 ? `<span class="barrita"><i style="width:${(100 * pagado / x.monto).toFixed(1)}%"></i></span>` : ''}</button>`; };
  function tarjetaDeudas() {
    const act = deudasActivas().sort((a, b) => (a.limite && b.limite ? cmp(a.limite, b.limite) : a.limite ? -1 : b.limite ? 1 : 0) || b.creada - a.creada);
    const saldadas = D.deudas.filter(x => falta(x) <= 0), teDeben = totalDeudas('meDeben'), debes = totalDeudas('debo');
    return `<section class="tarjeta" id="deudas"><h2>Deudas <span>${act.length ? `${act.length} ${act.length === 1 ? 'abierta' : 'abiertas'}` : ''}</span></h2>
      ${D.deudas.length ? `<div class="resumen"><div><span>Te deben</span><b>${pesos(teDeben)}</b></div><div><span>Debes</span><b class="${debes ? 'rojo' : ''}">${pesos(debes)}</b></div></div>` : ''}
      ${act.length ? act.map(filaDeuda).join('') : `<p class="vacio">${D.deudas.length ? 'Nadie te debe y no le debes a nadie.' : 'Anota cuando le prestes dinero a alguien o alguien te preste. Puedes registrar pagos en partes.'}</p>`}
      <div class="dos-btn"><button class="btn-chico" data-nueva-deuda="meDeben">+ Me deben</button><button class="btn-chico" data-nueva-deuda="debo">+ Debo</button></div>
      ${saldadas.length ? `<details style="margin-top:12px"><summary class="tenue" style="cursor:pointer">Saldadas (${saldadas.length})</summary>${saldadas.slice(-20).reverse().map(filaDeuda).join('')}</details>` : ''}
    </section>`;
  }
  const nombresConocidos = () => [...new Set([...D.personas.map(p => p.nombre), ...D.deudas.map(x => x.quien)])].slice(0, 60);
  const cuentasOpcion = (id, sel) => `<div class="pastillas" id="${id}">${D.cuentas.map(c => `<button class="pastilla ${c.id === sel ? 'sel' : ''}" data-v="${c.id}">${esc(c.nombre)}</button>`).join('')}<button class="pastilla ${!sel ? 'sel' : ''}" data-v="">No movió dinero</button></div>`;
  const movInicial = x => D.movs.find(m => m.deuda === x.id && (m.tipo === 'prestar' || m.tipo === 'prestamo'));
  function hojaDeuda(x, tipo0) {
    const editando = !!x, tipo = x ? x.tipo : tipo0 || 'meDeben', ini = x ? movInicial(x) : null, abonado = x ? x.monto - falta(x) : 0;
    let tp = tipo, cta = x ? (ini ? ini.cuenta : null) : D.cuentas[0] && D.cuentas[0].id;
    const etqCuenta = () => (tp === 'meDeben' ? '¿De qué cuenta salió el dinero?' : '¿A qué cuenta entró el dinero?');
    abrirHoja(`<h3>${editando ? 'Editar deuda' : 'Préstamo o deuda'}</h3>
      ${editando ? '' : `<div class="alterna segmento" id="d-tipo"><button data-v="meDeben" class="${tp === 'meDeben' ? 'sel' : ''}">Me deben</button><button data-v="debo" class="${tp === 'debo' ? 'sel' : ''}">Debo</button></div>`}
      <span class="etq" id="d-quien-etq">${tp === 'meDeben' ? '¿Quién te debe?' : '¿A quién le debes?'}</span>
      <input class="campo" id="d-quien" list="d-nombres" maxlength="50" value="${esc(x ? x.quien : '')}" placeholder="Ej. Toño" autocomplete="off">
      <datalist id="d-nombres">${nombresConocidos().map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      <span class="etq">Cuánto</span><input class="campo monto" id="d-monto" inputmode="decimal" placeholder="$0" value="${x ? x.monto : ''}" aria-label="Cuánto" autocomplete="off">
      <span class="etq" id="d-cuenta-etq">${etqCuenta()}</span>${cuentasOpcion('d-cuenta', cta)}
      <span class="etq">Para qué (opcional)</span><input class="campo" id="d-nota" maxlength="120" value="${esc(x ? x.nota : '')}" placeholder="Ej. para el camión">
      <span class="etq">Cuándo fue</span><input class="campo" type="date" id="d-fecha" value="${x ? x.fecha : hoyIso()}" max="${hoyIso()}">
      <span class="etq">Pagar antes de (opcional)</span><input class="campo" type="date" id="d-limite" value="${x && x.limite ? x.limite : ''}">
      <div class="acciones"><button class="btn" id="d-ok">${editando ? 'Guardar cambios' : 'Anotar'}</button></div>`, c => {
      if ($('#d-tipo', c)) $('#d-tipo', c).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; vibra(5); tp = b.dataset.v; $$('#d-tipo button', c).forEach(y => y.classList.toggle('sel', y === b));
        $('#d-quien-etq', c).textContent = tp === 'meDeben' ? '¿Quién te debe?' : '¿A quién le debes?'; $('#d-cuenta-etq', c).textContent = etqCuenta(); };
      pastillas($('#d-cuenta', c), v => { cta = v || null; });
      if (!editando) setTimeout(() => { const i = $('#d-quien', c); if (i && hojaAbierta) i.focus(); }, 420);
      $('#d-ok', c).onclick = e => {
        const quien = $('#d-quien', c).value.trim(), monto = leerMonto($('#d-monto', c).value), fecha = $('#d-fecha', c).value || hoyIso(), limite = $('#d-limite', c).value || null;
        if (!quien) return error(tp === 'meDeben' ? 'Escribe quién te debe.' : 'Escribe a quién le debes.');
        if (!(monto > 0)) return error('Escribe la cantidad, por ejemplo 200');
        if (fecha > hoyIso()) return error('La fecha no puede ser después de hoy.');
        if (limite && limite < fecha) return error('La fecha para pagar no puede ser antes del préstamo.');
        if (editando && monto < abonado) return error(`Ya te ${tp === 'meDeben' ? 'pagaron' : 'cobraron'} ${pesos(abonado)}; la cantidad no puede ser menor.`);
        const d = x || { id: uid(), tipo: tp, creada: Date.now() };
        Object.assign(d, { quien, monto, nota: $('#d-nota', c).value.trim(), fecha, limite });
        if (!editando) D.deudas.push(d);
        // el movimiento del préstamo: sale o entra de la cuenta elegida
        const m = movInicial(d);
        if (cta) { if (m) Object.assign(m, { monto, cuenta: cta, fecha }); else D.movs.push({ id: uid(), tipo: d.tipo === 'meDeben' ? 'prestar' : 'prestamo', monto, cuenta: cta, deuda: d.id, nota: '', fecha, creado: Date.now() }); }
        else if (m) D.movs.splice(D.movs.indexOf(m), 1);
        guardar(); vibra(12); chispas(e.target); cerrarHoja();
        aviso(editando ? 'Cambios guardados.' : d.tipo === 'meDeben' ? `Anotado: ${quien} te debe ${pesos(monto)}.` : `Anotado: le debes ${pesos(monto)} a ${quien}.`);
        setTimeout(() => (seccion === 'dinero' ? refrescar() : ir('dinero')), 340);
      };
    });
  }
  function hojaVerDeuda(x) {
    const f = falta(x), pagos = abonos(x.id).sort((a, b) => cmp(b.fecha, a.fecha) || b.creado - a.creado), ini = movInicial(x), pagado = x.monto - f;
    abrirHoja(`<h3>${x.tipo === 'meDeben' ? `${esc(x.quien)} te debe` : `Le debes a ${esc(x.quien)}`}</h3>
      <p class="tenue" style="margin:0 0 10px">${cuando(x.fecha)}${ini ? ` · ${x.tipo === 'meDeben' ? 'salió de' : 'entró a'} ${esc(nombreCuenta(ini.cuenta))}` : ''}${x.nota ? ` · ${esc(x.nota)}` : ''}</p>
      <div class="dot deuda-falta ${f <= 0 ? '' : x.tipo === 'debo' ? 'rojo' : ''}">${f <= 0 ? 'Saldada' : pesos(f)}</div>
      <p class="tenue" style="margin:4px 0 0">${f <= 0 ? `Se pagaron los ${pesos(x.monto)}` : `Falta de ${pesos(x.monto)}${x.limite ? ` · para ${cuando(x.limite)}` : ''}`}</p>
      <div class="barrita" style="margin:14px 0 6px"><i style="width:${(100 * Math.min(1, pagado / x.monto)).toFixed(1)}%"></i></div>
      ${pagos.length ? `<span class="etq">Pagos</span><ul class="lista-edita">${pagos.map(m => `<li><span>${pesos(m.monto)} <span class="tenue">· ${cuando(m.fecha)}${m.cuenta ? ` · ${esc(nombreCuenta(m.cuenta))}` : ''}</span></span><button data-quita="${m.id}" aria-label="Quitar pago de ${pesos(m.monto)}">Quitar</button></li>`).join('')}</ul>` : ''}
      <div class="acciones">${f > 0 ? `<button class="btn" id="v-pago">${x.tipo === 'meDeben' ? 'Me pagó' : 'Le pagué'}</button>` : ''}<button class="btn sec" id="v-editar">Editar</button><button class="btn peligro" id="v-borrar">Borrar</button></div>`, c => {
      if ($('#v-pago', c)) $('#v-pago', c).onclick = () => { cerrarHoja(); setTimeout(() => hojaAbono(x), 340); };
      $('#v-editar', c).onclick = () => { cerrarHoja(); setTimeout(() => hojaDeuda(x), 340); };
      $('#v-borrar', c).onclick = () => {
        const i = D.deudas.indexOf(x), suyos = D.movs.filter(m => m.deuda === x.id); if (i < 0) return;
        D.deudas.splice(i, 1); D.movs = D.movs.filter(m => m.deuda !== x.id); guardar(); cerrarHoja(); refrescar();
        aviso('Deuda borrada.', { texto: 'Deshacer', accion: () => { D.deudas.splice(Math.min(i, D.deudas.length), 0, x); D.movs.push(...suyos); guardar(); refrescar(); } });
      };
      $$('[data-quita]', c).forEach(b => b.onclick = () => { const k = D.movs.findIndex(m => m.id === b.dataset.quita); if (k < 0) return; const [m] = D.movs.splice(k, 1); guardar(); vibra(6); refrescar(); hojaVerDeuda(x);
        aviso('Pago quitado.', { texto: 'Deshacer', accion: () => { D.movs.push(m); guardar(); refrescar(); } }); });
    });
  }
  function hojaAbono(x) {
    const f = falta(x); let cta = (movInicial(x) || {}).cuenta || (D.cuentas[0] && D.cuentas[0].id);
    abrirHoja(`<h3>${x.tipo === 'meDeben' ? `${esc(x.quien)} te pagó` : `Le pagaste a ${esc(x.quien)}`}</h3><p class="tenue" style="margin:0">Falta ${pesos(f)}</p>
      <input class="campo monto" id="a-monto" inputmode="decimal" placeholder="$0" aria-label="Cuánto" autocomplete="off">
      <div class="pastillas" style="margin-top:12px"><button class="pastilla" id="a-todo">Todo: ${pesos(f)}</button></div>
      <span class="etq">${x.tipo === 'meDeben' ? '¿A qué cuenta entró?' : '¿De qué cuenta salió?'}</span>${cuentasOpcion('a-cuenta', cta)}
      <span class="etq">Fecha</span><input class="campo" type="date" id="a-fecha" value="${hoyIso()}" min="${x.fecha}" max="${hoyIso()}">
      <div class="acciones"><button class="btn" id="a-ok">Registrar pago</button></div>`, c => {
      pastillas($('#a-cuenta', c), v => { cta = v || null; });
      $('#a-todo', c).onclick = () => { $('#a-monto', c).value = String(f); vibra(5); };
      setTimeout(() => { const i = $('#a-monto', c); if (i && hojaAbierta) i.focus(); }, 420);
      $('#a-ok', c).onclick = e => {
        const monto = leerMonto($('#a-monto', c).value), fecha = $('#a-fecha', c).value || hoyIso();
        if (!(monto > 0)) return error('Escribe cuánto fue.');
        if (monto > f + 0.001) return error(`Solo falta ${pesos(f)}.`);
        if (fecha > hoyIso()) return error('La fecha no puede ser después de hoy.');
        D.movs.push({ id: uid(), tipo: x.tipo === 'meDeben' ? 'cobro' : 'pago', monto, cuenta: cta, deuda: x.id, nota: '', fecha, creado: Date.now() });
        guardar(); cerrarHoja();
        if (falta(x) <= 0) { vibra([10, 30, 16]); chispas(e.target, 20); aviso(x.tipo === 'meDeben' ? `¡${x.quien} ya te pagó todo!` : `¡Ya no le debes nada a ${x.quien}!`); }
        else { vibra(12); aviso(`Pago anotado. Falta ${pesos(falta(x))}.`); }
        setTimeout(() => (seccion === 'dinero' ? refrescar() : ir('dinero')), 340);
      };
    });
  }

  // ---------- BUSCAR MOVIMIENTOS ----------
  const sinAcentos = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function hojaBuscar() {
    abrirHoja(`<h3>Buscar movimientos</h3><input class="campo" id="b-texto" type="search" placeholder="Ej. tacos, beca, Toño, 150" autocomplete="off" aria-label="Buscar">
      <p class="tenue" id="b-resumen" style="margin:12px 0 4px">Busca por categoría, nota, cuenta, persona o cantidad.</p><div id="b-lista"></div>`, c => {
      const idx = D.movs.map(m => ({ m, t: sinAcentos([tituloMov(m), m.nota, m.categoria, m.cuenta && nombreCuenta(m.cuenta), m.destino && nombreCuenta(m.destino), String(m.monto), pesosReal(m.monto), larga(deIso(m.fecha)), MESES[deIso(m.fecha).getMonth()]].filter(Boolean).join(' ')) }));
      let tb = 0;
      const buscar = () => {
        const q = sinAcentos($('#b-texto', c).value.trim()); if (!q) { $('#b-lista', c).innerHTML = ''; $('#b-resumen', c).textContent = 'Busca por categoría, nota, cuenta, persona o cantidad.'; return; }
        const palabras = q.split(/\s+/), res = idx.filter(r => palabras.every(w => r.t.includes(w))).map(r => r.m).sort((a, b) => cmp(b.fecha, a.fecha) || b.creado - a.creado);
        const gastado = res.filter(m => m.tipo === 'salida').reduce((s, m) => s + m.monto, 0);
        $('#b-resumen', c).textContent = res.length ? `${res.length} ${res.length === 1 ? 'movimiento' : 'movimientos'}${gastado ? ` · gastaste ${pesos(gastado)} en total` : ''}` : 'No encontré nada con eso.';
        $('#b-lista', c).innerHTML = res.slice(0, 80).map(filaMov).join('') + (res.length > 80 ? '<p class="tenue">Se muestran los 80 más recientes.</p>' : '');
      };
      $('#b-texto', c).oninput = () => { clearTimeout(tb); tb = setTimeout(buscar, 120); };
      $('#b-lista', c).onclick = e => { const b = e.target.closest('.mov'); if (!b) return; cerrarHoja(); setTimeout(() => abrirMovimiento(b.dataset.id), 340); };
      setTimeout(() => { const i = $('#b-texto', c); if (i && hojaAbierta) i.focus(); }, 420);
    });
  }
  function tituloMov(m) {
    const metaN = m.meta ? nombreMeta(m.meta) || 'una meta borrada' : '', quien = m.deuda ? (D.deudas.find(x => x.id === m.deuda) || {}).quien || 'alguien' : '';
    return m.tipo === 'traspaso' ? `${nombreCuenta(m.cuenta)} → ${nombreCuenta(m.destino)}` : m.tipo === 'ahorro' ? `Apartado para ${metaN}` : m.tipo === 'retiro' ? `Sacado de ${metaN}`
      : m.tipo === 'prestar' ? `Le prestaste a ${quien}` : m.tipo === 'prestamo' ? `${quien} te prestó` : m.tipo === 'cobro' ? `${quien} te pagó` : m.tipo === 'pago' ? `Le pagaste a ${quien}` : m.categoria || 'Sin categoría';
  }
  function filaMov(m) {
    const signo = ['entrada', 'retiro', 'prestamo', 'cobro'].includes(m.tipo) ? '+' : m.tipo === 'traspaso' ? '' : '−';
    return `<button class="mov" data-id="${m.id}"><span>${esc(tituloMov(m))}${m.nota ? `<br><small>${esc(m.nota)}</small>` : ''}</span><span class="m ${m.tipo === 'salida' ? 'sal' : ''}">${signo}${pesos(m.monto)}</span>
      <small>${cuando(m.fecha)}${m.tipo === 'traspaso' ? '' : m.cuenta ? ` · ${esc(nombreCuenta(m.cuenta))}` : ' · no movió dinero'}</small></button>`;
  }
  function hojaMov(m0) {
    const editando = !!m0.id, m = Object.assign({ tipo: 'salida', monto: '', cuenta: D.cuentas[0] && D.cuentas[0].id, destino: D.cuentas[1] && D.cuentas[1].id, categoria: null, nota: '', fecha: hoyIso() }, m0);
    const T = { salida: 'Gasto', entrada: 'Entrada de dinero', traspaso: 'Pasar entre cuentas', ahorro: 'Apartar para tu meta', retiro: 'Sacar de tu meta' }[m.tipo];
    const cats = D.categorias[m.tipo] || [];
    const cuentasHtml = (id, sel) => `<div class="pastillas" id="${id}">${D.cuentas.map(c => `<button class="pastilla ${c.id === sel ? 'sel' : ''}" data-v="${c.id}">${esc(c.nombre)}</button>`).join('')}</div>`;
    const metaN = m.meta ? nombreMeta(m.meta) : '';
    abrirHoja(`<h3>${T}${metaN ? `: ${esc(metaN)}` : ''}</h3>
      <input class="campo monto ${m.tipo === 'salida' ? 'rojo' : ''}" id="v-monto" inputmode="decimal" placeholder="$0" value="${m.monto !== '' ? m.monto : ''}" aria-label="Cantidad" autocomplete="off">
      ${cats.length ? `<span class="etq">${m.tipo === 'salida' ? 'En qué' : 'De dónde'} <button class="btn-chico" id="ed-cats" style="float:right;padding:2px 12px;font-size:14px">Editar</button></span>
        <div class="pastillas" id="v-cat">${cats.map(c => `<button class="pastilla ${c === m.categoria ? 'sel' : ''}" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
      <span class="etq">${m.tipo === 'entrada' || m.tipo === 'retiro' ? 'A qué cuenta' : m.tipo === 'traspaso' ? 'Sale de' : 'De qué cuenta'}</span>${cuentasHtml('v-cuenta', m.cuenta)}
      ${m.tipo === 'traspaso' ? `<span class="etq">Entra a</span>${cuentasHtml('v-destino', m.destino)}` : ''}
      <span class="etq">Nota (opcional)</span><input class="campo" id="v-nota" maxlength="120" value="${esc(m.nota)}" placeholder="${m.tipo === 'salida' ? 'Ej. tacos con los del salón' : 'Ej. beca de diciembre'}">
      <span class="etq">Fecha</span><input class="campo" type="date" id="v-fecha" value="${m.fecha}" max="${hoyIso()}">
      <div class="acciones"><button class="btn" id="v-ok">${editando ? 'Guardar cambios' : 'Anotar'}</button>${editando ? '<button class="btn peligro" id="v-borrar">Borrar</button>' : ''}</div>`, c => {
      let cat = m.categoria, cta = m.cuenta, dst = m.destino;
      if ($('#v-cat', c)) pastillas($('#v-cat', c), v => { cat = v; });
      pastillas($('#v-cuenta', c), v => { cta = v; });
      if ($('#v-destino', c)) pastillas($('#v-destino', c), v => { dst = v; });
      if ($('#ed-cats', c)) $('#ed-cats', c).onclick = () => { cerrarHoja(); setTimeout(() => hojaLista(m.tipo === 'salida' ? 'Categorías de gastos' : 'De dónde te llega dinero', D.categorias[m.tipo], l => { D.categorias[m.tipo] = l; }, () => hojaMov(m0)), 340); };
      if (!editando) setTimeout(() => { const i = $('#v-monto', c); if (i && hojaAbierta) i.focus(); }, 420);
      $('#v-ok', c).onclick = e => {
        const monto = leerMonto($('#v-monto', c).value), fecha = $('#v-fecha', c).value || hoyIso();
        if (!(monto > 0)) return error('Escribe una cantidad, por ejemplo 150 o 85.50');
        if (cats.length && !cat) return error(m.tipo === 'salida' ? 'Elige en qué lo gastaste.' : 'Elige de dónde viene.');
        if (m.tipo === 'traspaso' && cta === dst) return error('Elige dos cuentas distintas.');
        if (fecha > hoyIso()) return error('La fecha no puede ser después de hoy.');
        const yaEn = editando ? m0.monto : 0;
        if (m.tipo === 'retiro' && monto > ahorrado(m.meta) + yaEn) return error(`En esa meta solo tienes ${pesos(ahorrado(m.meta) + yaEn)}.`);
        if (m.tipo === 'ahorro' && editando && ahorrado(m.meta) - yaEn + monto < 0) return error('No alcanza: ya sacaste parte de ese dinero de la meta.');
        const nuevo = { id: m.id || uid(), tipo: m.tipo, monto, cuenta: cta, nota: $('#v-nota', c).value.trim(), fecha, creado: m.creado || Date.now() };
        if (cats.length) nuevo.categoria = cat; if (m.tipo === 'traspaso') nuevo.destino = dst; if (m.meta) nuevo.meta = m.meta;
        const i = D.movs.findIndex(x => x.id === m.id);
        if (editando && i >= 0) D.movs[i] = nuevo; else D.movs.push(nuevo);
        guardar(); vibra(12); chispas(e.target); cerrarHoja();
        const s = saldo(cta); aviso(editando ? 'Cambios guardados.' : `Anotado. En ${nombreCuenta(cta)} quedan ${pesos(s)}.`);
        if (s < 0) setTimeout(() => aviso(`Ojo: ${nombreCuenta(cta)} quedó en negativo. Revisa el saldo inicial en Ajustes.`), 2800);
        setTimeout(refrescar, 340);
      };
      if (editando) $('#v-borrar', c).onclick = () => {
        const i = D.movs.findIndex(x => x.id === m.id); if (i < 0) return cerrarHoja();
        const viejo = D.movs[i];
        if (viejo.tipo === 'ahorro' && nombreMeta(viejo.meta) && ahorrado(viejo.meta) - viejo.monto < 0) return error('Primero borra lo que sacaste de esa meta.');
        D.movs.splice(i, 1); guardar(); cerrarHoja(); refrescar();
        aviso('Movimiento borrado.', { texto: 'Deshacer', accion: () => { D.movs.splice(Math.min(i, D.movs.length), 0, viejo); guardar(); refrescar(); } });
      };
    });
  }
  function hojaMeta(m) {
    abrirHoja(`<h3>${m ? 'Editar meta' : 'Nueva meta'}</h3>
      <span class="etq">Para qué ahorras</span><input class="campo" id="g-nombre" maxlength="40" value="${esc(m ? m.nombre : '')}" placeholder="Ej. Camioneta">
      <span class="etq">Cuánto necesitas</span><input class="campo" id="g-obj" inputmode="decimal" value="${m ? m.objetivo : ''}" placeholder="$">
      <span class="etq">Para cuándo (opcional)</span><input class="campo" type="date" id="g-fecha" value="${m && m.fecha ? m.fecha : ''}" min="${hoyIso()}">
      <div class="acciones"><button class="btn" id="g-ok">${m ? 'Guardar' : 'Crear meta'}</button>${m ? '<button class="btn peligro" id="g-borrar">Borrar meta</button>' : ''}</div>`, c => {
      $('#g-ok', c).onclick = e => {
        const nombre = $('#g-nombre', c).value.trim(), obj = leerMonto($('#g-obj', c).value);
        if (!nombre) return error('Ponle nombre a la meta.'); if (!(obj > 0)) return error('Escribe cuánto necesitas.');
        if (m) Object.assign(m, { nombre, objetivo: obj, fecha: $('#g-fecha', c).value || null });
        else D.metas.push({ id: uid(), nombre, objetivo: obj, fecha: $('#g-fecha', c).value || null });
        guardar(); vibra(12); chispas(e.target); cerrarHoja(); setTimeout(refrescar, 320);
      };
      // los movimientos de la meta se quedan: así los saldos de las cuentas no cambian
      if (m) $('#g-borrar', c).onclick = () => {
        const a = ahorrado(m.id);
        if (a > 0) return error(`Primero saca los ${pesos(a)} que tiene apartados.`);
        D.metas = D.metas.filter(x => x !== m); guardar(); cerrarHoja(); aviso('Meta borrada.'); setTimeout(refrescar, 320);
      };
    });
  }

  // ---------- CUMPLEAÑOS ----------
  function vGente() {
    const prox = proximos(), sig = prox[0];
    const enMes = prox.filter(x => x.dias <= 30), cerca = new Set(enMes.map(x => x.dias));
    vista.innerHTML = `
      <div class="cab"><div><h1>Cumpleaños</h1><p>${D.personas.length ? `${D.personas.length} ${D.personas.length === 1 ? 'persona' : 'personas'}` : 'Ordenados por el que sigue'}</p></div><button class="btn-chico" id="nueva-p">Agregar</button></div>
      ${sig ? `<section class="tarjeta sigue">
        <div class="sigue-fila">${sig.dias === 0 ? '<b class="dot sigue-num rojo">HOY</b>' : `<b class="dot sigue-num" data-cuenta="${sig.dias}" data-clave="g-dias">${sig.dias}</b>`}
          <span><b>${esc(sig.p.nombre)}</b><span>${sig.dias === 0 ? 'cumple hoy' : sig.dias === 1 ? 'cumple mañana' : `${sig.dias} días · ${sig.fecha.getDate()} de ${MESES[sig.fecha.getMonth()]}`}${sig.cumple ? ` · ${sig.cumple} años` : ''}</span></span></div>
        <div class="tira" aria-hidden="true">${Array.from({ length: 31 }, (_, i) => `<i class="${cerca.has(i) ? `on${i === sig.dias ? ' sig' : ''}` : ''}" style="--k:${i}"></i>`).join('')}</div>
        <div class="tira-et"><span>Hoy</span><span>${enMes.length ? `${enMes.length} en los próximos 30 días` : 'Nadie en los próximos 30 días'}</span><span>30 días</span></div>
      </section>` : ''}
      <section class="tarjeta">${prox.length ? prox.map(x => `<button class="persona ${x.dias === 0 ? 'hoy' : ''}" data-id="${x.p.id}">
          <span class="faltan"><b class="dot">${x.dias === 0 ? 'HOY' : x.dias}</b><small>${x.dias === 0 ? '' : x.dias === 1 ? 'día' : 'días'}</small></span>
          <span><span class="nombre">${esc(x.p.nombre)}</span><small>${x.fecha.getDate()} de ${MESES[x.fecha.getMonth()]}${x.cumple ? ` · cumple ${x.cumple}` : ''}${x.p.relacion ? ` · ${esc(x.p.relacion)}` : ''}</small>${x.p.ideas ? `<small>Regalo: ${esc(x.p.ideas)}</small>` : ''}</span><span class="tenue" aria-hidden="true">›</span></button>`).join('')
        : vacioGlifo('cumple', 'Agrega a tu familia y amigos. Aquí ves cuántos días faltan para cada cumpleaños, y en Hoy te aparece el que sigue.')}</section>`;
    $('#nueva-p').onclick = () => hojaPersona();
    $$('.persona').forEach(b => b.onclick = () => { const p = D.personas.find(x => x.id === b.dataset.id); if (p) hojaPersona(p); });
    if (prox.some(x => x.dias === 0) && animar) setTimeout(() => enSeccion('gente', () => chispas($('.persona.hoy .faltan'), 20)), 450);
  }
  function hojaPersona(p) {
    abrirHoja(`<h3>${p ? esc(p.nombre) : 'Nuevo cumpleaños'}</h3>
      <span class="etq">Nombre</span><input class="campo" id="p-nombre" maxlength="50" value="${esc(p ? p.nombre : '')}" placeholder="Ej. Mi abuela Catalina">
      <span class="etq">Día y mes</span><div class="dos" style="grid-template-columns:110px 1fr"><input class="campo" id="p-dia" inputmode="numeric" maxlength="2" value="${p ? p.dia : ''}" placeholder="Día" aria-label="Día">
        <select class="campo" id="p-mes" aria-label="Mes">${MESES.map((m, i) => `<option value="${i + 1}" ${p && p.mes === i + 1 ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
      <span class="etq">Año en que nació (opcional, para saber cuántos cumple)</span><input class="campo" id="p-anio" inputmode="numeric" maxlength="4" value="${p && p.anio ? p.anio : ''}" placeholder="Ej. 1975">
      <span class="etq">Quién es (opcional)</span><input class="campo" id="p-rel" maxlength="40" value="${esc(p ? p.relacion || '' : '')}" placeholder="Ej. tía, compañero del salón">
      <span class="etq">Ideas de regalo (opcional)</span><textarea class="campo" id="p-ideas" rows="2" maxlength="200" placeholder="Lo que le gusta, su talla…">${esc(p ? p.ideas || '' : '')}</textarea>
      <div class="acciones"><button class="btn" id="p-ok">${p ? 'Guardar' : 'Agregar'}</button>${p ? '<button class="btn peligro" id="p-borrar">Borrar</button>' : ''}</div>`, c => {
      $('#p-ok', c).onclick = e => {
        const nombre = $('#p-nombre', c).value.trim(), dia = Number($('#p-dia', c).value), mes = Number($('#p-mes', c).value), anioTxt = $('#p-anio', c).value.trim(), anio = anioTxt ? Number(anioTxt) : null;
        if (!nombre) return error('Escribe el nombre.');
        const maxDia = new Date(2024, mes, 0).getDate(); // 2024 es bisiesto: febrero acepta 29
        if (!(Number.isInteger(dia) && dia >= 1 && dia <= maxDia)) return error(`${mayus(MESES[mes - 1])} tiene días del 1 al ${maxDia}.`);
        if (anio !== null && !(Number.isInteger(anio) && anio >= 1900 && anio <= hoyD().getFullYear())) return error('Revisa el año (o déjalo vacío).');
        const datos = { nombre, dia, mes, anio, relacion: $('#p-rel', c).value.trim(), ideas: $('#p-ideas', c).value.trim() };
        if (p) Object.assign(p, datos); else D.personas.push({ id: uid(), ...datos });
        guardar(); vibra(12); chispas(e.target); cerrarHoja(); setTimeout(() => ir('gente', seccion !== 'gente'), 320);
      };
      if (p) $('#p-borrar', c).onclick = () => { const i = D.personas.indexOf(p); if (i < 0) return; D.personas.splice(i, 1); guardar(); cerrarHoja(); refrescar();
        aviso(`${p.nombre} borrado.`, { texto: 'Deshacer', accion: () => { D.personas.splice(Math.min(i, D.personas.length), 0, p); guardar(); refrescar(); } }); };
    });
  }

  // editar una lista simple (materias, categorías)
  function hojaLista(titulo, lista, alGuardar, despues) {
    const l = lista.slice();
    const pinta = (c, nuevoI = -1) => { $('#l-items', c).innerHTML = l.map((x, i) => `<li class="${i === nuevoI ? 'nuevo' : ''}"><span>${esc(x)}</span><button data-q="${i}" aria-label="Quitar ${esc(x)}">Quitar</button></li>`).join(''); };
    abrirHoja(`<h3>${esc(titulo)}</h3><ul class="lista-edita" id="l-items"></ul>
      <div class="dos"><input class="campo" id="l-nuevo" maxlength="30" placeholder="Agregar…" aria-label="Nuevo"><button class="btn-chico" id="l-mas">Agregar</button></div>
      <div class="acciones"><button class="btn" id="l-ok">Listo</button></div>`, c => {
      pinta(c);
      $('#l-items', c).onclick = e => { const b = e.target.closest('[data-q]'); if (!b) return; l.splice(Number(b.dataset.q), 1); vibra(6); pinta(c); };
      const agregar = () => { const v = $('#l-nuevo', c).value.trim(); if (!v) return; if (l.some(x => x.toLowerCase() === v.toLowerCase())) return error('Ya está en la lista.'); l.push(v); $('#l-nuevo', c).value = ''; vibra(6); pinta(c, l.length - 1); };
      $('#l-mas', c).onclick = agregar; $('#l-nuevo', c).onkeydown = e => { if (e.key === 'Enter') agregar(); };
      $('#l-ok', c).onclick = () => { if (!l.length) return error('Deja al menos una.'); alGuardar(l); guardar(); cerrarHoja(); setTimeout(() => despues ? despues() : refrescar(), 340); };
    });
  }

  // ---------- AJUSTES ----------
  function vAjustes() {
    const a = D.ajustes;
    vista.innerHTML = `
      <div class="cab"><div><h1>Ajustes</h1><p>Todo se guarda solo en este celular</p></div><button class="btn-chico" id="volver">Listo</button></div>
      <section class="tarjeta"><h2>Candado</h2>
        <div class="ajuste"><div>PIN de 4 dígitos<small>${a.pin ? 'Activado: se pide al abrir la app' : 'Sin PIN: cualquiera que tome tu celular puede verla'}</small></div><button class="btn-chico" id="pin">${a.pin ? 'Quitar' : 'Poner'}</button></div>
        ${a.pin ? `<div class="ajuste"><div>Desbloquear con tu huella<small>${a.huella ? 'Activado' : 'Además del PIN'}</small></div><button class="btn-chico" id="huella">${a.huella ? 'Quitar' : 'Activar'}</button></div>
        <div class="ajuste"><div>Bloquear al salir<small>${a.bloqueoMin ? `Si dejas la app más de ${a.bloqueoMin} min` : 'En cuanto sales de la app'}</small></div><button class="btn-chico" id="min">Cambiar</button></div>` : ''}
        <p class="tenue" style="font-size:14px;margin:10px 0 0">El candado evita que otra persona abra la app en tu celular. No cifra los datos.</p>
      </section>
      <section class="tarjeta"><h2>Prepa</h2>
        <div class="ajuste"><div>Link de Moodle<small>${a.moodle ? esc(a.moodle) : 'Sin poner'}</small></div><button class="btn-chico" id="moodle-ed">${a.moodle ? 'Cambiar' : 'Poner'}</button></div>
        <div class="ajuste"><div>Materias<small>${a.materias.length} materias</small></div><button class="btn-chico" id="mat-ed">Editar</button></div>
      </section>
      <section class="tarjeta"><h2>La app</h2>
        <div class="ajuste ajuste-col"><div>Tamaño del texto<small>Cambia el tamaño de toda la app</small></div>
          <div class="alterna segmento" id="letra">${[['chica', 'Chica'], ['normal', 'Normal'], ['grande', 'Grande']].map(([v, t]) => `<button data-v="${v}" class="${a.letra === v ? 'sel' : ''}" aria-pressed="${a.letra === v}">${t}</button>`).join('')}</div></div>
        <div class="ajuste"><div>Ocultar cantidades<small>Tus saldos salen como $••• (también con el ojo en Hoy y Dinero)</small></div><button class="interruptor" id="oculto" role="switch" aria-checked="${a.oculto}" aria-label="Ocultar cantidades"></button></div>
        <div class="ajuste"><div>Vibración<small>Un toque suave al anotar, entregar y cambiar de sección</small></div><button class="interruptor" id="vibrar" role="switch" aria-checked="${a.vibrar !== false}" aria-label="Vibración"></button></div>
      </section>
      <section class="tarjeta"><h2>Cuentas de dinero</h2>
        ${D.cuentas.map(c => `<div class="ajuste"><div>${esc(c.nombre)}<small>Saldo con el que empezaste: ${pesos(c.inicial || 0)}</small></div><button class="btn-chico" data-cta="${c.id}">Editar</button></div>`).join('')}
        <p class="tenue" style="font-size:14px;margin:10px 0 0">Pon en cada cuenta lo que tienes hoy y desde ahí la app suma y resta.</p>
      </section>
      <section class="tarjeta"><h2>Respaldo</h2>
        <div class="ajuste"><div>Guardar respaldo<small>${a.ultimoRespaldo ? `Último: ${cuando(a.ultimoRespaldo)}` : 'Nunca'} · un archivo con todos tus datos</small></div><button class="btn-chico" id="resp">Guardar</button></div>
        <div class="ajuste"><div>Cargar un respaldo<small>Reemplaza lo que hay en la app</small></div><label class="btn-chico" style="cursor:pointer">Elegir archivo<input type="file" id="cargar" accept="application/json,.json" hidden></label></div>
      </section>
      <section class="tarjeta"><h2>Borrar</h2><button class="btn peligro" id="borrar-todo">Borrar todos los datos</button></section>
      <p class="tenue" style="text-align:center;font-size:13px">Punto · versión 3</p>`;
    $('#volver').onclick = () => ir('hoy');
    $('#pin').onclick = () => { if (a.pin) { a.pin = null; a.huella = null; guardar(); aviso('PIN quitado.'); refrescar(); } else ponerPin(); };
    if ($('#huella')) $('#huella').onclick = () => { if (a.huella) { a.huella = null; guardar(); refrescar(); } else activarHuella(); };
    if ($('#min')) $('#min').onclick = () => { const op = [0, 1, 5, 15], i = (op.indexOf(a.bloqueoMin) + 1) % op.length; a.bloqueoMin = op[i]; guardar(); refrescar(); aviso(op[i] ? `Se bloquea tras ${op[i]} min fuera de la app.` : 'Se bloquea apenas salgas.'); };
    $('#letra').onclick = e => { const b = e.target.closest('[data-v]'); if (!b || b.dataset.v === a.letra) return; a.letra = b.dataset.v; guardar(); vibra(6); aplicarLetra(); refrescar(); };
    $('#oculto').onclick = e => { a.oculto = !a.oculto; guardar(); vibra(8); ultimos.clear(); e.currentTarget.setAttribute('aria-checked', String(a.oculto)); };
    $('#vibrar').onclick = e => { a.vibrar = a.vibrar === false; guardar(); e.currentTarget.setAttribute('aria-checked', String(a.vibrar)); vibra(14); };
    $('#moodle-ed').onclick = () => hojaMoodle(true);
    $('#mat-ed').onclick = () => hojaLista('Materias', a.materias, l => { a.materias = l; });
    $$('[data-cta]').forEach(b => b.onclick = () => { const c = D.cuentas.find(x => x.id === b.dataset.cta); if (c) hojaCuenta(c); });
    $('#resp').onclick = respaldar;
    $('#cargar').onchange = cargarRespaldo;
    $('#borrar-todo').onclick = () => abrirHoja(`<h3>¿Borrar todo?</h3><p class="tenue">Se borran tus tareas, movimientos, metas y cumpleaños de este celular. No se puede deshacer, salvo que tengas un respaldo.</p>
      <div class="acciones"><button class="btn peligro" id="si">Sí, borrar todo</button><button class="btn sec" data-cerrar>Cancelar</button></div>`, c => {
      $('#si', c).onclick = () => { D = VACIO(); guardar(); cerrarHoja(); aviso('Listo, la app quedó en blanco.'); tMateria = null; tTexto = ''; peTexto = ''; mesVer = null; aplicarLetra(); ir('hoy'); };
    });
  }
  function hojaCuenta(c) {
    abrirHoja(`<h3>${esc(c.nombre)}</h3><span class="etq">Nombre</span><input class="campo" id="c-nombre" maxlength="30" value="${esc(c.nombre)}">
      <span class="etq">Con cuánto empezaste</span><input class="campo" id="c-ini" inputmode="decimal" value="${c.inicial || ''}" placeholder="$0">
      <p class="tenue" style="font-size:14px">Ahorita la app calcula ${pesos(saldo(c.id))} en esta cuenta.</p><div class="acciones"><button class="btn" id="c-ok">Guardar</button></div>`, k => {
      $('#c-ok', k).onclick = () => { const n = $('#c-nombre', k).value.trim(), v = $('#c-ini', k).value.trim() === '' ? 0 : leerMonto($('#c-ini', k).value);
        if (!n) return error('Ponle nombre.'); if (!(v >= 0)) return error('Revisa la cantidad.'); c.nombre = n; c.inicial = v; guardar(); vibra(10); cerrarHoja(); setTimeout(refrescar, 320); };
    });
  }

  // ---------- respaldo ----------
  async function respaldar() {
    const nombre = `punto-respaldo-${hoyIso()}.json`, blob = new Blob([JSON.stringify(D, null, 1)], { type: 'application/json' });
    const archivo = new File([blob], nombre, { type: 'application/json' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [archivo] })) await navigator.share({ files: [archivo], title: 'Respaldo de Punto' });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
      D.ajustes.ultimoRespaldo = hoyIso(); guardar(); aviso('Respaldo listo. Guárdalo en Drive o mándatelo por WhatsApp.'); refrescar();
    } catch (e) { if (e.name !== 'AbortError') aviso('No se pudo guardar el respaldo.'); }
  }
  function cargarRespaldo(e) {
    const f = e.target.files[0]; if (!f) return;
    f.text().then(t => {
      const v = JSON.parse(t);
      if (!v || v.v !== 1 || !Array.isArray(v.tareas) || !Array.isArray(v.movs)) throw new Error('formato');
      abrirHoja(`<h3>¿Cargar este respaldo?</h3><p class="tenue">Trae ${v.tareas.length} tareas, ${v.movs.length} movimientos, ${(v.deudas || []).length} deudas, ${(v.pendientes || []).length} pendientes y ${(v.personas || []).length} cumpleaños. Lo que hay ahorita en la app se reemplaza.</p>
        <div class="acciones"><button class="btn" id="si">Cargar</button><button class="btn sec" data-cerrar>Cancelar</button></div>`, c => {
        $('#si', c).onclick = () => { const { pin, huella } = D.ajustes; D = normalizar(v); Object.assign(D.ajustes, { pin, huella }); guardar(); cerrarHoja(); aviso('Respaldo cargado.'); tMateria = null; mesVer = null; aplicarLetra(); ir('hoy'); };
      });
    }).catch(() => error('Ese archivo no es un respaldo de Punto.')).finally(() => { e.target.value = ''; });
  }

  // ---------- candado ----------
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const deB64 = s => Uint8Array.from(atob(s), ch => ch.charCodeAt(0));
  async function hashPin(pin, sal) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
    return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: deB64(sal), iterations: 150000, hash: 'SHA-256' }, k, 256));
  }
  function tecladoPin(titulo, alTerminar, { cancelable = false, huella = false } = {}) {
    const c = $('#candado'); let pin = '', ocupado = false;
    c.innerHTML = `${matriz()}<h2>${esc(titulo)}</h2><div class="pin-puntos" aria-hidden="true">${'<i></i>'.repeat(4)}</div>
      <div class="teclado">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}<button class="sin" data-h ${huella ? '' : 'style="visibility:hidden"'} aria-label="Usar huella">◉</button><button data-n="0">0</button><button class="sin" data-b aria-label="Borrar">⌫</button></div>
      ${cancelable ? '<button class="btn-chico" data-x>Cancelar</button>' : ''}`;
    c.hidden = false;
    const pinta = () => $$('.pin-puntos i', c).forEach((i, k) => i.classList.toggle('on', k < pin.length));
    c.onclick = async e => {
      const b = e.target.closest('button'); if (!b || ocupado) return;
      if (b.dataset.x !== undefined) { c.hidden = true; c.innerHTML = ''; return; }
      if (b.dataset.h !== undefined) { if (await usarHuella()) desbloquear(); return; }
      vibra(5);
      if (b.dataset.b !== undefined) pin = pin.slice(0, -1); else if (pin.length < 4) pin += b.dataset.n;
      pinta();
      if (pin.length === 4) {
        ocupado = true; const ok = await alTerminar(pin); ocupado = false;
        if (!ok) { vibra([30, 50, 30]); const p = $('.pin-puntos', c); p.classList.add('mal'); setTimeout(() => { p.classList.remove('mal'); pin = ''; pinta(); }, 420); }
      }
    };
  }
  function ponerPin() {
    tecladoPin('Nuevo PIN', p1 => { tecladoPin('Repite el PIN', async p2 => {
      if (p1 !== p2) { error('No coinciden. Empieza otra vez.'); setTimeout(ponerPin, 500); return true; }
      const sal = b64(crypto.getRandomValues(new Uint8Array(16)));
      D.ajustes.pin = { sal, hash: await hashPin(p2, sal) }; guardar(); $('#candado').hidden = true; aviso('PIN puesto.'); refrescar(); return true;
    }, { cancelable: true }); return true; }, { cancelable: true });
  }
  let bloqueada = false;
  function bloquear(pedirHuella = true) {
    if (!D.ajustes.pin) return; bloqueada = true; cerrarHoja();
    tecladoPin('Escribe tu PIN', async p => { if (await hashPin(p, D.ajustes.pin.sal) === D.ajustes.pin.hash) { desbloquear(); return true; } return false; }, { huella: !!D.ajustes.huella });
    if (D.ajustes.huella && pedirHuella) usarHuella().then(ok => ok && bloqueada && desbloquear());
  }
  function desbloquear() { if (!bloqueada) return; bloqueada = false; vibra(10); const c = $('#candado'); c.hidden = true; c.innerHTML = ''; ir(seccion || 'hoy'); historial(); revisarAtajo(); }
  async function activarHuella() {
    try {
      if (!window.PublicKeyCredential || !(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())) return aviso('Este celular no permite usar la huella aquí.');
      const cred = await navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'Punto' }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'punto', displayName: 'Punto' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000 } });
      D.ajustes.huella = { id: b64(cred.rawId) }; guardar(); aviso('Listo, ya puedes desbloquear con tu huella.'); refrescar();
    } catch (e) { aviso('No se activó la huella.'); }
  }
  async function usarHuella() {
    if (!D.ajustes.huella || !navigator.credentials) return false;
    try {
      await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: deB64(D.ajustes.huella.id) }], userVerification: 'required', timeout: 60000 } });
      return true;
    } catch (e) { return false; }
  }
  let salio = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      salio = Date.now();
      // con "en cuanto sales" se bloquea antes de irse, así la vista de apps recientes no muestra nada
      if (D.ajustes.pin && !bloqueada && !D.ajustes.bloqueoMin && arrancada) bloquear(false);
      return;
    }
    if (D.ajustes.pin && !bloqueada && salio && Date.now() - salio >= D.ajustes.bloqueoMin * 60000) bloquear();
    else if (bloqueada && D.ajustes.huella && salio) usarHuella().then(ok => ok && bloqueada && desbloquear());
    else if (!bloqueada && !hojaAbierta && seccion && hoyIso() !== diaVisto) refrescar(); // pasó la medianoche
    if (regSW) regSW.update().catch(() => {});
  });

  // ---------- atajos del ícono (?nuevo=…) ----------
  function revisarAtajo() {
    const q = new URLSearchParams(location.search).get('nuevo'); if (!q) return;
    history.replaceState({ p: prof }, '', location.pathname);
    if (q === 'tarea' || q === 'salida' || q === 'entrada') nuevo(q);
  }

  // ---------- versión nueva ----------
  let regSW = null;
  function registrarSW() {
    const habia = !!navigator.serviceWorker.controller; let recargado = false;
    const avisar = w => aviso('Hay una versión nueva de Punto.', { texto: 'Actualizar', accion: () => w.postMessage('actualizar') });
    navigator.serviceWorker.register('sw.js').then(reg => {
      regSW = reg;
      if (reg.waiting && habia) avisar(reg.waiting);
      reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) avisar(w); }); });
    }).catch(() => {});
    // solo se recarga cuando cambia una versión que ya estaba (la primera instalación no recarga la página)
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (habia && !recargado) { recargado = true; location.reload(); } });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }

  // ---------- arranque ----------
  let arrancada = false;
  function arrancar() {
    if (arrancada) return; arrancada = true; aplicarLetra();
    if (D.ajustes.pin) bloquear(); else { ir('hoy'); revisarAtajo(); }
  }
  if (desdeLocal) arrancar(); // dibuja ya, sin esperar a IndexedDB
  leerBD().then(v => {
    if (v && typeof v === 'object' && (!desdeLocal || (v.t || 0) > (D.t || 0))) {
      D = normalizar(v); espejo(JSON.stringify(D)); aplicarLetra();
      if (arrancada) {
        if (D.ajustes.pin && !bloqueada) bloquear(); else if (!D.ajustes.pin && bloqueada) desbloquear(); else if (!bloqueada) refrescar();
      }
    } else if (desdeLocal && (!v || (D.t || 0) > (v.t || 0))) { const t = JSON.stringify(D); espejo(t); escribirBD(JSON.parse(t)); } // la base se quedó atrás (p. ej. se cerró a medio guardar)
    if (!bd && !desdeLocal) aviso('No se pudo abrir el almacenamiento del celular.');
    arrancar();
  });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const r = () => (window.requestIdleCallback || setTimeout)(registrarSW, { timeout: 4000 });
    if (document.readyState === 'complete') r(); else addEventListener('load', r, { once: true });
  }
  window.PUNTO = { get datos() { return D; } }; // para revisar desde la consola
})();
