  // ---------- RESUMEN: lo que dicen tus datos ----------
  // Todo sale de lo que ya anotaste; nada se guarda nuevo. Se abre desde Hoy y desde Dinero.
  const DIAS_PL = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'];
  function mapaGastos(h) {
    const hoyS = iso(h), lunes = masDias(h, -((h.getDay() + 6) % 7)), ini = masDias(lunes, -12 * 7);
    const dias = Array.from({ length: 91 }, (_, i) => iso(masDias(ini, i))), gasto = new Map(), cuantos = new Map();
    for (const m of D.movs) if (m.tipo === 'salida' && m.fecha >= dias[0] && m.fecha <= hoyS) { gasto.set(m.fecha, (gasto.get(m.fecha) || 0) + m.monto); cuantos.set(m.fecha, (cuantos.get(m.fecha) || 0) + 1); }
    const max = Math.max(0, ...gasto.values()), nivel = v => (!v ? 0 : v <= max * .25 ? 1 : v <= max * .5 ? 2 : v <= max * .75 ? 3 : 4);
    const P = 24, X0 = 22, Y0 = 18; let cel = '', meses = '', mesAnt = -1;
    dias.forEach((f, i) => {
      const col = Math.floor(i / 7), fila = i % 7, d = deIso(f); if (f > hoyS) return;
      if (fila === 0 && d.getMonth() !== mesAnt) { mesAnt = d.getMonth(); meses += `<text class="h-mes" x="${X0 + col * P - 5}" y="9">${MESES[d.getMonth()].slice(0, 3)}</text>`; }
      const v = gasto.get(f) || 0, n = nivel(v), cx = X0 + col * P + 6, cy = Y0 + fila * P + 6;
      cel += `<circle class="h${n}${f === hoyS ? ' hoy' : ''}" cx="${cx}" cy="${cy}" r="${[3, 4.4, 5.6, 6.8, 7.6][n]}" style="--k:${col}"${v ? ` data-tip="${esc(`${DIAS_C[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)} · ${pesosReal(v)} en ${cuantos.get(f)} ${cuantos.get(f) === 1 ? 'gasto' : 'gastos'}`)}"` : ''}/>`;
    });
    const filas = 'LMMJVSD'.split('').map((l, i) => `<text class="h-dia" x="2" y="${Y0 + i * P + 10}">${l}</text>`).join('');
    // lo que se puede decir con los datos (sin inventar nada)
    const conGasto = [...gasto.entries()], total = conGasto.reduce((s, [, v]) => s + v, 0);
    const top = conGasto.sort((a, b) => b[1] - a[1])[0];
    const porDia = Array(7).fill(0); conGasto.forEach(([f, v]) => { porDia[(deIso(f).getDay() + 6) % 7] += v; });
    const diaMax = porDia.indexOf(Math.max(...porDia));
    const frases = total ? [`Gastaste <b>${pesos(total)}</b> en 13 semanas, ${pesos(total / 13)} por semana en promedio.`,
      top ? `Tu día más caro fue el ${DIAS[deIso(top[0]).getDay()]} ${deIso(top[0]).getDate()} de ${MESES[deIso(top[0]).getMonth()]}: <b>${pesos(top[1])}</b>.` : '',
      `Los <b>${DIAS_PL[(diaMax + 1) % 7]}</b> son los días en que más gastas.`].filter(Boolean) : [];
    return { svg: `<svg class="heat" viewBox="0 0 ${X0 + 13 * P} ${Y0 + 7 * P}" role="img" aria-label="Mapa de gastos de las últimas 13 semanas. ${total ? `Total ${pesosReal(total)}.` : 'Sin gastos.'}">${meses}${filas}${cel}</svg>`,
      frases, tabla: tablaDatos(['Semana del', 'Gastado'], Array.from({ length: 13 }, (_, w) => { const sem = dias.slice(w * 7, w * 7 + 7); return [`${deIso(sem[0]).getDate()} ${MESES[deIso(sem[0]).getMonth()].slice(0, 3)}`, pesosReal(sem.reduce((s, f) => s + (gasto.get(f) || 0), 0))]; })) };
  }
  function flujoMeses(h) {
    const meses = Array.from({ length: 6 }, (_, i) => new Date(h.getFullYear(), h.getMonth() - 5 + i, 1));
    const datos = meses.map(m => { const a = iso(m), b = iso(new Date(m.getFullYear(), m.getMonth() + 1, 0)); let e = 0, s = 0;
      for (const x of D.movs) if (x.fecha >= a && x.fecha <= b) { if (x.tipo === 'entrada') e += x.monto; else if (x.tipo === 'salida') s += x.monto; } return { m, e, s }; });
    const max = Math.max(1, ...datos.flatMap(d => [d.e, d.s])), W = 320, H = 150, G = W / 6, bw = 15, alto = v => Math.max(v ? 3 : 0, (v * (H - 26)) / max);
    const barras = datos.map((d, i) => { const x = i * G + G / 2, he = alto(d.e), hs = alto(d.s), neto = d.e - d.s;
      return `<g class="g-mes" style="--k:${i}"><rect class="b-ent" x="${x - bw - 2}" y="${H - 20 - he}" width="${bw}" height="${he}" rx="3"/><rect class="b-sal" x="${x + 2}" y="${H - 20 - hs}" width="${bw}" height="${hs}" rx="3"/>
        <text class="b-mes ${i === 5 ? 'actual' : ''}" x="${x}" y="${H - 4}">${MESES[d.m.getMonth()].slice(0, 3)}</text>
        <rect class="b-toque" x="${i * G}" y="0" width="${G}" height="${H}" tabindex="0" role="button" aria-label="${MESES[d.m.getMonth()]}: entraron ${pesosReal(d.e)}, salieron ${pesosReal(d.s)}" data-tip="${esc(`${mayus(MESES[d.m.getMonth()])}: +${pesosReal(d.e)} · −${pesosReal(d.s)} · ${neto >= 0 ? 'ahorraste' : 'te faltaron'} ${pesosReal(Math.abs(neto))}`)}"/></g>`; }).join('');
    const svg = `<svg class="barras" viewBox="0 0 ${W} ${H}" role="group" aria-label="Entradas y salidas de los últimos 6 meses"><defs><pattern id="pt-ent" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.15" fill="#f5f3ff"/></pattern></defs>
      <line class="b-base" x1="0" x2="${W}" y1="${H - 20}" y2="${H - 20}"/>${barras}</svg>`;
    return { svg, datos, tabla: tablaDatos(['Mes', 'Entró', 'Salió', 'Diferencia'], datos.map(d => [MESES[d.m.getMonth()], pesosReal(d.e), pesosReal(d.s), (d.e - d.s >= 0 ? '+' : '−') + pesosReal(Math.abs(d.e - d.s))])) };
  }
  function categoriasMes(h) {
    const ini = iso(new Date(h.getFullYear(), h.getMonth(), 1)), hoyS = iso(h), a3 = iso(new Date(h.getFullYear(), h.getMonth() - 3, 1));
    const este = {}, antes = {};
    for (const m of D.movs) if (m.tipo === 'salida') { const c = m.categoria || 'Otros'; if (m.fecha >= ini && m.fecha <= hoyS) este[c] = (este[c] || 0) + m.monto; else if (m.fecha >= a3 && m.fecha < ini) antes[c] = (antes[c] || 0) + m.monto; }
    const total = Object.values(este).reduce((s, v) => s + v, 0), lista = Object.entries(este).sort((a, b) => b[1] - a[1]);
    // el promedio de los 3 meses anteriores se compara al mismo día del mes, para no castigar un mes que va a la mitad
    const k = h.getDate() / new Date(h.getFullYear(), h.getMonth() + 1, 0).getDate();
    return { total, filas: lista.map(([c, v], i) => { const prom = (antes[c] || 0) / 3 * k, dif = prom >= 50 ? (v - prom) / prom : null; // con un promedio muy chico el porcentaje no dice nada
      return `<div class="cat-r"><div class="fila"><span>${esc(c)}</span><b>${pesos(v)} <small>${Math.round(100 * v / total)}%</small></b></div>
        <div class="barrita ${i === 0 ? 'r' : ''}"><i data-ancho="${(100 * v / lista[0][1]).toFixed(1)}%"${animar ? '' : ` style="width:${(100 * v / lista[0][1]).toFixed(1)}%"`}></i></div>
        ${dif !== null && Math.abs(dif) >= .15 ? `<small class="cat-dif ${dif > 0 ? 'sube' : 'baja'}">${dif > 0 ? '▲' : '▼'} ${dif >= 1 ? `${f1(dif + 1)} veces tu promedio` : `${Math.round(Math.abs(dif) * 100)}% ${dif > 0 ? 'más' : 'menos'} que tu promedio`}</small>` : ''}</div>`; }).join('') };
  }
  function escuelaResumen(h) {
    const hechas = D.tareas.filter(t => t.hecha && t.hechaEn), aTiempo = hechas.filter(t => t.hechaEn <= t.fecha).length, pctT = hechas.length ? aTiempo / hechas.length : 0;
    const lunes = masDias(h, -((h.getDay() + 6) % 7)), semanas = Array.from({ length: 8 }, (_, i) => masDias(lunes, (i - 7) * 7));
    const porSem = semanas.map(s => { const a = iso(s), b = iso(masDias(s, 6)); return hechas.filter(t => t.hechaEn >= a && t.hechaEn <= b).length; }), maxS = Math.max(1, ...porSem);
    const barras = `<div class="mini-barras" role="img" aria-label="Tareas entregadas por semana, las últimas 8 semanas: ${porSem.join(', ')}">${porSem.map((n, i) => `<span data-tip="Semana del ${semanas[i].getDate()} ${MESES[semanas[i].getMonth()].slice(0, 3)}: ${n} ${n === 1 ? 'entrega' : 'entregas'}" class="${i === 7 ? 'actual' : ''}"><i style="--h:${(n / maxS).toFixed(3)};--k:${i}"></i><small>${n}</small></span>`).join('')}</div>`;
    const { materias } = resumenCalif(), esc0 = D.ajustes.escala, apr = D.ajustes.aprobatoria;
    const califs = materias.length ? `<div class="calif-r" role="img" aria-label="Promedio por materia">${materias.map(x => `<div class="fila-cr"><span>${esc(x.materia)}</span>
      <span class="cr-barra"><i class="${x.prom < apr ? 'r' : ''}" data-ancho="${Math.min(100, (100 * x.prom) / esc0).toFixed(1)}%"${animar ? '' : ` style="width:${Math.min(100, (100 * x.prom) / esc0).toFixed(1)}%"`}></i><b class="cr-apr" style="left:${((100 * apr) / esc0).toFixed(1)}%"></b></span><b class="${x.prom < apr ? 'rojo' : ''}">${fmtCalif(x.prom)}</b></div>`).join('')}
      <small class="tenue">La raya marca ${fmtCalif(apr)}, la calificación con la que pasas.</small></div>` : '';
    const dias28 = Array.from({ length: 28 }, (_, i) => iso(masDias(h, i - 27))), minDia = new Map(); D.estudio.forEach(e => minDia.set(e.fecha, (minDia.get(e.fecha) || 0) + e.min));
    const totalEst = dias28.reduce((s, f) => s + (minDia.get(f) || 0), 0);
    const estudio = `<div class="est-28" role="img" aria-label="Minutos de estudio de los últimos 28 días: ${fmtMin(totalEst)} en total">${dias28.map(f => { const m = minDia.get(f) || 0, n = !m ? 0 : m < 25 ? 1 : m < 45 ? 2 : m < 75 ? 3 : 4;
      return `<i class="h${n}${f === iso(h) ? ' hoy' : ''}"${m ? ` data-tip="${DIAS_C[deIso(f).getDay()]} ${deIso(f).getDate()}: ${fmtMin(m)}"` : ''}></i>`; }).join('')}</div>`;
    return { pctT, aTiempo, hechas: hechas.length, barras, califs, estudio, totalEst, porSem };
  }
  function vResumen() {
    const h = hoyD(), mapa = mapaGastos(h), flujo = flujoMeses(h), cats = categoriasMes(h), esc0 = escuelaResumen(h), saldos = saldoPorDia(90);
    const vals = saldos.map(s => s.v), min = Math.min(...vals), max = Math.max(...vals), cambio = vals[vals.length - 1] - vals[0];
    vista.innerHTML = `
      ${escena('ciudad', { titulo: 'Resumen', sub: 'Lo que dicen tus datos', botones: '<button class="btn-chico" id="res-volver">Listo</button>', que: 'Recorrer tus últimos 14 días', ...lugarCiudad(h), nota: 'Tus últimos 14 días: una ventana prendida por cada cosa que hiciste.' })}
      <section class="tarjeta"><h2>Mapa de gastos <span>13 semanas</span></h2>
        <div class="graf">${mapa.svg}</div>
        <div class="leyenda-heat" aria-hidden="true"><span>Menos</span>${[0, 1, 2, 3, 4].map(n => `<i class="h${n}"></i>`).join('')}<span>Más</span></div>
        ${mapa.frases.length ? `<ul class="frases">${mapa.frases.map(f => `<li>${f}</li>`).join('')}</ul>` : '<p class="vacio">Todavía no hay gastos en estas semanas.</p>'}
        ${mapa.tabla}
      </section>
      <section class="tarjeta"><h2>Tu semana en puntos <button id="ver-semana">Ver imagen</button></h2><p class="sem-frase">${mayus(fraseSemana(datosSemana(0)))}.</p></section>
      ${tarjetaAnio()}
      <section class="tarjeta"><h2>Entradas y salidas <span>6 meses</span></h2>
        <div class="leyenda"><span><i class="ley-ent"></i>Entró</span><span><i class="ley-sal"></i>Salió</span></div>
        <div class="graf">${flujo.svg}</div>
        <p class="tenue nota-graf">Toca un mes para ver cuánto entró, cuánto salió y cuánto ahorraste.</p>
        ${flujo.tabla}
      </section>
      <section class="tarjeta"><h2>Tu dinero en 90 días <span class="${cambio < 0 ? 'rojo' : ''}">${cambio >= 0 ? '+' : '−'}${pesos(Math.abs(cambio))}</span></h2>
        <div class="graf saldo-graf">${lineaPuntos(vals, { w: 320, h: 96, etiqueta: `Saldo de los últimos 90 días: de ${pesosReal(vals[0])} a ${pesosReal(vals[vals.length - 1])}` })}</div>
        <div class="saldo-ext"><span>Más bajo <b>${pesos(min)}</b></span><span>Más alto <b>${pesos(max)}</b></span><span>Hoy <b>${pesos(vals[vals.length - 1])}</b></span></div>
        ${tablaDatos(['Fecha', 'Saldo'], saldos.filter((_, i) => i % 7 === 6 || i === saldos.length - 1).map(s => [`${deIso(s.f).getDate()} ${MESES[deIso(s.f).getMonth()].slice(0, 3)}`, pesosReal(s.v)]))}
      </section>
      <section class="tarjeta"><h2>En qué se va <span>${MESES[h.getMonth()]}</span></h2>
        ${cats.total ? cats.filas : '<p class="vacio">Sin gastos este mes.</p>'}
      </section>
      <section class="tarjeta"><h2>Escuela</h2>
        <div class="escuela-top">${anillo(esc0.pctT, `${Math.round(esc0.pctT * 100)}%`)}<div><b>Entregas a tiempo</b><span class="tenue">${esc0.hechas ? `${esc0.aTiempo} de ${esc0.hechas} entregadas` : 'Cuando entregues tareas aquí ves tu puntualidad'}</span>${rachaATiempo() >= 2 ? `<span class="tenue">Racha: ${rachaATiempo()} seguidas a tiempo</span>` : ''}</div></div>
        <h3 class="sub-r">Entregadas por semana</h3>${esc0.barras}
        ${esc0.califs ? `<h3 class="sub-r">Promedio por materia</h3>${esc0.califs}` : ''}
        <h3 class="sub-r">Estudio · ${fmtMin(esc0.totalEst)} en 28 días</h3>${esc0.estudio}
      </section>`;
    $('#res-volver').onclick = () => ir('hoy'); $('#ver-semana').onclick = hojaSemana; conectarTarjetaAnio();
    if (!menosMov && animar) requestAnimationFrame(() => $$('.linea-pts .lp').forEach(p => p.classList.add('dibuja')));
  }
