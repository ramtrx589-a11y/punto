// Punto: tareas de la prepa, dinero y cumpleaños. Todo se guarda en este celular (IndexedDB), sin servidor.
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
  const larga = d => `${DIAS[d.getDay()][0].toUpperCase() + DIAS[d.getDay()].slice(1)} ${d.getDate()} de ${MESES[d.getMonth()]}`;
  function cuando(f) {
    const n = difDias(hoyIso(), f);
    if (n < 0) return n === -1 ? 'era ayer' : `hace ${-n} días`;
    if (n === 0) return 'hoy'; if (n === 1) return 'mañana';
    if (n < 7) return `${DIAS_C[deIso(f).getDay()]} ${deIso(f).getDate()}`;
    return `${deIso(f).getDate()} ${MESES[deIso(f).getMonth()].slice(0, 3)}`;
  }

  // ---------- dinero ----------
  const MXN = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 2 });
  const pesos = n => MXN.format(Math.round(n * 100) / 100).replace('.00', '');
  const leerMonto = s => { const t = String(s).replace(/[$\s,]/g, ''); return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN; };

  // ---------- datos ----------
  const VACIO = () => ({
    v: 1,
    ajustes: { moodle: 'https://moodlesanjose.sems.udg.mx/', pin: null, huella: null, ultimoRespaldo: null, bloqueoMin: 1,
      materias: ['Matemáticas', 'Ciencias', 'Química', 'Tutoría', 'Deportes', 'Tecno', 'Educación socioemocional', 'Español', 'Inglés'] },
    tareas: [], movs: [], metas: [], personas: [],
    cuentas: [{ id: 'efectivo', nombre: 'Efectivo', inicial: 0 }, { id: 'bienestar', nombre: 'Tarjeta del Bienestar', inicial: 0 }, { id: 'mama', nombre: 'Con mi mamá', inicial: 0 }],
    categorias: { salida: ['Comida', 'Escuela', 'Salidas', 'Ropa', 'Celular', 'Bici', 'Regalos', 'Otros'], entrada: ['Beca', 'Trabajo', 'Páginas web', 'Regalo', 'Otros'] },
  });
  let D = VACIO();
  const BD = { abrir() { return new Promise((ok, mal) => { const r = indexedDB.open('punto', 1); r.onupgradeneeded = () => r.result.createObjectStore('datos'); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); }); } };
  let bd;
  async function cargar() {
    try {
      bd = await BD.abrir();
      const v = await new Promise((ok, mal) => { const t = bd.transaction('datos').objectStore('datos').get('todo'); t.onsuccess = () => ok(t.result); t.onerror = () => mal(t.error); });
      if (v) D = Object.assign(VACIO(), v, { ajustes: Object.assign(VACIO().ajustes, v.ajustes) });
      if (!D.ajustes.moodle) D.ajustes.moodle = VACIO().ajustes.moodle;
    } catch (e) { aviso('No se pudo abrir el almacenamiento del celular.'); }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }
  let guardando = Promise.resolve();
  function guardar() {
    const copia = JSON.parse(JSON.stringify(D));
    guardando = guardando.then(() => new Promise(ok => {
      if (!bd) return ok();
      const t = bd.transaction('datos', 'readwrite'); t.objectStore('datos').put(copia, 'todo'); t.oncomplete = ok; t.onerror = () => { aviso('No se guardó. Intenta otra vez.'); ok(); };
    }));
  }

  // saldos y metas se calculan de los movimientos
  function saldo(cid) {
    const c = D.cuentas.find(x => x.id === cid); let s = c ? Number(c.inicial) || 0 : 0;
    for (const m of D.movs) {
      if (m.tipo === 'entrada' && m.cuenta === cid) s += m.monto;
      if (m.tipo === 'salida' && m.cuenta === cid) s -= m.monto;
      if (m.tipo === 'traspaso') { if (m.cuenta === cid) s -= m.monto; if (m.destino === cid) s += m.monto; }
      if (m.tipo === 'ahorro' && m.cuenta === cid) s -= m.monto;
      if (m.tipo === 'retiro' && m.cuenta === cid) s += m.monto;
    }
    return s;
  }
  const ahorrado = mid => D.movs.reduce((s, m) => s + (m.meta === mid ? (m.tipo === 'ahorro' ? m.monto : m.tipo === 'retiro' ? -m.monto : 0) : 0), 0);
  const totalCuentas = () => D.cuentas.reduce((s, c) => s + saldo(c.id), 0);
  const totalMetas = () => D.metas.reduce((s, m) => s + ahorrado(m.id), 0);
  const nombreCuenta = id => (D.cuentas.find(c => c.id === id) || {}).nombre || 'Cuenta borrada';

  // cumpleaños: cuántos días faltan y cuántos cumple
  function proximo(p) {
    const h = hoyD(); let f = new Date(h.getFullYear(), p.mes - 1, p.dia);
    if (p.mes === 2 && p.dia === 29 && f.getMonth() !== 1) f = new Date(h.getFullYear(), 1, 28); // año no bisiesto
    if (f < h) { f = new Date(h.getFullYear() + 1, p.mes - 1, p.dia); if (p.mes === 2 && p.dia === 29 && f.getMonth() !== 1) f = new Date(h.getFullYear() + 1, 1, 28); }
    return { dias: Math.round((f - h) / 864e5), fecha: f, cumple: p.anio ? f.getFullYear() - p.anio : null };
  }

  // ---------- avisos, chispas y números que cuentan ----------
  let tAviso;
  function aviso(txt, boton) {
    const a = $('#aviso'); a.innerHTML = esc(txt) + (boton ? `<button>${esc(boton.texto)}</button>` : '');
    if (boton) a.querySelector('button').onclick = () => { boton.accion(); a.classList.remove('ver'); };
    a.classList.add('ver'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('ver'), boton ? 6000 : 2600);
  }
  function chispas(el, n = 14) {
    if (menosMov || !el) return; const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    for (let i = 0; i < n; i++) {
      const c = document.createElement('i'), a = (Math.PI * 2 * i) / n + Math.random() * .4, d = 34 + Math.random() * 40;
      c.className = 'chispa' + (i % 4 === 0 ? ' r' : ''); c.style.left = x - 3 + 'px'; c.style.top = y - 3 + 'px';
      c.style.setProperty('--dx', Math.cos(a) * d + 'px'); c.style.setProperty('--dy', Math.sin(a) * d + 'px');
      document.body.appendChild(c); setTimeout(() => c.remove(), 800);
    }
  }
  function contar(root = vista) {
    $$('[data-cuenta]', root).forEach(el => {
      const fin = Number(el.dataset.cuenta), fmt = el.dataset.fmt === 'pesos' ? pesos : n => String(Math.round(n));
      if (menosMov || !fin) { el.textContent = fmt(fin); return; }
      const t0 = performance.now(), dur = 700;
      const paso = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(fin * e); if (k < 1) requestAnimationFrame(paso); else el.textContent = fmt(fin); };
      requestAnimationFrame(paso);
    });
    requestAnimationFrame(() => $$('[data-ancho]', root).forEach(i => { i.style.width = i.dataset.ancho; }));
    requestAnimationFrame(() => $$('.anillo .avance', root).forEach(c => { c.style.strokeDashoffset = c.dataset.off; }));
  }
  // el cargador de matriz de puntos (como el de la app vieja)
  function matriz(gira = false) {
    let p = '';
    for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 + i * Math.PI / 6, x = 32 + 24 * Math.cos(a), y = 32 + 24 * Math.sin(a); p += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2" fill="#fff" opacity="${(0.25 + 0.75 * i / 11).toFixed(2)}"/>`; }
    return `<svg class="matriz" viewBox="0 0 64 64" aria-hidden="true"><g class="${gira ? 'gira' : ''}">${p}</g><circle cx="32" cy="32" r="5" class="r"/></svg>`;
  }
  const anillo = (pct, txt) => { const r = 36, c = 2 * Math.PI * r, k = Math.max(0, Math.min(1, pct));
    return `<svg class="anillo" viewBox="0 0 84 84"><circle class="base" cx="42" cy="42" r="${r}"/><circle class="avance" cx="42" cy="42" r="${r}" stroke-dasharray="${c.toFixed(1)}" style="stroke-dashoffset:${c.toFixed(1)}" data-off="${(c * (1 - k)).toFixed(1)}"/><text x="42" y="50" text-anchor="middle">${esc(txt)}</text></svg>`; };
  const ICO = {
    ajustes: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/></svg>',
    candado: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    izq: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>', der: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  };
  const PALOMITA = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  // ---------- hoja de abajo ----------
  let alCerrarHoja = null;
  function abrirHoja(html, montar) {
    const h = $('#hoja'); $('#hoja-cuerpo').innerHTML = html; h.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => h.classList.add('abierta')));
    if (montar) montar($('#hoja-cuerpo'));
    history.pushState({ hoja: 1 }, '');
  }
  function cerrarHoja(desdeAtras) {
    const h = $('#hoja'); if (h.hidden || !h.classList.contains('abierta')) return;
    h.classList.remove('abierta'); setTimeout(() => { h.hidden = true; $('#hoja-cuerpo').innerHTML = ''; }, 300);
    if (!desdeAtras && history.state && history.state.hoja) history.back();
    if (alCerrarHoja) { const f = alCerrarHoja; alCerrarHoja = null; f(); }
  }
  $('#hoja').addEventListener('click', e => { if (e.target.closest('[data-cerrar]')) cerrarHoja(); });
  addEventListener('popstate', () => { if (!$('#hoja').hidden) cerrarHoja(true); });

  // pastillas que se eligen (una o varias)
  function pastillas(cont, alElegir) {
    cont.addEventListener('click', e => {
      const b = e.target.closest('.pastilla'); if (!b) return;
      $$('.pastilla', cont).forEach(x => x.classList.toggle('sel', x === b)); alElegir && alElegir(b.dataset.v, b);
    });
  }

  // ---------- navegación ----------
  let seccion = 'hoy';
  function ir(s, animar = true) {
    seccion = s; vista.onclick = null; $$('.barra [data-ir]').forEach(b => b.classList.toggle('activo', b.dataset.ir === s));
    ({ hoy: vHoy, tareas: vTareas, dinero: vDinero, gente: vGente, ajustes: vAjustes })[s]();
    if (animar) { vista.classList.remove('entra'); void vista.offsetWidth; vista.classList.add('entra'); }
    contar(); scrollTo(0, 0);
  }
  $$('.barra [data-ir]').forEach(b => b.onclick = () => ir(b.dataset.ir));
  $('#btn-mas').onclick = () => abrirHoja(`<h3>¿Qué anotas?</h3><div class="opciones-mas">
      <button data-n="salida"><span class="dot rojo">−$</span>Gasto</button><button data-n="entrada"><span class="dot">+$</span>Entrada</button>
      <button data-n="tarea"><span class="dot">✓</span>Tarea</button><button data-n="cumple"><span class="dot">*</span>Cumpleaños</button></div>`,
    c => c.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (!b) return; cerrarHoja(); setTimeout(() => nuevo(b.dataset.n), 320); }));
  function nuevo(que) {
    if (que === 'salida' || que === 'entrada') hojaMov({ tipo: que });
    else if (que === 'tarea') { ir('tareas'); setTimeout(() => { const t = $('#t-texto'); t && t.focus(); t && t.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 120); }
    else if (que === 'cumple') hojaPersona();
  }

  // ---------- HOY ----------
  function vHoy() {
    const h = hoyD(), pend = D.tareas.filter(t => !t.hecha).sort((a, b) => a.fecha.localeCompare(b.fecha));
    const prox = D.personas.map(p => ({ p, ...proximo(p) })).sort((a, b) => a.dias - b.dias);
    const hoyC = prox.filter(x => x.dias === 0), cerca = prox.filter(x => x.dias > 0 && x.dias <= 30).slice(0, 3);
    const inicioMes = iso(new Date(h.getFullYear(), h.getMonth(), 1));
    const gastosMes = D.movs.filter(m => m.tipo === 'salida' && m.fecha >= inicioMes).reduce((s, m) => s + m.monto, 0);
    const meta = D.metas[0], hayDatos = D.tareas.length + D.movs.length + D.personas.length > 0;
    const sinRespaldo = hayDatos && (!D.ajustes.ultimoRespaldo || difDias(D.ajustes.ultimoRespaldo, hoyIso()) >= 7);
    vista.innerHTML = `
      <div class="cab"><div><p class="saludo">${larga(h)}</p><h1 class="dot" style="font-size:44px">Punto</h1></div>
        <div class="cab-btns">${D.ajustes.pin ? `<button class="icono-btn" id="bloquear" aria-label="Bloquear">${ICO.candado}</button>` : ''}<button class="icono-btn" id="a-ajustes" aria-label="Ajustes">${ICO.ajustes}</button></div></div>
      ${hoyC.map(x => `<section class="tarjeta hoy-cumple"><span class="dot rojo">Cumpleaños</span><b style="font-size:22px">Hoy cumple ${esc(x.p.nombre)}${x.cumple ? ` ${x.cumple} años` : ''}</b>${x.p.ideas ? `<p class="tenue" style="margin:8px 0 0">Ideas: ${esc(x.p.ideas)}</p>` : ''}</section>`).join('')}
      <section class="tarjeta"><h2>Para entregar <button data-va="tareas">Ver todas</button></h2>
        ${pend.length ? `<ul class="mini-lista">${pend.slice(0, 4).map(t => { const n = difDias(hoyIso(), t.fecha); return `<li><span>${esc(t.materia)}${t.tipo === 'examen' ? ' · <span class="rojo">examen</span>' : ''}<br><span class="tenue">${esc(t.texto)}</span></span><span class="cuando ${n <= 1 ? 'rojo' : ''}">${cuando(t.fecha)}</span></li>`; }).join('')}</ul>`
          : `<div class="fila">${matriz()}<div><b>Todo entregado</b><br><span class="tenue">Nada pendiente</span></div></div>`}
      </section>
      <section class="tarjeta"><h2>Tu dinero <button data-va="dinero">Abrir</button></h2>
        <div class="dot grande" data-cuenta="${totalCuentas()}" data-fmt="pesos">${pesos(totalCuentas())}</div>
        <p class="tenue" style="margin:0">Gastaste <b style="color:var(--texto)">${pesos(gastosMes)}</b> en ${MESES[h.getMonth()]}${totalMetas() ? ` · ${pesos(totalMetas())} apartado en metas` : ''}</p>
      </section>
      ${meta ? `<section class="tarjeta"><h2>Meta: ${esc(meta.nombre)}</h2><div class="meta" style="border:0;padding:0">${anillo(ahorrado(meta.id) / meta.objetivo, Math.floor(100 * ahorrado(meta.id) / meta.objetivo) + '%')}
        <div><b>${pesos(ahorrado(meta.id))}</b> <span class="tenue">de ${pesos(meta.objetivo)}</span><br><span class="tenue">${ritmo(meta)}</span></div></div></section>` : ''}
      <section class="tarjeta"><h2>Próximos cumpleaños <button data-va="gente">Ver todos</button></h2>
        ${cerca.length ? `<ul class="mini-lista">${cerca.map(x => `<li><span>${esc(x.p.nombre)}${x.cumple ? ` <span class="tenue">cumple ${x.cumple}</span>` : ''}</span><span class="cuando ${x.dias <= 7 ? 'rojo' : ''}">${x.dias === 1 ? 'mañana' : `en ${x.dias} días`}</span></li>`).join('')}</ul>`
          : `<p class="vacio">${D.personas.length ? 'Nadie cumple en los próximos 30 días.' : 'Todavía no anotas cumpleaños.'}</p>`}
      </section>
      ${sinRespaldo ? `<section class="tarjeta recordatorio"><p><b>Haz un respaldo.</b> Tus datos solo viven en este celular. ${D.ajustes.ultimoRespaldo ? `El último fue ${cuando(D.ajustes.ultimoRespaldo)}.` : 'Todavía no haces ninguno.'}</p><button class="btn sec" id="respaldar">Guardar respaldo</button></section>` : ''}`;
    $$('[data-va]').forEach(b => b.onclick = () => ir(b.dataset.va));
    $('#a-ajustes').onclick = () => ir('ajustes');
    const bq = $('#bloquear'); if (bq) bq.onclick = () => bloquear();
    const rs = $('#respaldar'); if (rs) rs.onclick = respaldar;
  }
  function ritmo(m) {
    const falta = m.objetivo - ahorrado(m.id);
    if (falta <= 0) return '¡Ya la alcanzaste!';
    if (!m.fecha) return `Te faltan ${pesos(falta)}.`;
    const meses = Math.max(1, (deIso(m.fecha).getFullYear() - hoyD().getFullYear()) * 12 + deIso(m.fecha).getMonth() - hoyD().getMonth());
    return `Para ${MESES[deIso(m.fecha).getMonth()]} de ${deIso(m.fecha).getFullYear()}: aparta ${pesos(falta / meses)} al mes.`;
  }

  // ---------- TAREAS ----------
  let tMateria = null, tTipo = 'tarea', tFecha = null;
  function vTareas() {
    const h = hoyD(), pend = D.tareas.filter(t => !t.hecha).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.creada - b.creada);
    const hechas = D.tareas.filter(t => t.hecha).sort((a, b) => (b.hechaEn || '').localeCompare(a.hechaEn || '')).slice(0, 15);
    const lunes = masDias(h, -((h.getDay() + 6) % 7)), semana = Array.from({ length: 7 }, (_, i) => masDias(lunes, i));
    const tareasSemana = pend.filter(t => t.fecha >= iso(semana[0]) && t.fecha <= iso(semana[6]));
    const n = pend.length, primera = pend[0];
    if (!tFecha || tFecha < hoyIso()) tFecha = hoyIso();
    const fechas = Array.from({ length: 8 }, (_, i) => masDias(h, i));
    const grupos = {}; pend.forEach(t => { (grupos[t.fecha] = grupos[t.fecha] || []).push(t); });
    vista.innerHTML = `
      <div class="cab"><div><h1>Tareas prepa</h1><p>${larga(h)}</p></div><button class="btn-chico" id="moodle">Moodle</button></div>
      <div class="estado">${matriz(n > 0)}<div><b>${n ? `${n} ${n === 1 ? 'pendiente' : 'pendientes'}` : 'Todo entregado'}</b><span>${n ? `La más cercana: ${cuando(primera.fecha)}` : 'Nada pendiente'}</span></div></div>
      <section class="tarjeta"><h2>Esta semana <span>${tareasSemana.length ? `${tareasSemana.length} ${tareasSemana.length === 1 ? 'tarea' : 'tareas'}` : 'Sin tareas'}</span></h2>
        <div class="semana">${'LMMJVSD'.split('').map(l => `<span class="ld">${l}</span>`).join('')}
        ${semana.map(d => { const f = iso(d), ts = pend.filter(t => t.fecha === f), cls = f < hoyIso() ? 'pasado' : f === hoyIso() ? 'hoy' : 'futuro';
          return `<span class="d ${cls} ${ts.length ? 'con' : ''} ${ts.some(t => t.tipo === 'examen') ? 'examen' : ''}" ${ts.length ? `aria-label="${d.getDate()}: ${ts.length} pendientes"` : ''}>${d.getDate()}</span>`; }).join('')}</div>
      </section>
      <section class="tarjeta">
        <h2>Materia <button id="ed-materias">Editar</button></h2>
        <div class="pastillas" id="t-materias">${D.ajustes.materias.map(m => `<button class="pastilla ${m === tMateria ? 'sel' : ''}" data-v="${esc(m)}">${esc(m)}</button>`).join('')}</div>
        <span class="etq">Qué hay que hacer</span>
        <div class="dos"><textarea class="campo" id="t-texto" rows="2" placeholder="Ej. ejercicios pág. 45, del 1 al 20" maxlength="300"></textarea>
          <div class="alterna" id="t-tipo"><button data-v="tarea" class="${tTipo === 'tarea' ? 'sel' : ''}">Tarea</button><button data-v="examen" class="${tTipo === 'examen' ? 'sel' : ''}">Examen</button></div></div>
        <span class="etq">Para cuándo</span>
        <div class="pastillas desliza" id="t-fechas">${fechas.map((d, i) => `<button class="pastilla ${iso(d) === tFecha ? 'sel' : ''}" data-v="${iso(d)}">${i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : `${DIAS_C[d.getDay()]} ${d.getDate()}`}</button>`).join('')}
          <label class="pastilla ${fechas.some(d => iso(d) === tFecha) ? '' : 'sel'}" style="position:relative">${fechas.some(d => iso(d) === tFecha) ? 'Otra fecha' : cuando(tFecha)}<input type="date" id="t-otra" min="${hoyIso()}" style="position:absolute;inset:0;opacity:0"></label></div>
        <div class="acciones"><button class="btn" id="t-anotar">Anotar ${tTipo}</button></div>
      </section>
      <section class="tarjeta" id="lista-pend"><h2>Pendientes</h2>
        ${n ? Object.entries(grupos).map(([f, ts]) => { const dd = difDias(hoyIso(), f); return `<p class="grupo-t ${dd <= 1 ? 'rojo' : ''}">${dd < 0 ? `Se pasó la fecha (${cuando(f)})` : dd === 0 ? 'Vence hoy' : dd === 1 ? 'Mañana' : larga(deIso(f))}</p>${ts.map(filaTarea).join('')}`; }).join('')
          : '<p class="vacio">No tienes nada pendiente. Cuando anotes algo aparece aquí.</p>'}
      </section>
      ${hechas.length ? `<section class="tarjeta"><details><summary class="tenue" style="cursor:pointer">Entregadas (${D.tareas.filter(t => t.hecha).length})</summary><div style="margin-top:10px">${hechas.map(filaTarea).join('')}</div></details></section>` : ''}`;
    $('#moodle').onclick = abrirMoodle;
    pastillas($('#t-materias'), v => { tMateria = v; });
    $('#t-tipo').onclick = e => { const b = e.target.closest('button'); if (!b) return; tTipo = b.dataset.v; $$('#t-tipo button').forEach(x => x.classList.toggle('sel', x === b)); $('#t-anotar').textContent = `Anotar ${tTipo}`; };
    pastillas($('#t-fechas'), v => { tFecha = v; const l = $('#t-fechas label'); l.classList.remove('sel'); l.firstChild.textContent = 'Otra fecha'; });
    $('#t-otra').onchange = e => { if (!e.target.value) return; tFecha = e.target.value; ir('tareas', false); };
    $('#ed-materias').onclick = () => hojaLista('Materias', D.ajustes.materias, l => { D.ajustes.materias = l; if (!l.includes(tMateria)) tMateria = null; });
    $('#t-anotar').onclick = e => {
      const texto = $('#t-texto').value.trim();
      if (!tMateria) { aviso('Elige la materia.'); return; }
      if (!texto) { aviso('Escribe qué hay que hacer.'); $('#t-texto').focus(); return; }
      D.tareas.push({ id: uid(), materia: tMateria, texto, tipo: tTipo, fecha: tFecha, hecha: false, creada: Date.now() });
      guardar(); chispas(e.target); aviso(`Anotada para ${cuando(tFecha)}.`);
      tMateria = null; tTipo = 'tarea'; setTimeout(() => ir('tareas', false), 250);
    };
    conectarTareas();
  }
  const filaTarea = t => `<div class="tarea ${t.hecha ? 'hecha' : ''}" data-id="${t.id}"><button class="palomita ${t.hecha ? 'on' : ''}" aria-label="${t.hecha ? 'Marcar como pendiente' : 'Marcar como entregada'}" aria-pressed="${t.hecha}">${PALOMITA}</button>
    <div><span class="materia">${esc(t.materia)}${t.tipo === 'examen' ? '<span class="marca-examen">examen</span>' : ''}</span><p>${esc(t.texto)}</p></div><button class="mas-op" aria-label="Opciones">⋯</button></div>`;
  function conectarTareas() {
    vista.onclick = e => {
      const fila = e.target.closest('.tarea'); if (!fila) return;
      const t = D.tareas.find(x => x.id === fila.dataset.id); if (!t) return;
      if (e.target.closest('.palomita')) {
        const b = e.target.closest('.palomita'); t.hecha = !t.hecha; t.hechaEn = t.hecha ? hoyIso() : null; guardar();
        b.classList.toggle('on', t.hecha);
        if (t.hecha) { chispas(b, 16); setTimeout(() => fila.classList.add('sale'), 380); setTimeout(() => ir('tareas', false), 720); aviso('¡Entregada!', { texto: 'Deshacer', accion: () => { t.hecha = false; t.hechaEn = null; guardar(); ir('tareas', false); } }); }
        else setTimeout(() => ir('tareas', false), 200);
      } else if (e.target.closest('.mas-op')) hojaTarea(t);
    };
  }
  function hojaTarea(t) {
    abrirHoja(`<h3>${esc(t.materia)}</h3><p class="tenue" style="margin:0 0 14px">${t.tipo === 'examen' ? 'Examen' : 'Tarea'} para ${cuando(t.fecha)}</p>
      <span class="etq">Qué hay que hacer</span><textarea class="campo" id="e-texto" rows="3">${esc(t.texto)}</textarea>
      <span class="etq">Fecha de entrega</span><input class="campo" type="date" id="e-fecha" value="${t.fecha}">
      <div class="acciones"><button class="btn" id="e-guardar">Guardar cambios</button><button class="btn peligro" id="e-borrar">Borrar</button></div>`, c => {
      $('#e-guardar', c).onclick = () => { const tx = $('#e-texto', c).value.trim(), f = $('#e-fecha', c).value; if (!tx || !f) return aviso('Falta el texto o la fecha.'); t.texto = tx; t.fecha = f; guardar(); cerrarHoja(); ir(seccion, false); };
      $('#e-borrar', c).onclick = () => { const i = D.tareas.indexOf(t); D.tareas.splice(i, 1); guardar(); cerrarHoja(); ir(seccion, false);
        aviso('Tarea borrada.', { texto: 'Deshacer', accion: () => { D.tareas.splice(i, 0, t); guardar(); ir(seccion, false); } }); };
    });
  }
  function abrirMoodle() {
    if (D.ajustes.moodle) { window.open(D.ajustes.moodle, '_blank', 'noopener'); return; }
    abrirHoja(`<h3>Tu Moodle</h3><p class="tenue">Pega aquí el link de Moodle de la Prepa San José del Valle (el mismo que tenías en tu app anterior). Solo se pide una vez; lo cambias en Ajustes.</p>
      <input class="campo" id="m-url" type="url" inputmode="url" placeholder="https://…" autocomplete="off"><div class="acciones"><button class="btn" id="m-ok">Guardar y abrir</button></div>`, c => {
      $('#m-ok', c).onclick = () => { const u = $('#m-url', c).value.trim(); if (!/^https?:\/\/\S+\.\S+/.test(u)) return aviso('Ese link no parece válido. Debe empezar con https://'); D.ajustes.moodle = u; guardar(); cerrarHoja(); window.open(u, '_blank', 'noopener'); };
    });
  }

  // ---------- DINERO ----------
  let mesVer = null;
  function vDinero() {
    const h = hoyD(); if (!mesVer) mesVer = new Date(h.getFullYear(), h.getMonth(), 1);
    const ini = iso(mesVer), fin = iso(new Date(mesVer.getFullYear(), mesVer.getMonth() + 1, 0));
    const delMes = D.movs.filter(m => m.fecha >= ini && m.fecha <= fin).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado - a.creado);
    const ent = delMes.filter(m => m.tipo === 'entrada').reduce((s, m) => s + m.monto, 0), sal = delMes.filter(m => m.tipo === 'salida').reduce((s, m) => s + m.monto, 0);
    const porCat = {}; delMes.filter(m => m.tipo === 'salida').forEach(m => { porCat[m.categoria] = (porCat[m.categoria] || 0) + m.monto; });
    const cats = Object.entries(porCat).sort((a, b) => b[1] - a[1]), maxCat = cats.length ? cats[0][1] : 1;
    const esteMes = mesVer.getFullYear() === h.getFullYear() && mesVer.getMonth() === h.getMonth();
    vista.innerHTML = `
      <div class="cab"><div><h1>Tu dinero</h1><p>Lo que tienes entre todas tus cuentas</p></div></div>
      <section class="tarjeta"><div class="dot saldo-total" data-cuenta="${totalCuentas()}" data-fmt="pesos">${pesos(totalCuentas())}</div>
        ${totalMetas() ? `<p class="tenue" style="margin:4px 0 0">Además, ${pesos(totalMetas())} apartados en tus metas</p>` : ''}
        <div class="cuentas" style="margin-top:16px">${D.cuentas.map(c => `<div class="cuenta"><span>${esc(c.nombre)}</span><b>${pesos(saldo(c.id))}</b></div>`).join('')}</div>
        <div class="tres" style="margin-top:14px"><button class="btn-chico" data-mov="salida"><span class="rojo">−</span> Gasto</button><button class="btn-chico" data-mov="entrada">+ Entrada</button><button class="btn-chico" data-mov="traspaso">⇄ Pasar</button></div>
      </section>
      <section class="tarjeta"><div class="mes-nav"><button class="icono-btn" id="mes-ant" aria-label="Mes anterior">${ICO.izq}</button><b>${MESES[mesVer.getMonth()]} ${mesVer.getFullYear()}</b><button class="icono-btn" id="mes-sig" aria-label="Mes siguiente" ${esteMes ? 'disabled style="opacity:.3"' : ''}>${ICO.der}</button></div>
        <div class="resumen"><div><span>Entró</span><b>${pesos(ent)}</b></div><div><span>Salió</span><b class="rojo">${pesos(sal)}</b></div></div>
        ${cats.length ? `<h2>En qué se fue</h2>${cats.map(([c, v], i) => `<div class="cat"><div class="fila"><span>${esc(c)}</span><b>${pesos(v)}</b></div><div class="barrita ${i === 0 ? 'r' : ''}"><i data-ancho="${(100 * v / maxCat).toFixed(1)}%"></i></div></div>`).join('')}` : ''}
        <h2 style="margin-top:18px">Movimientos</h2>
        ${delMes.length ? delMes.map(filaMov).join('') : `<p class="vacio">Sin movimientos en ${MESES[mesVer.getMonth()]}.</p>`}
      </section>
      <section class="tarjeta"><h2>Metas de ahorro <button id="nueva-meta">Nueva meta</button></h2>
        ${D.metas.length ? D.metas.map(m => { const a = ahorrado(m.id); return `<div class="meta" data-meta="${m.id}">${anillo(a / m.objetivo, Math.floor(100 * a / m.objetivo) + '%')}
          <div><b>${esc(m.nombre)}</b><br><span class="tenue">${pesos(a)} de ${pesos(m.objetivo)}</span><br><span class="tenue" style="font-size:14px">${ritmo(m)}</span>
          <div class="botones"><button class="btn-chico" data-abona="${m.id}">Apartar</button><button class="btn-chico" data-retira="${m.id}">Sacar</button><button class="btn-chico" data-edmeta="${m.id}">Editar</button></div></div></div>`; }).join('')
          : '<p class="vacio">Pon una meta (por ejemplo tu camioneta) y ve apartando dinero hacia ella.</p>'}
      </section>`;
    $$('[data-mov]').forEach(b => b.onclick = () => hojaMov({ tipo: b.dataset.mov }));
    $('#mes-ant').onclick = () => { mesVer = new Date(mesVer.getFullYear(), mesVer.getMonth() - 1, 1); ir('dinero', false); };
    $('#mes-sig').onclick = () => { if (!esteMes) { mesVer = new Date(mesVer.getFullYear(), mesVer.getMonth() + 1, 1); ir('dinero', false); } };
    $('#nueva-meta').onclick = () => hojaMeta();
    $$('[data-abona]').forEach(b => b.onclick = () => hojaMov({ tipo: 'ahorro', meta: b.dataset.abona }));
    $$('[data-retira]').forEach(b => b.onclick = () => hojaMov({ tipo: 'retiro', meta: b.dataset.retira }));
    $$('[data-edmeta]').forEach(b => b.onclick = () => hojaMeta(D.metas.find(m => m.id === b.dataset.edmeta)));
    $$('.mov').forEach(b => b.onclick = () => hojaMov(D.movs.find(m => m.id === b.dataset.id)));
  }
  function filaMov(m) {
    const metaN = m.meta ? (D.metas.find(x => x.id === m.meta) || {}).nombre || 'meta' : '';
    const titulo = m.tipo === 'traspaso' ? `${nombreCuenta(m.cuenta)} → ${nombreCuenta(m.destino)}` : m.tipo === 'ahorro' ? `Apartado para ${metaN}` : m.tipo === 'retiro' ? `Sacado de ${metaN}` : m.categoria;
    const signo = m.tipo === 'entrada' || m.tipo === 'retiro' ? '+' : m.tipo === 'traspaso' ? '' : '−';
    return `<button class="mov" data-id="${m.id}"><span>${esc(titulo)}${m.nota ? `<br><small>${esc(m.nota)}</small>` : ''}</span><span class="m ${m.tipo === 'salida' ? 'sal' : ''}">${signo}${pesos(m.monto)}</span>
      <small>${cuando(m.fecha)}${m.tipo !== 'traspaso' ? ` · ${esc(nombreCuenta(m.cuenta))}` : ''}</small></button>`;
  }
  function hojaMov(m0) {
    const editando = !!m0.id, m = Object.assign({ tipo: 'salida', monto: '', cuenta: D.cuentas[0] && D.cuentas[0].id, destino: D.cuentas[1] && D.cuentas[1].id, categoria: null, nota: '', fecha: hoyIso() }, m0);
    const T = { salida: 'Gasto', entrada: 'Entrada de dinero', traspaso: 'Pasar entre cuentas', ahorro: 'Apartar para tu meta', retiro: 'Sacar de tu meta' }[m.tipo];
    const cats = D.categorias[m.tipo] || [];
    const cuentasHtml = (id, sel) => `<div class="pastillas" id="${id}">${D.cuentas.map(c => `<button class="pastilla ${c.id === sel ? 'sel' : ''}" data-v="${c.id}">${esc(c.nombre)}</button>`).join('')}</div>`;
    const metaN = m.meta ? (D.metas.find(x => x.id === m.meta) || {}).nombre : '';
    abrirHoja(`<h3>${T}${metaN ? `: ${esc(metaN)}` : ''}</h3>
      <input class="campo monto ${m.tipo === 'salida' ? 'rojo' : ''}" id="v-monto" inputmode="decimal" placeholder="$0" value="${m.monto !== '' ? m.monto : ''}" aria-label="Cantidad">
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
      if ($('#ed-cats', c)) $('#ed-cats', c).onclick = () => { cerrarHoja(); setTimeout(() => hojaLista(m.tipo === 'salida' ? 'Categorías de gastos' : 'De dónde te llega dinero', D.categorias[m.tipo], l => { D.categorias[m.tipo] = l; }, () => hojaMov(m0)), 320); };
      if (!editando) setTimeout(() => $('#v-monto', c).focus(), 380);
      $('#v-ok', c).onclick = e => {
        const monto = leerMonto($('#v-monto', c).value);
        if (!(monto > 0)) return aviso('Escribe una cantidad, por ejemplo 150 o 85.50');
        if (cats.length && !cat) return aviso(m.tipo === 'salida' ? 'Elige en qué lo gastaste.' : 'Elige de dónde viene.');
        if (m.tipo === 'traspaso' && cta === dst) return aviso('Elige dos cuentas distintas.');
        if (m.tipo === 'retiro' && monto > ahorrado(m.meta) + (editando ? m0.monto : 0)) return aviso(`En esa meta solo tienes ${pesos(ahorrado(m.meta))}.`);
        const nuevo = { id: m.id || uid(), tipo: m.tipo, monto, cuenta: cta, nota: $('#v-nota', c).value.trim(), fecha: $('#v-fecha', c).value || hoyIso(), creado: m.creado || Date.now() };
        if (cats.length) nuevo.categoria = cat; if (m.tipo === 'traspaso') nuevo.destino = dst; if (m.meta) nuevo.meta = m.meta;
        if (editando) D.movs[D.movs.findIndex(x => x.id === m.id)] = nuevo; else D.movs.push(nuevo);
        guardar(); chispas(e.target); cerrarHoja();
        const s = saldo(cta); aviso(editando ? 'Cambios guardados.' : `Anotado. En ${nombreCuenta(cta)} quedan ${pesos(s)}.`);
        if (s < 0) setTimeout(() => aviso(`Ojo: ${nombreCuenta(cta)} quedó en negativo. Revisa el saldo inicial en Ajustes.`), 2800);
        setTimeout(() => ir(seccion, false), 320);
      };
      if (editando) $('#v-borrar', c).onclick = () => { const i = D.movs.findIndex(x => x.id === m.id), viejo = D.movs[i]; D.movs.splice(i, 1); guardar(); cerrarHoja(); ir(seccion, false);
        aviso('Movimiento borrado.', { texto: 'Deshacer', accion: () => { D.movs.splice(i, 0, viejo); guardar(); ir(seccion, false); } }); };
    });
  }
  function hojaMeta(m) {
    abrirHoja(`<h3>${m ? 'Editar meta' : 'Nueva meta'}</h3>
      <span class="etq">Para qué ahorras</span><input class="campo" id="g-nombre" maxlength="40" value="${esc(m ? m.nombre : '')}" placeholder="Ej. Camioneta">
      <span class="etq">Cuánto necesitas</span><input class="campo" id="g-obj" inputmode="decimal" value="${m ? m.objetivo : ''}" placeholder="$">
      <span class="etq">Para cuándo (opcional)</span><input class="campo" type="date" id="g-fecha" value="${m && m.fecha ? m.fecha : ''}" min="${hoyIso()}">
      <div class="acciones"><button class="btn" id="g-ok">${m ? 'Guardar' : 'Crear meta'}</button>${m ? '<button class="btn peligro" id="g-borrar">Borrar meta</button>' : ''}</div>`, c => {
      $('#g-ok', c).onclick = () => {
        const nombre = $('#g-nombre', c).value.trim(), obj = leerMonto($('#g-obj', c).value);
        if (!nombre) return aviso('Ponle nombre a la meta.'); if (!(obj > 0)) return aviso('Escribe cuánto necesitas.');
        if (m) Object.assign(m, { nombre, objetivo: obj, fecha: $('#g-fecha', c).value || null });
        else D.metas.push({ id: uid(), nombre, objetivo: obj, fecha: $('#g-fecha', c).value || null });
        guardar(); cerrarHoja(); setTimeout(() => ir('dinero', false), 300);
      };
      if (m) $('#g-borrar', c).onclick = () => {
        const a = ahorrado(m.id);
        if (a > 0) return aviso(`Primero saca los ${pesos(a)} que tiene apartados.`);
        D.metas = D.metas.filter(x => x !== m); D.movs = D.movs.filter(x => x.meta !== m.id); guardar(); cerrarHoja(); setTimeout(() => ir('dinero', false), 300);
      };
    });
  }

  // ---------- CUMPLEAÑOS ----------
  function vGente() {
    const prox = D.personas.map(p => ({ p, ...proximo(p) })).sort((a, b) => a.dias - b.dias || a.p.nombre.localeCompare(b.p.nombre));
    vista.innerHTML = `
      <div class="cab"><div><h1>Cumpleaños</h1><p>${D.personas.length ? `${D.personas.length} ${D.personas.length === 1 ? 'persona' : 'personas'}` : 'Ordenados por el que sigue'}</p></div><button class="btn-chico" id="nueva-p">Agregar</button></div>
      <section class="tarjeta">${prox.length ? prox.map(x => `<button class="persona ${x.dias === 0 ? 'hoy' : ''}" data-id="${x.p.id}">
          <span class="faltan"><b class="dot">${x.dias === 0 ? 'HOY' : x.dias}</b><small>${x.dias === 0 ? '' : x.dias === 1 ? 'día' : 'días'}</small></span>
          <span><span class="nombre">${esc(x.p.nombre)}</span><small>${x.fecha.getDate()} de ${MESES[x.fecha.getMonth()]}${x.cumple ? ` · cumple ${x.cumple}` : ''}${x.p.relacion ? ` · ${esc(x.p.relacion)}` : ''}</small>${x.p.ideas ? `<small>Regalo: ${esc(x.p.ideas)}</small>` : ''}</span><span class="tenue">›</span></button>`).join('')
        : '<p class="vacio">Agrega a tu familia y amigos. Aquí ves cuántos días faltan para cada cumpleaños, y en Hoy te aparece cuando se acerca.</p>'}</section>`;
    $('#nueva-p').onclick = () => hojaPersona();
    $$('.persona').forEach(b => b.onclick = () => hojaPersona(D.personas.find(p => p.id === b.dataset.id)));
    if (prox.some(x => x.dias === 0)) setTimeout(() => chispas($('.persona.hoy .faltan'), 20), 450);
  }
  function hojaPersona(p) {
    abrirHoja(`<h3>${p ? esc(p.nombre) : 'Nuevo cumpleaños'}</h3>
      <span class="etq">Nombre</span><input class="campo" id="p-nombre" maxlength="50" value="${esc(p ? p.nombre : '')}" placeholder="Ej. Mi abuela Catalina">
      <span class="etq">Día y mes</span><div class="dos" style="grid-template-columns:110px 1fr"><input class="campo" id="p-dia" inputmode="numeric" maxlength="2" value="${p ? p.dia : ''}" placeholder="Día">
        <select class="campo" id="p-mes">${MESES.map((m, i) => `<option value="${i + 1}" ${p && p.mes === i + 1 ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
      <span class="etq">Año en que nació (opcional, para saber cuántos cumple)</span><input class="campo" id="p-anio" inputmode="numeric" maxlength="4" value="${p && p.anio ? p.anio : ''}" placeholder="Ej. 1975">
      <span class="etq">Quién es (opcional)</span><input class="campo" id="p-rel" maxlength="40" value="${esc(p ? p.relacion || '' : '')}" placeholder="Ej. tía, compañero del salón">
      <span class="etq">Ideas de regalo (opcional)</span><textarea class="campo" id="p-ideas" rows="2" maxlength="200" placeholder="Lo que le gusta, su talla…">${esc(p ? p.ideas || '' : '')}</textarea>
      <div class="acciones"><button class="btn" id="p-ok">${p ? 'Guardar' : 'Agregar'}</button>${p ? '<button class="btn peligro" id="p-borrar">Borrar</button>' : ''}</div>`, c => {
      $('#p-ok', c).onclick = e => {
        const nombre = $('#p-nombre', c).value.trim(), dia = Number($('#p-dia', c).value), mes = Number($('#p-mes', c).value), anioTxt = $('#p-anio', c).value.trim(), anio = anioTxt ? Number(anioTxt) : null;
        if (!nombre) return aviso('Escribe el nombre.');
        const maxDia = new Date(2024, mes, 0).getDate(); // 2024 es bisiesto: febrero acepta 29
        if (!(dia >= 1 && dia <= maxDia)) return aviso(`${MESES[mes - 1]} tiene días del 1 al ${maxDia}.`);
        if (anio !== null && !(anio >= 1900 && anio <= hoyD().getFullYear())) return aviso('Revisa el año (o déjalo vacío).');
        const datos = { nombre, dia, mes, anio, relacion: $('#p-rel', c).value.trim(), ideas: $('#p-ideas', c).value.trim() };
        if (p) Object.assign(p, datos); else D.personas.push({ id: uid(), ...datos });
        guardar(); chispas(e.target); cerrarHoja(); setTimeout(() => ir('gente', false), 300);
      };
      if (p) $('#p-borrar', c).onclick = () => { const i = D.personas.indexOf(p); D.personas.splice(i, 1); guardar(); cerrarHoja(); ir('gente', false);
        aviso(`${p.nombre} borrado.`, { texto: 'Deshacer', accion: () => { D.personas.splice(i, 0, p); guardar(); ir('gente', false); } }); };
    });
  }

  // editar una lista simple (materias, categorías)
  function hojaLista(titulo, lista, alGuardar, despues) {
    let l = lista.slice();
    const pinta = c => { $('#l-items', c).innerHTML = l.map((x, i) => `<li><span>${esc(x)}</span><button data-q="${i}">Quitar</button></li>`).join(''); };
    abrirHoja(`<h3>${esc(titulo)}</h3><ul class="lista-edita" id="l-items"></ul>
      <div class="dos"><input class="campo" id="l-nuevo" maxlength="30" placeholder="Agregar…"><button class="btn-chico" id="l-mas">Agregar</button></div>
      <div class="acciones"><button class="btn" id="l-ok">Listo</button></div>`, c => {
      pinta(c);
      $('#l-items', c).onclick = e => { const b = e.target.closest('[data-q]'); if (!b) return; l.splice(Number(b.dataset.q), 1); pinta(c); };
      const agregar = () => { const v = $('#l-nuevo', c).value.trim(); if (!v) return; if (l.some(x => x.toLowerCase() === v.toLowerCase())) return aviso('Ya está en la lista.'); l.push(v); $('#l-nuevo', c).value = ''; pinta(c); };
      $('#l-mas', c).onclick = agregar; $('#l-nuevo', c).onkeydown = e => { if (e.key === 'Enter') agregar(); };
      $('#l-ok', c).onclick = () => { if (!l.length) return aviso('Deja al menos una.'); alGuardar(l); guardar(); cerrarHoja(); setTimeout(() => despues ? despues() : ir(seccion, false), 320); };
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
        <div class="ajuste"><div>Bloquear al salir<small>Si dejas la app más de ${a.bloqueoMin} min</small></div><button class="btn-chico" id="min">Cambiar</button></div>` : ''}
        <p class="tenue" style="font-size:14px;margin:10px 0 0">El candado evita que otra persona abra la app en tu celular. No cifra los datos.</p>
      </section>
      <section class="tarjeta"><h2>Prepa</h2>
        <div class="ajuste"><div>Link de Moodle<small>${a.moodle ? esc(a.moodle) : 'Sin poner'}</small></div><button class="btn-chico" id="moodle-ed">${a.moodle ? 'Cambiar' : 'Poner'}</button></div>
        <div class="ajuste"><div>Materias<small>${a.materias.length} materias</small></div><button class="btn-chico" id="mat-ed">Editar</button></div>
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
      <p class="tenue" style="text-align:center;font-size:13px">Punto · versión 1</p>`;
    $('#volver').onclick = () => ir('hoy');
    $('#pin').onclick = () => a.pin ? (a.pin = null, a.huella = null, guardar(), aviso('PIN quitado.'), ir('ajustes', false)) : ponerPin();
    if ($('#huella')) $('#huella').onclick = () => a.huella ? (a.huella = null, guardar(), ir('ajustes', false)) : activarHuella();
    if ($('#min')) $('#min').onclick = () => { const op = [0, 1, 5, 15], i = (op.indexOf(a.bloqueoMin) + 1) % op.length; a.bloqueoMin = op[i]; guardar(); ir('ajustes', false); aviso(op[i] ? `Se bloquea tras ${op[i]} min fuera de la app.` : 'Se bloquea apenas salgas.'); };
    $('#moodle-ed').onclick = () => { a.moodle = ''; abrirMoodle(); alCerrarHoja = () => ir('ajustes', false); };
    $('#mat-ed').onclick = () => hojaLista('Materias', a.materias, l => { a.materias = l; });
    $$('[data-cta]').forEach(b => b.onclick = () => hojaCuenta(D.cuentas.find(c => c.id === b.dataset.cta)));
    $('#resp').onclick = respaldar;
    $('#cargar').onchange = cargarRespaldo;
    $('#borrar-todo').onclick = () => abrirHoja(`<h3>¿Borrar todo?</h3><p class="tenue">Se borran tus tareas, movimientos, metas y cumpleaños de este celular. No se puede deshacer, salvo que tengas un respaldo.</p>
      <div class="acciones"><button class="btn peligro" id="si">Sí, borrar todo</button><button class="btn sec" data-cerrar>Cancelar</button></div>`, c => {
      $('#si', c).onclick = () => { D = VACIO(); guardar(); cerrarHoja(); aviso('Listo, la app quedó en blanco.'); ir('hoy'); };
    });
  }
  function hojaCuenta(c) {
    abrirHoja(`<h3>${esc(c.nombre)}</h3><span class="etq">Nombre</span><input class="campo" id="c-nombre" maxlength="30" value="${esc(c.nombre)}">
      <span class="etq">Con cuánto empezaste</span><input class="campo" id="c-ini" inputmode="decimal" value="${c.inicial || ''}" placeholder="$0">
      <p class="tenue" style="font-size:14px">Ahorita la app calcula ${pesos(saldo(c.id))} en esta cuenta.</p><div class="acciones"><button class="btn" id="c-ok">Guardar</button></div>`, k => {
      $('#c-ok', k).onclick = () => { const n = $('#c-nombre', k).value.trim(), v = $('#c-ini', k).value.trim() === '' ? 0 : leerMonto($('#c-ini', k).value);
        if (!n) return aviso('Ponle nombre.'); if (!(v >= 0)) return aviso('Revisa la cantidad.'); c.nombre = n; c.inicial = v; guardar(); cerrarHoja(); setTimeout(() => ir('ajustes', false), 300); };
    });
  }

  // ---------- respaldo ----------
  async function respaldar() {
    const nombre = `punto-respaldo-${hoyIso()}.json`, blob = new Blob([JSON.stringify(D, null, 1)], { type: 'application/json' });
    const archivo = new File([blob], nombre, { type: 'application/json' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [archivo] })) await navigator.share({ files: [archivo], title: 'Respaldo de Punto' });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
      D.ajustes.ultimoRespaldo = hoyIso(); guardar(); aviso('Respaldo listo. Guárdalo en Drive o mándatelo por WhatsApp.'); ir(seccion, false);
    } catch (e) { if (e.name !== 'AbortError') aviso('No se pudo guardar el respaldo.'); }
  }
  function cargarRespaldo(e) {
    const f = e.target.files[0]; if (!f) return;
    f.text().then(t => {
      const v = JSON.parse(t);
      if (!v || v.v !== 1 || !Array.isArray(v.tareas) || !Array.isArray(v.movs)) throw new Error('formato');
      abrirHoja(`<h3>¿Cargar este respaldo?</h3><p class="tenue">Trae ${v.tareas.length} tareas, ${v.movs.length} movimientos y ${(v.personas || []).length} cumpleaños. Lo que hay ahorita en la app se reemplaza.</p>
        <div class="acciones"><button class="btn" id="si">Cargar</button><button class="btn sec" data-cerrar>Cancelar</button></div>`, c => {
        $('#si', c).onclick = () => { const pin = D.ajustes.pin, huella = D.ajustes.huella; D = Object.assign(VACIO(), v, { ajustes: Object.assign(VACIO().ajustes, v.ajustes, { pin, huella }) }); guardar(); cerrarHoja(); aviso('Respaldo cargado.'); ir('hoy'); };
      });
    }).catch(() => aviso('Ese archivo no es un respaldo de Punto.')).finally(() => { e.target.value = ''; });
  }

  // ---------- candado ----------
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const deB64 = s => Uint8Array.from(atob(s), ch => ch.charCodeAt(0));
  async function hashPin(pin, sal) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
    return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: deB64(sal), iterations: 150000, hash: 'SHA-256' }, k, 256));
  }
  function tecladoPin(titulo, alTerminar) {
    const c = $('#candado'); let pin = '';
    c.innerHTML = `${matriz()}<h2>${esc(titulo)}</h2><div class="pin-puntos">${'<i></i>'.repeat(4)}</div>
      <div class="teclado">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}<button class="sin" data-h ${D.ajustes.huella && !titulo.includes('Nuevo') && !titulo.includes('Repite') ? '' : 'style="visibility:hidden"'} aria-label="Usar huella">◉</button><button data-n="0">0</button><button class="sin" data-b aria-label="Borrar">⌫</button></div>
      ${titulo.includes('Nuevo') || titulo.includes('Repite') ? '<button class="btn-chico" data-x>Cancelar</button>' : ''}`;
    c.hidden = false;
    const pinta = () => $$('.pin-puntos i', c).forEach((i, k) => i.classList.toggle('on', k < pin.length));
    c.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.x !== undefined) { c.hidden = true; return; }
      if (b.dataset.h !== undefined) { if (await usarHuella()) desbloquear(); return; }
      if (b.dataset.b !== undefined) pin = pin.slice(0, -1); else if (pin.length < 4) pin += b.dataset.n;
      pinta();
      if (pin.length === 4) { const ok = await alTerminar(pin); if (!ok) { const p = $('.pin-puntos', c); p.classList.add('mal'); setTimeout(() => { p.classList.remove('mal'); pin = ''; pinta(); }, 420); } }
    };
  }
  function ponerPin() {
    tecladoPin('Nuevo PIN', p1 => { tecladoPin('Repite el PIN', async p2 => {
      if (p1 !== p2) { aviso('No coinciden. Empieza otra vez.'); setTimeout(ponerPin, 500); return true; }
      const sal = b64(crypto.getRandomValues(new Uint8Array(16)));
      D.ajustes.pin = { sal, hash: await hashPin(p2, sal) }; guardar(); $('#candado').hidden = true; aviso('PIN puesto.'); ir('ajustes', false); return true;
    }); return true; });
  }
  let bloqueada = false;
  function bloquear() { if (!D.ajustes.pin) return; bloqueada = true; cerrarHoja(); tecladoPin('Escribe tu PIN', async p => { if (await hashPin(p, D.ajustes.pin.sal) === D.ajustes.pin.hash) { desbloquear(); return true; } return false; }); if (D.ajustes.huella) usarHuella().then(ok => ok && desbloquear()); }
  function desbloquear() { bloqueada = false; const c = $('#candado'); c.hidden = true; c.innerHTML = ''; ir(seccion); revisarAtajo(); }
  async function activarHuella() {
    try {
      if (!window.PublicKeyCredential || !(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())) return aviso('Este celular no permite usar la huella aquí.');
      const cred = await navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'Punto' }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'punto', displayName: 'Punto' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000 } });
      D.ajustes.huella = { id: b64(cred.rawId) }; guardar(); aviso('Listo, ya puedes desbloquear con tu huella.'); ir('ajustes', false);
    } catch (e) { aviso('No se activó la huella.'); }
  }
  async function usarHuella() {
    try {
      await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: deB64(D.ajustes.huella.id) }], userVerification: 'required', timeout: 60000 } });
      return true;
    } catch (e) { return false; }
  }
  let salio = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) salio = Date.now();
    else if (D.ajustes.pin && !bloqueada && salio && Date.now() - salio >= D.ajustes.bloqueoMin * 60000) bloquear();
  });

  // ---------- atajos del ícono (?nuevo=…) ----------
  function revisarAtajo() {
    const q = new URLSearchParams(location.search).get('nuevo'); if (!q) return;
    history.replaceState(null, '', location.pathname);
    if (q === 'tarea') { ir('tareas'); nuevo('tarea'); } else if (q === 'salida' || q === 'entrada') nuevo(q);
  }

  // ---------- versión nueva ----------
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').then(reg => {
      reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) aviso('Hay una versión nueva de Punto.', { texto: 'Actualizar', accion: () => w.postMessage('actualizar') });
      }); });
    }).catch(() => {});
    let recargado = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!recargado) { recargado = true; location.reload(); } });
  }

  // ---------- arranque ----------
  cargar().then(() => {
    if (D.ajustes.pin) bloquear(); else { ir('hoy'); revisarAtajo(); }
  });
  window.PUNTO = { get datos() { return D; } }; // para revisar desde la consola
})();
