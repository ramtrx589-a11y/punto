  // ---------- CUMPLEAÑOS ----------
  function vGente() {
    const prox = proximos(), sig = prox[0];
    const enMes = prox.filter(x => x.dias <= 30), cerca = new Set(enMes.map(x => x.dias));
    vista.innerHTML = `
      ${escena('globos', { titulo: 'Cumpleaños', sub: D.personas.length ? `${D.personas.length} ${D.personas.length === 1 ? 'persona' : 'personas'}` : 'Ordenados por el que sigue', botones: '<button class="btn-chico" id="nueva-p">Agregar</button>', que: 'Recorrer los cumpleaños que siguen', ...lugarGlobos(prox), nota: prox.length ? 'Cada planeta es una persona. Mientras más grande y más abajo, menos falta. El del anillo es el que sigue.' : 'Aquí cada persona será un planeta.' })}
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
  const felicitar = p => abrirWhats(`¡Feliz cumpleaños, ${p.nombre}! Que te la pases increíble en tu día.`);
  function hojaPersona(p) {
    abrirHoja(`<h3>${p ? esc(p.nombre) : 'Nuevo cumpleaños'}</h3>
      <span class="etq">Nombre</span><input class="campo" id="p-nombre" maxlength="50" value="${esc(p ? p.nombre : '')}" placeholder="Ej. Mi abuela Catalina">
      <span class="etq">Día y mes</span><div class="dos" style="grid-template-columns:110px 1fr"><input class="campo" id="p-dia" inputmode="numeric" maxlength="2" value="${p ? p.dia : ''}" placeholder="Día" aria-label="Día">
        <select class="campo" id="p-mes" aria-label="Mes">${MESES.map((m, i) => `<option value="${i + 1}" ${p && p.mes === i + 1 ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
      <span class="etq">Año en que nació (opcional, para saber cuántos cumple)</span><input class="campo" id="p-anio" inputmode="numeric" maxlength="4" value="${p && p.anio ? p.anio : ''}" placeholder="Ej. 1975">
      <span class="etq">Quién es (opcional)</span><input class="campo" id="p-rel" maxlength="40" value="${esc(p ? p.relacion || '' : '')}" placeholder="Ej. tía, compañero del salón">
      <span class="etq">Ideas de regalo (opcional)</span><textarea class="campo" id="p-ideas" rows="2" maxlength="200" placeholder="Lo que le gusta, su talla…">${esc(p ? p.ideas || '' : '')}</textarea>
      <div class="acciones"><button class="btn" id="p-ok">${p ? 'Guardar' : 'Agregar'}</button>${p ? `<button class="btn sec whats" id="p-whats">Felicitar por WhatsApp</button><button class="btn sec" id="p-cal">Agregar al calendario (cada año)</button><button class="btn peligro" id="p-borrar">Borrar</button>` : ''}</div>`, c => {
      if (p) { $('#p-whats', c).onclick = () => felicitar(p); $('#p-cal', c).onclick = () => abrirCalendario({ titulo: `Cumpleaños de ${p.nombre}`, fecha: iso(proximo(p).fecha), detalles: p.ideas ? `Ideas de regalo: ${p.ideas}` : '', anual: true }); }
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
