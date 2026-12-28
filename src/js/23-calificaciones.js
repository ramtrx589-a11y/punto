  // ---------- CALIFICACIONES ----------
  const fmtCalif = v => String(Math.round(v * 10) / 10);
  // promedio de una materia: si todas tienen porcentaje se pondera; si no, promedio simple
  function promedioDe(lista) {
    if (!lista.length) return null;
    if (lista.every(x => x.peso > 0)) { const p = lista.reduce((s, x) => s + x.peso, 0); return lista.reduce((s, x) => s + x.valor * x.peso, 0) / p; }
    return lista.reduce((s, x) => s + x.valor, 0) / lista.length;
  }
  function resumenCalif() {
    const por = new Map();
    D.calificaciones.forEach(x => { if (!por.has(x.materia)) por.set(x.materia, []); por.get(x.materia).push(x); });
    const materias = [...por.entries()].map(([materia, lista]) => ({ materia, lista, prom: promedioDe(lista), ponderado: lista.every(x => x.peso > 0) }))
      .sort((a, b) => cmp(a.materia.toLowerCase(), b.materia.toLowerCase()));
    return { materias, general: materias.length ? materias.reduce((s, x) => s + x.prom, 0) / materias.length : null };
  }
  function vCalif() {
    const { materias, general } = resumenCalif(), escala = D.ajustes.escala, apr = D.ajustes.aprobatoria, bajo = materias.filter(x => x.prom < apr);
    const ancho = v => `${Math.min(100, (100 * v) / escala).toFixed(1)}%`;
    vista.innerHTML = `
      ${escena('montes', { titulo: 'Calificaciones', sub: `Del 0 al ${escala} · pasas con ${fmtCalif(apr)}`, botones: '<button class="btn-chico" id="cal-nueva">Anotar</button>', que: 'Recorrer tus materias', ...lugarMontes(materias, escala, apr), nota: materias.length ? `Cada montaña es una materia. La nieve empieza en ${fmtCalif(apr)}, donde pasas.` : 'Aquí cada materia será una montaña.' })}
      ${segmento()}
      ${general != null ? `<section class="tarjeta promedio">${anillo(general / escala, '')}
        <div><span class="tenue">Promedio general</span><b class="dot promedio-num ${general < apr ? 'rojo' : ''}" data-cuenta="${general}" data-fmt="calif" data-clave="prom">${fmtCalif(general)}</b>
        <small class="tenue">${materias.length} ${materias.length === 1 ? 'materia' : 'materias'}${bajo.length ? ` · <span class="rojo">${bajo.length} abajo de ${fmtCalif(apr)}</span>` : ' · todas aprobadas'}</small></div></section>` : ''}
      <section class="tarjeta"><h2>Por materia</h2>
        ${materias.length ? materias.map(x => `<button class="materia-calif" data-m="${esc(x.materia)}"><span><b>${esc(x.materia)}</b><small>${x.lista.length} ${x.lista.length === 1 ? 'calificación' : 'calificaciones'}${x.ponderado ? ' · con porcentajes' : ''}</small>${x.prom < apr ? `<small class="pista">${mayus(pistaPasar(x.materia, x.lista) || 'ya está calificado todo')}</small>` : ''}</span>
            <span class="dot calif-num ${x.prom < apr ? 'rojo' : ''}">${fmtCalif(x.prom)}</span>
            <span class="barrita ${x.prom < apr ? 'r' : ''}"><i data-ancho="${ancho(x.prom)}"${animar ? '' : ` style="width:${ancho(x.prom)}"`}></i></span></button>`).join('')
          : vacioGlifo('calif', 'Anota las calificaciones de tus exámenes, tareas y parciales para ver tu promedio por materia y el general.')}
      </section>`;
    conectarSegmento();
    $('#cal-nueva').onclick = () => hojaCalif(null, materiaSugerida());
    $$('.materia-calif').forEach(b => b.onclick = () => hojaMateriaCalif(b.dataset.m));
  }
  function hojaMateriaCalif(materia) {
    const lista = D.calificaciones.filter(x => x.materia === materia).sort((a, b) => cmp(a.fecha || '', b.fecha || '')), prom = promedioDe(lista), apr = D.ajustes.aprobatoria;
    if (!lista.length) return;
    abrirHoja(`<h3>${esc(materia)}</h3><div class="dot deuda-falta ${prom < apr ? 'rojo' : ''}">${fmtCalif(prom)}</div>
      <p class="tenue" style="margin:4px 0 12px">${lista.every(x => x.peso > 0) ? `Promedio con porcentajes (suman ${fmtCalif(lista.reduce((s, x) => s + x.peso, 0))}%)` : 'Promedio de todas'}</p>
      <ul class="lista-edita">${lista.map(x => `<li><button class="fila-calif" data-id="${x.id}"><span>${esc(x.nombre || 'Calificación')}<small>${x.fecha ? cuando(x.fecha) : ''}${x.peso ? ` · ${fmtCalif(x.peso)}%` : ''}</small></span><b class="${x.valor < apr ? 'rojo' : ''}">${fmtCalif(x.valor)}</b></button></li>`).join('')}</ul>
      ${seccionNecesito(materia, lista)}
      <div class="acciones"><button class="btn" id="mc-nueva">Anotar en ${esc(materia)}</button></div>`, c => {
      conectarNecesito(c, materia, lista);
      $('#mc-nueva', c).onclick = () => { cerrarHoja(); setTimeout(() => hojaCalif(null, materia), 340); };
      $$('.fila-calif', c).forEach(b => b.onclick = () => { const x = D.calificaciones.find(y => y.id === b.dataset.id); if (x) { cerrarHoja(); setTimeout(() => hojaCalif(x), 340); } });
    });
  }
  function hojaCalif(x, materia0) {
    const editando = !!x, escala = D.ajustes.escala; let mat = x ? x.materia : D.ajustes.materias.includes(materia0) ? materia0 : null;
    abrirHoja(`<h3>${editando ? 'Editar calificación' : 'Anotar calificación'}</h3>
      <span class="etq">Materia</span><div class="pastillas" id="k-mat">${D.ajustes.materias.map(m => `<button class="pastilla ${m === mat ? 'sel' : ''}" data-v="${esc(m)}">${esc(m)}</button>`).join('')}</div>
      <span class="etq">De qué es</span><input class="campo" id="k-nombre" maxlength="40" value="${esc(x ? x.nombre : '')}" placeholder="Ej. Primer parcial" autocomplete="off">
      <span class="etq">Calificación (0 a ${escala})</span><input class="campo monto" id="k-valor" inputmode="decimal" value="${x ? x.valor : ''}" placeholder="0" aria-label="Calificación" autocomplete="off">
      <div class="dos" style="grid-template-columns:1fr 1fr"><div><span class="etq">Vale (%, opcional)</span><input class="campo" id="k-peso" inputmode="decimal" value="${x && x.peso ? x.peso : ''}" placeholder="Ej. 30"></div>
        <div><span class="etq">Fecha</span><input class="campo" type="date" id="k-fecha" value="${x && x.fecha ? x.fecha : hoyIso()}" max="${hoyIso()}"></div></div>
      <p class="tenue" style="font-size:14px;margin:10px 0 0">Si pones el porcentaje a todas las de una materia, el promedio se calcula con esos porcentajes.</p>
      <div class="acciones"><button class="btn" id="k-ok">${editando ? 'Guardar' : 'Anotar'}</button>${editando ? '<button class="btn peligro" id="k-borrar">Borrar</button>' : ''}</div>`, c => {
      pastillas($('#k-mat', c), v => { mat = v; });
      if (!editando) setTimeout(() => { const i = $(mat ? '#k-nombre' : '#k-valor', c); if (i && hojaAbierta && mat) i.focus(); }, 420);
      $('#k-ok', c).onclick = e => {
        const valor = leerMonto($('#k-valor', c).value), pesoTxt = $('#k-peso', c).value.trim().replace('%', ''), peso = pesoTxt ? leerMonto(pesoTxt) : null, fecha = $('#k-fecha', c).value || hoyIso();
        if (!mat) return error('Elige la materia.');
        if (!(valor >= 0) || valor > escala || $('#k-valor', c).value.trim() === '') return error(`Escribe una calificación del 0 al ${escala}.`);
        if (pesoTxt && !(peso > 0 && peso <= 100)) return error('El porcentaje va de 1 a 100 (o déjalo vacío).');
        const datos = { materia: mat, nombre: $('#k-nombre', c).value.trim(), valor, peso: peso || null, fecha };
        if (editando) Object.assign(x, datos); else D.calificaciones.push({ id: uid(), ...datos });
        guardar(); vibra(12); chispas(e.target, valor >= D.ajustes.aprobatoria ? 18 : 8); cerrarHoja();
        const prom = promedioDe(D.calificaciones.filter(y => y.materia === mat));
        aviso(`${mat}: promedio ${fmtCalif(prom)}.`);
        setTimeout(() => { tLista = 'calif'; if (seccion === 'tareas') refrescar(); else ir('tareas'); }, 340);
      };
      if (editando) $('#k-borrar', c).onclick = () => {
        const i = D.calificaciones.indexOf(x); if (i < 0) return; D.calificaciones.splice(i, 1); guardar(); cerrarHoja(); refrescar();
        aviso('Calificación borrada.', { texto: 'Deshacer', accion: () => { D.calificaciones.splice(Math.min(i, D.calificaciones.length), 0, x); guardar(); refrescar(); } });
      };
    });
  }
  // cambiar la escala convierte lo que ya está anotado (85 ↔ 8.5)
  function cambiarEscala(nueva) {
    const a = D.ajustes; if (a.escala === nueva) return;
    const f = nueva / a.escala; D.calificaciones.forEach(x => { x.valor = Math.round(x.valor * f * 100) / 100; });
    a.aprobatoria = Math.round(a.aprobatoria * f * 100) / 100; a.escala = nueva; guardar();
  }
