  // ---------- HOY ----------
  function vHoy() {
    claveVista = claveClase() + '|' + hoyIso();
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
    const clase = D.horario.length ? claseAhora() : null, tm = D.ajustes.temporizador, porAnotar = fijosPorAnotar(), pres = estadoPresupuesto();
    const nombre = D.ajustes.nombre ? `, ${esc(D.ajustes.nombre)}` : '';
    const nota = atrasadas ? `Tienes ${atrasadas} ${atrasadas === 1 ? 'tarea atrasada' : 'tareas atrasadas'}.`
      : examen ? `${examen.fecha === hoyS ? 'Hoy' : 'Mañana'} tienes examen de ${esc(examen.materia)}.`
      : paraHoy ? `Hoy entregas ${paraHoy === 1 ? 'una tarea' : `${paraHoy} tareas`}.`
      : pend.length ? 'Vas al día con tus tareas.' : 'No tienes nada pendiente.';
    vista.innerHTML = `
      <header class="portada">
        <div class="portada-btns">${botonOjo()}${D.ajustes.pin ? `<button class="icono-btn" id="bloquear" aria-label="Bloquear">${ICO.candado}</button>` : ''}<button class="icono-btn" id="a-ajustes" aria-label="Ajustes">${ICO.ajustes}</button></div>
        <h1 class="dot dia-num" aria-label="${larga(h)}">${h.getDate()}<i class="punto-rojo"></i></h1>
        <div class="portada-txt" aria-hidden="true"><b>${mayus(DIAS[h.getDay()])}</b><span>${MESES[h.getMonth()]} ${h.getFullYear()}</span></div>
        <p class="portada-saludo">${saludoHora()}${nombre}. ${nota}</p>
        ${tm ? `<button class="portada-clase" id="ver-enfoque"><i class="vivo"></i>${tm.descanso ? 'En descanso' : `Estudiando${tm.materia ? ` ${esc(tm.materia)}` : ''}`} · ${tm.pausa ? 'en pausa' : `termina a las ${horaDe(tm.fin)}`}</button>`
          : clase && (clase.ahora || clase.sigue) ? `<button class="portada-clase" data-va="tareas" data-lista="horario"><i class="vivo ${clase.ahora ? '' : 'apagado'}"></i>${clase.ahora
            ? `<b>${esc(clase.ahora.materia)}</b>&nbsp;<span data-faltan="${clase.ahora.fin}">faltan ${fmtMin(aMin(clase.ahora.fin) - minutosAhora())}</span>${clase.sigue ? `&nbsp;· luego ${esc(clase.sigue.materia)}` : ''}`
            : `Sigue <b>&nbsp;${esc(clase.sigue.materia)}&nbsp;</b> a las ${horaCorta(clase.sigue.ini)}`}</button>` : ''}
      </header>
      ${hoyC.map(x => `<section class="tarjeta hoy-cumple"><span class="dot rojo">Cumpleaños</span><b style="font-size:22px">Hoy cumple ${esc(x.p.nombre)}${x.cumple ? ` ${x.cumple} años` : ''}</b>${x.p.ideas ? `<p class="tenue" style="margin:8px 0 0">Ideas: ${esc(x.p.ideas)}</p>` : ''}<button class="btn-chico whats" data-felicitar="${x.p.id}">Felicitar por WhatsApp</button></section>`).join('')}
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
      ${porAnotar.length ? `<section class="tarjeta"><h2>Toca anotar <button data-va="dinero" data-ancla="fijos">Ver fijos</button></h2>${porAnotar.map(f => filaFijo(f, true)).join('')}</section>` : ''}
      ${pres && pres.pct >= .8 ? `<section class="tarjeta"><h2>Presupuesto de ${MESES[h.getMonth()]} <button data-va="dinero">Ver</button></h2>
        <p style="margin:0 0 10px">${pres.queda < 0 ? `Te pasaste por <b class="rojo">${pesos(-pres.queda)}</b>.` : `Llevas el ${Math.round(pres.pct * 100)}%: te quedan <b>${pesos(pres.queda)}</b> (${pesos(pres.alDia)} al día).`}</p>
        <div class="barrita r"><i data-ancho="${Math.min(100, pres.pct * 100).toFixed(1)}%"${animar ? '' : ` style="width:${Math.min(100, pres.pct * 100).toFixed(1)}%"`}></i></div></section>` : ''}
      ${misPend.length ? `<section class="tarjeta"><h2>Tus pendientes <button data-va="tareas" data-lista="personal">Ver todos</button></h2>
        <ul class="mini-lista">${misPend.slice(0, 3).map(x => `<li><span>${esc(x.texto)}</span><span class="cuando ${x.fecha && x.fecha <= hoyS ? 'rojo' : ''}">${x.fecha ? cuando(x.fecha) : ''}</span></li>`).join('')}</ul>
      </section>` : ''}
      ${sinRespaldo ? `<section class="tarjeta recordatorio"><p><b>Haz un respaldo.</b> Tus datos solo viven en este celular. ${D.ajustes.ultimoRespaldo ? `El último fue ${cuando(D.ajustes.ultimoRespaldo)}.` : 'Todavía no haces ninguno.'}</p><button class="btn sec" id="respaldar">Guardar respaldo</button></section>` : ''}`;
    $$('[data-va]').forEach(b => b.onclick = () => { vibra(6); if (b.dataset.va === 'tareas') tLista = b.dataset.lista || 'prepa'; ir(b.dataset.va);
      if (b.dataset.ancla) setTimeout(() => { const a = document.getElementById(b.dataset.ancla); if (a) a.scrollIntoView({ behavior: menosMov ? 'auto' : 'smooth', block: 'start' }); }, 120); });
    $('#a-ajustes').onclick = () => ir('ajustes'); conectarOjo(); conectarFijos();
    const ve = $('#ver-enfoque'); if (ve) ve.onclick = abrirEnfoque;
    $$('[data-felicitar]').forEach(b => b.onclick = () => { const p = D.personas.find(x => x.id === b.dataset.felicitar); if (p) felicitar(p); });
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
