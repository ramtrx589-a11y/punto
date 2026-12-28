  // ---------- COPIAS AUTOMÁTICAS (puntos de regreso) ----------
  // Una al día y otra antes de cualquier cosa que reemplace todo (cargar un respaldo, borrar todo, regresar a una copia).
  // Viven en su propia base ("punto-copias"), aparte de tus datos: si algo falla aquí no los toca, y una versión anterior
  // de Punto sigue abriendo los suyos igual. No sustituyen al respaldo en archivo: si pierdes el celular, se van con él.
  const COPIAS_DIARIAS = 14, COPIAS_ANTES = 6;
  const MOTIVOS = { diaria: 'Copia del día', cargar: 'Antes de cargar un respaldo', borrar: 'Antes de borrar todo', regresar: 'Antes de regresar a otra copia' };
  let bdCopiasP = null, diaCopiado = null;
  const bdCopias = () => bdCopiasP || (bdCopiasP = new Promise(ok => {
    try {
      const r = indexedDB.open('punto-copias', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('copias', { keyPath: 'id' });
      r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null);
    } catch (e) { ok(null); }
  }));
  const LISTAS = ['tareas', 'movs', 'metas', 'personas', 'deudas', 'pendientes', 'horario', 'calificaciones', 'fijos', 'estudio'];
  const hayAlgo = d => LISTAS.some(k => Array.isArray(d[k]) && d[k].length) || (d.cuentas || []).some(c => num(c.inicial) !== 0);
  // las más nuevas primero
  const listarCopias = () => bdCopias().then(b => (!b ? [] : new Promise(ok => {
    try { const q = b.transaction('copias').objectStore('copias').getAll(); q.onsuccess = () => ok(q.result.sort((x, y) => y.t - x.t)); q.onerror = () => ok([]); } catch (e) { ok([]); }
  })));
  const enCopias = hacer => bdCopias().then(b => new Promise(ok => {
    if (!b) return ok(false);
    try { const t = b.transaction('copias', 'readwrite'); hacer(t.objectStore('copias')); t.oncomplete = () => ok(true); t.onerror = t.onabort = () => ok(false); } catch (e) { ok(false); }
  }));
  // Devuelve true si la copia quedó guardada (o si no había nada que copiar). Una app vacía no se copia: así nunca
  // empuja hacia afuera a las copias buenas. La del día guarda cómo estaba todo al abrir Punto por primera vez ese día.
  async function hacerCopia(motivo) {
    if (!hayAlgo(D)) return true;
    const dia = hoyIso(), copia = { id: motivo === 'diaria' ? `dia-${dia}` : `antes-${uid()}`, t: Date.now(), dia, motivo, datosT: D.t, datos: JSON.parse(JSON.stringify(D)) };
    const todas = await listarCopias();
    if (motivo === 'diaria' && todas.some(c => c.id === copia.id)) return true;
    if (!(await enCopias(s => s.put(copia)))) return false;
    const sobran = [...todas.filter(c => c.motivo === 'diaria').slice(COPIAS_DIARIAS - (motivo === 'diaria' ? 1 : 0)), ...todas.filter(c => c.motivo !== 'diaria').slice(COPIAS_ANTES - (motivo === 'diaria' ? 0 : 1))];
    if (sobran.length) await enCopias(s => sobran.forEach(c => s.delete(c.id)));
    return true;
  }
  function copiaDiaria() { const d = hoyIso(); if (diaCopiado === d) return; diaCopiado = d; hacerCopia('diaria').then(ok => { if (!ok) diaCopiado = null; }); }
  // antes de reemplazar todo: primero la copia; si no se pudo, se pregunta en vez de seguir a ciegas
  async function conCopia(motivo, hacer) {
    if (await hacerCopia(motivo)) return hacer();
    abrirHoja(`<h3>No se pudo guardar la copia</h3><p class="tenue">Tu celular no dejó guardar la copia de seguridad (tal vez ya no hay espacio). Si sigues, lo que hay ahorita en Punto se pierde.</p>
      <div class="acciones"><button class="btn" data-cerrar>Mejor no</button><button class="btn peligro" id="sin-copia">Seguir sin copia</button></div>`, c => { $('#sin-copia', c).onclick = hacer; });
  }
  // pone otros datos en lugar de los de ahora (respaldo o copia); el candado que tienes puesto se queda como está
  function reemplazarDatos(v) {
    const { pin, huella } = D.ajustes; D = normalizar(JSON.parse(JSON.stringify(v))); Object.assign(D.ajustes, { pin, huella });
    guardar(); tMateria = null; tTexto = ''; tFotos.length = 0; peTexto = ''; mesVer = null; aplicarLetra();
  }
  const cuandoCopia = c => `${c.dia === hoyIso() ? 'Hoy' : c.dia === iso(masDias(hoyD(), -1)) ? 'Ayer' : larga(deIso(c.dia))}, ${horaDe(c.t)}`;
  const queTrae = d => [['tareas', 'tarea', 'tareas'], ['movs', 'movimiento', 'movimientos'], ['deudas', 'deuda', 'deudas'], ['pendientes', 'pendiente', 'pendientes'], ['personas', 'cumpleaños', 'cumpleaños'], ['calificaciones', 'calificación', 'calificaciones']]
    .map(([k, uno, varios]) => { const n = (d[k] || []).length; return n ? `${n} ${n === 1 ? uno : varios}` : ''; }).filter(Boolean).join(' · ') || 'Sin datos';

  // tira de 14 días en Ajustes: un punto prendido por cada día con copia
  function tarjetaCopias() {
    return `<section class="tarjeta" id="copias"><h2>Copias automáticas <button id="ver-copias">Ver copias</button></h2>
      <div class="copias-tira" id="copias-tira" aria-hidden="true">${'<i></i>'.repeat(COPIAS_DIARIAS)}</div>
      <p class="tenue" id="copias-txt" style="margin:12px 0 0">Punto guarda una copia al día y otra antes de reemplazar o borrar todo.</p></section>`;
  }
  async function pintarCopias() {
    const l = await listarCopias(), tira = $('#copias-tira'), txt = $('#copias-txt'); if (!tira || !txt) return;
    const dias = new Set(l.map(c => c.dia)), h = hoyD();
    $$('i', tira).forEach((x, i) => { const f = iso(masDias(h, i - COPIAS_DIARIAS + 1)); x.style.setProperty('--k', i); x.className = (dias.has(f) ? 'on' : '') + (f === hoyIso() ? ' hoy' : ''); });
    txt.textContent = l.length ? `${l.length} ${l.length === 1 ? 'copia guardada' : 'copias guardadas'} en este celular. La última: ${cuandoCopia(l[0]).toLowerCase()}. Si pierdes el celular se van con él: sigue guardando tu respaldo en archivo.`
      : 'Todavía no hay copias. La primera se guarda sola cuando tengas algo anotado.';
  }
  async function hojaCopias() {
    const l = await listarCopias();
    abrirHoja(`<h3>Copias automáticas</h3><p class="tenue">Elige una para que Punto quede como estaba en ese momento. Antes guardo una copia de cómo está ahorita.</p>
      ${l.length ? `<div class="copias-lista">${l.map((c, i) => `<button class="copia" data-i="${i}"><span><b>${cuandoCopia(c)}</b><small>${MOTIVOS[c.motivo] || MOTIVOS.diaria}</small><small>${queTrae(c.datos)}</small></span><span class="tenue" aria-hidden="true">›</span></button>`).join('')}</div>`
        : '<p class="vacio">Todavía no hay copias. La primera se guarda sola cuando tengas algo anotado.</p>'}`, k => {
      $$('.copia', k).forEach(b => b.onclick = () => { const c = l[Number(b.dataset.i)]; cerrarHoja(); setTimeout(() => hojaRegresar(c), 340); });
    });
  }
  function hojaRegresar(c) {
    abrirHoja(`<h3>¿Regresar a esta copia?</h3><p class="tenue">${cuandoCopia(c)}</p>
      <div class="antes-despues"><div><span>Ahorita</span><b>${queTrae(D)}</b></div><i aria-hidden="true"></i><div><span>Quedaría</span><b>${queTrae(c.datos)}</b></div></div>
      <div class="acciones"><button class="btn" id="si">Regresar a esta copia</button><button class="btn sec" data-cerrar>Cancelar</button></div>`, k => {
      $('#si', k).onclick = e => { e.target.disabled = true; conCopia('regresar', () => {
        // un rato de estudio que corría cuando se hizo la copia no se revive (se anotaría tiempo que no estudiaste)
        const antes = D; reemplazarDatos({ ...c.datos, ajustes: { ...c.datos.ajustes, temporizador: null } }); cerrarHoja(); ir('hoy');
        aviso('Listo, Punto quedó como en esa copia.', { texto: 'Deshacer', accion: () => { reemplazarDatos(antes); refrescar(); } });
      }); };
    });
  }
