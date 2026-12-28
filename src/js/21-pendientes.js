  // ---------- PENDIENTES PERSONALES ----------
  let peFecha = null, peTexto = '';
  const ordenPend = (a, b) => (a.fecha && b.fecha ? cmp(a.fecha, b.fecha) : a.fecha ? -1 : b.fecha ? 1 : 0) || a.creada - b.creada;
  function vPersonal() {
    const h = hoyD(), hoyS = iso(h), pend = D.pendientes.filter(x => !x.hecha).sort(ordenPend);
    const hechos = D.pendientes.filter(x => x.hecha).sort((a, b) => cmp(b.hechaEn || '', a.hechaEn || '')), n = pend.length;
    if (peFecha && peFecha < hoyS) peFecha = null;
    const opciones = [['', 'Sin fecha'], [hoyS, 'Hoy'], [iso(masDias(h, 1)), 'Mañana']], enLista = opciones.some(o => o[0] === (peFecha || ''));
    vista.innerHTML = `
      ${escena('pueblo', { titulo: 'Pendientes', sub: 'Lo que no es de la prepa', que: 'Recorrer tus pendientes', ...lugarPueblo(pend, hechos), nota: D.pendientes.length ? 'Cada casa de la base es un pendiente. Al terminarlo se le prende la luz.' : 'Aquí cada pendiente será una casa de tu base lunar.' })}
      ${segmento()}
      <div class="estado"><div><b>${n ? `${n} ${n === 1 ? 'pendiente' : 'pendientes'}` : 'Nada pendiente'}</b><span>${n ? (pend[0].fecha ? `El más cercano: ${cuando(pend[0].fecha)}` : 'Ninguno tiene fecha') : 'Anota lo que tengas que hacer o comprar'}</span></div></div>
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
      const id = uid(); D.pendientes.push({ id, texto, fecha: peFecha, hecha: false, hechaEn: null, creada: Date.now() });
      guardar(); marcarRecien(id); vibra(12); chispas(e.target); aviso(peFecha ? `Anotado para ${cuando(peFecha)}.` : 'Anotado.');
      peTexto = ''; $('#pe-texto').blur(); setTimeout(() => enSeccion('tareas', () => reacomodar(refrescar)), 250);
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
        if (x.hecha) { vibra([10, 30, 16]); chispas(b, 16); setTimeout(() => fila.classList.add('sale'), 380); setTimeout(() => enSeccion('tareas', () => reacomodar(refrescar)), 720);
          aviso('¡Hecho!', { texto: 'Deshacer', accion: () => { x.hecha = false; x.hechaEn = null; guardar(); refrescar(); } }); }
        else { vibra(6); setTimeout(() => enSeccion('tareas', refrescar), 200); }
      } else if (e.target.closest('.mas-op')) hojaPend(x);
    };
  }
  const filaPend = x => `<div class="tarea ${x.hecha ? 'hecha' : ''}${esRecien(x.id)}" data-pid="${x.id}"><button class="palomita ${x.hecha ? 'on' : ''}" aria-label="${x.hecha ? 'Marcar como pendiente' : 'Marcar como hecho'}" aria-pressed="${x.hecha}">${PALOMITA}</button>
    <div><p style="margin:0">${esc(x.texto)}</p>${x.fecha ? `<span class="materia ${!x.hecha && x.fecha < hoyIso() ? 'rojo' : ''}">${x.fecha < hoyIso() && !x.hecha ? `Se pasó: ${cuando(x.fecha)}` : cuando(x.fecha)}</span>` : ''}${txtAlarma(x)}</div><button class="mas-op" aria-label="Opciones">⋯</button></div>`;
  function hojaPend(x) {
    abrirHoja(`<h3>Pendiente</h3><span class="etq">Qué tienes que hacer</span><textarea class="campo" id="pe-e-texto" rows="2" maxlength="200">${esc(x.texto)}</textarea>
      <span class="etq">Para cuándo (opcional)</span><input class="campo" type="date" id="pe-e-fecha" value="${x.fecha || ''}">
      ${campoAlarma(x)}
      <div class="acciones"><button class="btn" id="pe-e-ok">Guardar cambios</button><button class="btn peligro" id="pe-e-borrar">Borrar</button></div>`, c => {
      const rapidas = conectarAlarma(c, () => $('#pe-e-fecha', c).value); if (rapidas) $('#pe-e-fecha', c).onchange = rapidas;
      $('#pe-e-ok', c).onclick = () => { const t = $('#pe-e-texto', c).value.trim(); if (!t) return error('Escribe qué tienes que hacer.'); if (!ponerAlarma(c, x)) return; x.texto = t; x.fecha = $('#pe-e-fecha', c).value || null; guardar(); vibra(10); cerrarHoja(); refrescar(); };
      $('#pe-e-borrar', c).onclick = () => { const i = D.pendientes.indexOf(x); if (i < 0) return; D.pendientes.splice(i, 1); guardar(); cerrarHoja(); refrescar();
        aviso('Pendiente borrado.', { texto: 'Deshacer', accion: () => { D.pendientes.splice(Math.min(i, D.pendientes.length), 0, x); guardar(); refrescar(); } }); };
    });
  }

  function abrirMoodle() { if (D.ajustes.moodle) abrirFuera(D.ajustes.moodle); else hojaMoodle(false); }
  function hojaMoodle(desdeAjustes) {
    abrirHoja(`<h3>Link de Moodle</h3><p class="tenue">El botón Moodle de Tareas abre este link.</p>
      <input class="campo" id="m-url" type="url" inputmode="url" value="${esc(D.ajustes.moodle || '')}" placeholder="https://…" autocomplete="off" aria-label="Link de Moodle">
      <div class="acciones"><button class="btn" id="m-ok">${desdeAjustes ? 'Guardar' : 'Guardar y abrir'}</button></div>`, c => {
      $('#m-ok', c).onclick = () => {
        const u = $('#m-url', c).value.trim();
        if (!/^https?:\/\/[^\s/]+\.[^\s]+$/.test(u)) return error('Ese link no parece válido. Debe empezar con https://');
        D.ajustes.moodle = u; guardar(); cerrarHoja();
        if (desdeAjustes) { aviso('Link guardado.'); refrescar(); } else abrirFuera(u);
      };
    });
  }
