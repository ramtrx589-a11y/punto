  // ---------- TAREAS ----------
  let tMateria = null, tTipo = 'tarea', tFecha = null, tTexto = '', tLista = 'prepa';
  // pestañas de la escuela: tareas de la prepa, pendientes personales, horario de clases y calificaciones
  const PESTANAS = [['prepa', 'Prepa'], ['personal', 'Personal'], ['horario', 'Horario'], ['calif', 'Calificaciones']];
  const segmento = () => { const n = D.pendientes.filter(x => !x.hecha).length;
    return `<div class="pastillas desliza segmento-pills" id="t-lista" role="tablist">${PESTANAS.map(([v, t]) => `<button class="pastilla ${tLista === v ? 'sel' : ''}" role="tab" data-v="${v}" aria-selected="${tLista === v}">${t}${v === 'personal' && n ? ` · ${n}` : ''}</button>`).join('')}</div>`; };
  function conectarSegmento() { $('#t-lista').onclick = e => { const b = e.target.closest('[data-v]'); if (!b || b.dataset.v === tLista) return; vibra(5);
    const orden = PESTANAS.map(x => x[0]), dir = orden.indexOf(b.dataset.v) > orden.indexOf(tLista) ? 'der' : 'izq'; tLista = b.dataset.v; ir('tareas', true, dir); }; }
  function vTareas() {
    if (tLista === 'personal') return vPersonal();
    if (tLista === 'horario') return vHorario();
    if (tLista === 'calif') return vCalif();
    const h = hoyD(), hoyS = iso(h), pend = D.tareas.filter(t => !t.hecha).sort((a, b) => cmp(a.fecha, b.fecha) || a.creada - b.creada);
    const nHechas = D.tareas.filter(t => t.hecha).length, hechas = D.tareas.filter(t => t.hecha).sort((a, b) => cmp(b.hechaEn || '', a.hechaEn || '')).slice(0, 15);
    const lunes = masDias(h, -((h.getDay() + 6) % 7)), semana = Array.from({ length: 7 }, (_, i) => masDias(lunes, i));
    const tareasSemana = pend.filter(t => t.fecha >= iso(semana[0]) && t.fecha <= iso(semana[6]));
    const n = pend.length, primera = pend[0], todasSemana = D.tareas.filter(t => t.fecha >= iso(semana[0]) && t.fecha <= iso(semana[6])), deSemana = todasSemana.length, hechasSemana = todasSemana.filter(t => t.hecha).length;
    if (!D.ajustes.materias.includes(tMateria)) tMateria = null;
    if (!tMateria) { const sug = materiaSugerida(); if (sug && D.ajustes.materias.includes(sug)) tMateria = sug; } // la clase de ahorita (o la que acaba de terminar)
    const racha = rachaATiempo();
    if (!tFecha || tFecha < hoyS) tFecha = hoyS;
    const fechas = Array.from({ length: 8 }, (_, i) => masDias(h, i)), enLista = fechas.some(d => iso(d) === tFecha);
    const grupos = {}; pend.forEach(t => { (grupos[t.fecha] = grupos[t.fecha] || []).push(t); });
    vista.innerHTML = `
      ${escena('tareas', { titulo: 'Tareas prepa', sub: larga(h), botones: '<button class="btn-chico" id="moodle">Moodle</button>', que: 'Recorrer tus tareas', ...lugarTareas(pend, hoyS), nota: n ? `Cada estrella es una tarea. La más baja es la que sigue${pend.some(t => t.tipo === 'examen') ? ' y las rojas son exámenes' : ''}.` : 'Cielo despejado: no tienes nada pendiente.' })}
      ${segmento()}
      <div class="estado"><div><b>${n ? `${n} ${n === 1 ? 'pendiente' : 'pendientes'}` : 'Todo entregado'}</b><span>${n ? `La más cercana: ${cuando(primera.fecha)}` : 'Nada pendiente'}</span>${deSemana ? `<span class="avance-sem">Esta semana: ${hechasSemana} de ${deSemana} ${deSemana === 1 ? 'entregada' : 'entregadas'}</span>` : ''}${racha >= 2 ? `<span class="racha"><i></i>${racha} entregas seguidas a tiempo</span>` : ''}</div></div>
      ${tarjetaEstudio()}
      <section class="tarjeta"><h2>Esta semana <span>${tareasSemana.length ? `${tareasSemana.length} ${tareasSemana.length === 1 ? 'tarea' : 'tareas'}` : 'Sin tareas'}</span></h2>
        <div class="semana">${'LMMJVSD'.split('').map(l => `<span class="ld" aria-hidden="true">${l}</span>`).join('')}
        ${semana.map(d => { const f = iso(d), ts = pend.filter(t => t.fecha === f), cls = f < hoyS ? 'pasado' : f === hoyS ? 'hoy' : 'futuro';
          return `<span class="d ${cls} ${ts.length ? 'con' : ''} ${ts.some(t => t.tipo === 'examen') ? 'examen' : ''}" ${ts.length ? `aria-label="${d.getDate()}: ${ts.length} pendientes"` : ''}>${d.getDate()}</span>`; }).join('')}</div>
        <button class="btn-chico a-semana" id="ver-semana">Ver mi semana en puntos</button>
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
        <span class="etq">Fotos (opcional)</span>${campoFotos(tFotos)}
        <div class="acciones"><button class="btn" id="t-anotar">Anotar ${tTipo}</button></div>
      </section>
      <section class="tarjeta" id="lista-pend"><h2>Pendientes <button id="traer-moodle">Traer de Moodle</button></h2>
        ${n ? Object.entries(grupos).map(([f, ts]) => { const dd = difDias(hoyS, f); return `<p class="grupo-t ${dd <= 1 ? 'rojo' : ''}">${dd < 0 ? `Se pasó la fecha (${cuando(f)})` : dd === 0 ? 'Vence hoy' : dd === 1 ? 'Mañana' : larga(deIso(f))}</p>${ts.map(filaTarea).join('')}`; }).join('')
          : vacioGlifo('tareas', 'No tienes nada pendiente. Cuando anotes algo aparece aquí.')}
      </section>
      ${hechas.length ? `<section class="tarjeta"><details><summary class="tenue" style="cursor:pointer">Entregadas (${nHechas})</summary><div style="margin-top:10px">${hechas.map(filaTarea).join('')}</div></details></section>` : ''}`;
    $('#moodle').onclick = abrirMoodle; $('#traer-moodle').onclick = hojaTraer; $('#ver-semana').onclick = hojaSemana; conectarFotos($('.fotos', vista), tFotos); conectarSegmento(); conectarEstudio();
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
      const id = uid(); D.tareas.push({ id, materia: tMateria, texto, tipo: tTipo, fecha: tFecha, hecha: false, creada: Date.now(), ...(tFotos.length && { fotos: tFotos.splice(0) }) });
      guardar(); marcarRecien(id); vibra(12); chispas(e.target); aviso(`Anotada para ${cuando(tFecha)}.`);
      tMateria = null; tTipo = 'tarea'; tTexto = ''; $('#t-texto').blur();
      setTimeout(() => enSeccion('tareas', () => reacomodar(refrescar)), 250);
    };
    conectarTareas();
  }
  // hasta: para la semana pasada, la racha que llevabas al terminar
  function rachaATiempo(hasta) {
    const hechas = D.tareas.filter(t => t.hecha && t.hechaEn && (!hasta || t.hechaEn <= hasta)).sort((a, b) => cmp(b.hechaEn, a.hechaEn) || b.creada - a.creada); let n = 0;
    for (const t of hechas) { if (t.hechaEn <= t.fecha) n++; else break; }
    return n;
  }
  const filaTarea = t => `<div class="tarea ${t.hecha ? 'hecha' : ''}${esRecien(t.id)}" data-id="${t.id}"><button class="palomita ${t.hecha ? 'on' : ''}" aria-label="${t.hecha ? 'Marcar como pendiente' : 'Marcar como entregada'}" aria-pressed="${t.hecha}">${PALOMITA}</button>
    <div><span class="materia">${esc(t.materia)}${t.tipo === 'examen' ? '<span class="marca-examen">examen</span>' : ''}</span><p>${esc(t.texto)}</p>${txtAlarma(t)}${filaFotos(t)}</div><button class="mas-op" aria-label="Opciones">⋯</button></div>`;
  function conectarTareas() {
    if ($('.fotos-fila', vista)) pintarMinis(vista);
    vista.onclick = e => {
      const fila = e.target.closest('.tarea'); if (!fila) return;
      const t = D.tareas.find(x => x.id === fila.dataset.id); if (!t) return;
      const b = e.target.closest('.palomita'), foto = e.target.closest('[data-foto]');
      if (foto) return abrirVisor(t.fotos, foto.dataset.foto, foto, () => { guardar(); enSeccion('tareas', refrescar); }, t.materia);
      if (b) {
        if (b.disabled) return; b.disabled = true;
        t.hecha = !t.hecha; t.hechaEn = t.hecha ? hoyIso() : null; guardar();
        b.classList.toggle('on', t.hecha);
        if (t.hecha) {
          vibra([10, 30, 16]); chispas(b, 16);
          setTimeout(() => fila.classList.add('sale'), 380); setTimeout(() => enSeccion('tareas', () => reacomodar(refrescar)), 720);
          aviso('¡Entregada!', { texto: 'Deshacer', accion: () => { t.hecha = false; t.hechaEn = null; guardar(); refrescar(); } });
        } else { vibra(6); setTimeout(() => enSeccion('tareas', refrescar), 200); }
      } else if (e.target.closest('.mas-op')) hojaTarea(t);
    };
  }
  function hojaTarea(t) {
    abrirHoja(`<h3>${esc(t.materia)}</h3><p class="tenue" style="margin:0 0 14px">${t.tipo === 'examen' ? 'Examen' : 'Tarea'} para ${cuando(t.fecha)}</p>
      <span class="etq" id="e-texto-q">Qué hay que hacer</span><textarea class="campo" id="e-texto" aria-labelledby="e-texto-q" rows="3" maxlength="300">${esc(t.texto)}</textarea>
      <span class="etq" id="e-fecha-q">Fecha de entrega</span><input class="campo" type="date" id="e-fecha" aria-labelledby="e-fecha-q" value="${t.fecha}">
      ${campoAlarma(t)}
      <span class="etq">Fotos</span>${campoFotos(t.fotos || [])}
      <div class="acciones"><button class="btn" id="e-guardar">Guardar cambios</button><button class="btn sec" id="e-cal">Agregar a Google Calendar</button><button class="btn peligro" id="e-borrar">Borrar</button></div>`, c => {
      const fotos = (t.fotos || []).slice(); // se guardan en cuanto las tomas: la cámara puede cerrar Punto
      conectarFotos($('.fotos', c), fotos, () => { t.fotos = fotos.slice(); guardar(); enSeccion('tareas', refrescar); }, t.materia);
      const rapidas = conectarAlarma(c, () => $('#e-fecha', c).value); if (rapidas) $('#e-fecha', c).onchange = rapidas;
      $('#e-cal', c).onclick = () => abrirCalendario({ titulo: `${t.tipo === 'examen' ? 'Examen' : 'Entregar'}: ${t.materia}`, fecha: t.fecha, detalles: t.texto });
      $('#e-guardar', c).onclick = () => { const tx = $('#e-texto', c).value.trim(), f = $('#e-fecha', c).value; if (!tx || !f) return error('Falta el texto o la fecha.'); if (!ponerAlarma(c, t)) return; t.texto = tx; t.fecha = f; guardar(); vibra(10); cerrarHoja(); refrescar(); };
      $('#e-borrar', c).onclick = () => { const i = D.tareas.indexOf(t); if (i < 0) return; D.tareas.splice(i, 1); guardar(); cerrarHoja(); refrescar();
        aviso('Tarea borrada.', { texto: 'Deshacer', accion: () => { D.tareas.splice(Math.min(i, D.tareas.length), 0, t); guardar(); refrescar(); } }); };
    });
  }
