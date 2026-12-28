  // ---------- HORARIO DE CLASES ----------
  const DIAS_L = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  const diaSemana = (d = new Date()) => ((d.getDay() + 6) % 7) + 1; // 1 = lunes … 7 = domingo
  const aMin = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
  const deMin = m => { m = Math.max(0, Math.min(23 * 60 + 59, m)); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
  const horaCorta = h => h.replace(/^0/, '');
  const minutosAhora = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };
  const fmtMin = m => { m = Math.max(0, Math.round(m)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };
  const clasesDel = dia => D.horario.filter(c => c.dia === dia).sort((a, b) => cmp(a.ini, b.ini));
  // qué clase toca ahorita, cuál sigue hoy y cuál acaba de terminar (para sugerir la materia de una tarea)
  function claseAhora() {
    const hoy = clasesDel(diaSemana()), m = minutosAhora();
    return {
      ahora: hoy.find(c => aMin(c.ini) <= m && m < aMin(c.fin)) || null,
      sigue: hoy.find(c => aMin(c.ini) > m) || null,
      acaba: hoy.filter(c => aMin(c.fin) <= m && m - aMin(c.fin) <= 20).pop() || null,
    };
  }
  const materiaSugerida = () => { if (!D.horario.length) return null; const { ahora, acaba } = claseAhora(); return (ahora || acaba || {}).materia || null; };
  const claveClase = () => { if (!D.horario.length) return ''; const { ahora, sigue } = claseAhora(); return `${ahora ? ahora.id : ''}|${sigue ? sigue.id : ''}`; };

  // la tarjeta de "Ahora": la barra avanza sola en tiempo real con una transición del largo de lo que falta
  function tarjetaClase(ahora, sigue) {
    const m = minutosAhora();
    if (ahora) {
      const ini = aMin(ahora.ini), fin = aMin(ahora.fin), pct = Math.min(1, (m - ini) / (fin - ini)), resta = Math.max(0, (fin - m) * 60);
      return `<section class="tarjeta clase-ahora"><span class="en-vivo"><i class="vivo"></i>Ahora</span><b class="clase-nombre">${esc(ahora.materia)}</b>
        <p class="tenue">${horaCorta(ahora.ini)}–${horaCorta(ahora.fin)}${ahora.salon ? ` · ${esc(ahora.salon)}` : ''} · <span data-faltan="${ahora.fin}">faltan ${fmtMin(fin - m)}</span></p>
        <div class="barrita progreso-clase"><i style="width:${(pct * 100).toFixed(2)}%" data-resta="${resta.toFixed(0)}"></i></div>
        <p class="clase-sigue">${sigue ? `Sigue <b>${esc(sigue.materia)}</b> a las ${horaCorta(sigue.ini)}` : 'Es tu última clase de hoy'}</p></section>`;
    }
    return `<section class="tarjeta clase-ahora"><span class="en-vivo apagado"><i class="vivo"></i>Sigue</span><b class="clase-nombre">${esc(sigue.materia)}</b>
      <p class="tenue">A las ${horaCorta(sigue.ini)}${sigue.salon ? ` · ${esc(sigue.salon)}` : ''} · en <span data-empieza="${sigue.ini}">${fmtMin(aMin(sigue.ini) - m)}</span></p></section>`;
  }
  function animarProgresoClase() {
    const i = $('.progreso-clase i'); if (!i || menosMov) return;
    requestAnimationFrame(() => requestAnimationFrame(() => { i.style.transition = `width ${i.dataset.resta}s linear`; i.style.width = '100%'; }));
  }
  const filaClase = (c, m) => {
    const estado = m == null ? '' : aMin(c.fin) <= m ? 'paso' : aMin(c.ini) <= m ? 'ahora' : '';
    return `<button class="clase ${estado}" data-c="${c.id}"><span class="clase-h">${horaCorta(c.ini)}<small>${horaCorta(c.fin)}</small></span>
      <span class="clase-m"><b>${esc(c.materia)}</b>${c.salon ? `<small>${esc(c.salon)}</small>` : ''}</span>${estado === 'ahora' ? '<i class="vivo" aria-label="Ahora"></i>' : '<span class="tenue" aria-hidden="true">›</span>'}</button>`;
  };

  let hDia = null;
  function vHorario() {
    claveVista = claveClase() + '|' + hoyIso();
    const hoyDia = diaSemana(); if (!hDia) hDia = hoyDia > 6 ? 1 : hoyDia;
    const { ahora, sigue } = claseAhora(), lista = clasesDel(hDia), diasCon = new Set(D.horario.map(c => c.dia));
    const totalMin = D.horario.reduce((s, c) => s + aMin(c.fin) - aMin(c.ini), 0);
    vista.innerHTML = `
      ${escena('arco', { titulo: 'Horario', sub: D.horario.length ? `${D.horario.length} ${D.horario.length === 1 ? 'clase' : 'clases'} · ${fmtMin(totalMin)} a la semana` : 'Tus clases de la semana', botones: '<button class="btn-chico" id="h-nueva">Agregar</button>', que: `Recorrer las clases del ${DIAS_L[hDia].toLowerCase()}`, ...lugarArco(hDia, hDia === hoyDia), nota: lista.length ? `Tu ${DIAS_L[hDia].toLowerCase()}, de ${horaCorta(lista[0].ini)} a ${horaCorta(lista[lista.length - 1].fin)}. Desliza el dedo por el arco.` : D.horario.length ? `El ${DIAS_L[hDia].toLowerCase()} lo tienes libre.` : '' })}
      ${segmento()}
      ${ahora || sigue ? tarjetaClase(ahora, sigue) : ''}
      <div class="pastillas dias-h" id="h-dias" role="tablist">${[1, 2, 3, 4, 5, 6].map(d => `<button class="pastilla ${d === hDia ? 'sel' : ''} ${diasCon.has(d) ? 'con' : ''}" data-v="${d}" role="tab" aria-selected="${d === hDia}">${DIAS_L[d].slice(0, 3)}<span class="sr-only">${DIAS_L[d].slice(3)}</span></button>`).join('')}</div>
      <section class="tarjeta"><h2>${DIAS_L[hDia]}${hDia === hoyDia ? ' (hoy)' : ''} <span>${lista.length ? `${lista.length} ${lista.length === 1 ? 'clase' : 'clases'}` : ''}</span></h2>
        ${lista.length ? `<div class="linea-h">${lista.map(c => filaClase(c, hDia === hoyDia ? minutosAhora() : null)).join('')}</div>`
          : vacioGlifo('horario', D.horario.length ? `No tienes clases el ${DIAS_L[hDia].toLowerCase()}.` : 'Agrega tus clases. En Hoy verás qué toca ahorita y qué sigue, y al anotar una tarea se elige sola la materia de la clase.')}
      </section>`;
    conectarSegmento();
    $('#h-nueva').onclick = () => hojaClase(null, hDia);
    pastillas($('#h-dias'), v => { hDia = Number(v); refrescar(); });
    $$('.clase[data-c]').forEach(b => b.onclick = () => { const c = D.horario.find(x => x.id === b.dataset.c); if (c) hojaClase(c); });
    animarProgresoClase();
  }
  function hojaClase(c, dia0) {
    const editando = !!c, dia = c ? c.dia : dia0 || 1, ultima = clasesDel(dia).pop();
    let mat = c ? c.materia : null, dias = new Set([dia]);
    const ini0 = c ? c.ini : ultima ? ultima.fin : '07:00', fin0 = c ? c.fin : deMin(aMin(ini0) + 50); // la nueva empieza donde terminó la última
    abrirHoja(`<h3>${editando ? 'Editar clase' : 'Nueva clase'}</h3>
      <span class="etq">Materia</span><div class="pastillas" id="c-mat">${D.ajustes.materias.map(m => `<button class="pastilla ${m === mat ? 'sel' : ''}" data-v="${esc(m)}">${esc(m)}</button>`).join('')}</div>
      <span class="etq">${editando ? 'Día' : 'Días (puedes elegir varios)'}</span>
      <div class="pastillas" id="c-dias">${[1, 2, 3, 4, 5, 6].map(d => `<button class="pastilla ${dias.has(d) ? 'sel' : ''}" data-d="${d}" aria-pressed="${dias.has(d)}">${DIAS_L[d].slice(0, 3)}<span class="sr-only">${DIAS_L[d].slice(3)}</span></button>`).join('')}</div>
      <div class="dos" style="grid-template-columns:1fr 1fr"><div><span class="etq">Empieza</span><input class="campo" type="time" id="c-ini" value="${ini0}"></div>
        <div><span class="etq">Termina</span><input class="campo" type="time" id="c-fin" value="${fin0}"></div></div>
      <span class="etq">Salón o maestro (opcional)</span><input class="campo" id="c-salon" maxlength="30" value="${esc(c ? c.salon : '')}" placeholder="Ej. Aula 12" autocomplete="off">
      <div class="acciones"><button class="btn" id="c-ok">${editando ? 'Guardar' : 'Agregar clase'}</button>${editando ? '<button class="btn peligro" id="c-borrar">Borrar</button>' : ''}</div>`, k => {
      pastillas($('#c-mat', k), v => { mat = v; });
      $('#c-dias', k).onclick = e => {
        const b = e.target.closest('[data-d]'); if (!b) return; const d = Number(b.dataset.d); vibra(5);
        if (editando) dias = new Set([d]); else if (dias.has(d)) dias.delete(d); else dias.add(d);
        $$('#c-dias [data-d]', k).forEach(x => { const on = dias.has(Number(x.dataset.d)); x.classList.toggle('sel', on); x.setAttribute('aria-pressed', on); });
      };
      $('#c-ok', k).onclick = e => {
        const ini = $('#c-ini', k).value, fin = $('#c-fin', k).value, salon = $('#c-salon', k).value.trim();
        if (!mat) return error('Elige la materia.');
        if (!dias.size) return error('Elige al menos un día.');
        if (!/^\d\d:\d\d$/.test(ini) || !/^\d\d:\d\d$/.test(fin)) return error('Pon la hora en que empieza y termina.');
        if (fin <= ini) return error('La clase tiene que terminar después de empezar.');
        for (const d of dias) {
          const choca = D.horario.find(x => x.dia === d && x !== c && x.ini < fin && ini < x.fin);
          if (choca) return error(`El ${DIAS_L[d].toLowerCase()} se encima con ${choca.materia} (${horaCorta(choca.ini)}–${horaCorta(choca.fin)}).`);
        }
        if (editando) Object.assign(c, { materia: mat, dia: [...dias][0], ini, fin, salon });
        else for (const d of dias) D.horario.push({ id: uid(), materia: mat, dia: d, ini, fin, salon });
        guardar(); vibra(12); chispas(e.target); cerrarHoja(); hDia = [...dias][0];
        aviso(editando ? 'Clase guardada.' : dias.size > 1 ? `Clase agregada en ${dias.size} días.` : 'Clase agregada.');
        setTimeout(() => { tLista = 'horario'; if (seccion === 'tareas') refrescar(); else ir('tareas'); }, 340);
      };
      if (editando) $('#c-borrar', k).onclick = () => {
        const i = D.horario.indexOf(c); if (i < 0) return; D.horario.splice(i, 1); guardar(); cerrarHoja(); refrescar();
        aviso('Clase borrada.', { texto: 'Deshacer', accion: () => { D.horario.splice(Math.min(i, D.horario.length), 0, c); guardar(); refrescar(); } });
      };
    });
  }
