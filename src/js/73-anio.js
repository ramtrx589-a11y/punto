  // ---------- TU AÑO EN PUNTO ----------
  // Un resumen del año por pantallas: conforme avanzas, en el cielo pasa un día completo. Todo sale de lo que ya anotaste.
  // Sin dinero en ninguna pantalla; la imagen para compartir tampoco lleva tu nombre ni tus materias.
  const enAnio = (f, a) => !!f && f.slice(0, 4) === String(a);
  const diaEntrega = t => t.hechaEn || t.fecha; // las que se marcaron en versiones viejas no guardaban el día
  function aniosConDatos() {
    const s = new Set(); for (const t of D.tareas) if (t.hecha) s.add(Number(diaEntrega(t).slice(0, 4))); for (const e of D.estudio) s.add(Number(e.fecha.slice(0, 4)));
    const hoy = hoyD().getFullYear(); return [...s].filter(a => a <= hoy).sort((a, b) => b - a).slice(0, 3);
  }
  // el más alto de una lista (si hay empate, el primero)
  const mayor = l => l.reduce((m, v, i) => (v > l[m] ? i : m), 0);
  const mayorClave = m => { let k = null; for (const [c, v] of m) if (k === null || v > m.get(k)) k = c; return k; };
  const sumar = (m, k, v = 1) => m.set(k, (m.get(k) || 0) + v);
  function datosAnio(anio) {
    const hechas = D.tareas.filter(t => t.hecha && enAnio(diaEntrega(t), anio)).sort((a, b) => cmp(diaEntrega(a), diaEntrega(b)) || a.creada - b.creada), conDia = hechas.filter(t => t.hechaEn);
    const estudio = D.estudio.filter(e => enAnio(e.fecha, anio)), porDia = new Map(), minDia = new Map(), minMat = new Map(), cuantas = new Map(), entregas = Array(12).fill(0), carga = Array(12).fill(0), examenes = Array(12).fill(0), hechasMes = Array(12).fill(0);
    for (const t of hechas) { sumar(porDia, diaEntrega(t), 2); entregas[Number(diaEntrega(t).slice(5, 7)) - 1]++; if (t.materia) sumar(cuantas, t.materia); }
    for (const e of estudio) { sumar(porDia, e.fecha, e.min / 25); sumar(minDia, e.fecha, e.min); if (e.materia) sumar(minMat, e.materia, e.min); }
    // el mes más pesado: el que tenía más cosas para entregar, hechas o no
    for (const t of D.tareas) if (enAnio(t.fecha, anio)) { const m = Number(t.fecha.slice(5, 7)) - 1; carga[m]++; if (t.tipo === 'examen') examenes[m]++; if (t.hecha) hechasMes[m]++; }
    // la racha más larga de entregas seguidas a tiempo
    let racha = { n: 0 }, va = 0, desde = null; for (const t of conDia) { if (t.hechaEn <= t.fecha) { if (!va++) desde = t.hechaEn; if (va > racha.n) racha = { n: va, desde, hasta: t.hechaEn }; } else va = 0; }
    // días seguidos con estudio
    let seguidos = 0, s = 0, ayer = null; for (const f of [...minDia.keys()].sort()) { s = ayer && difDias(ayer, f) === 1 ? s + 1 : 1; ayer = f; seguidos = Math.max(seguidos, s); }
    const total = estudio.reduce((n, e) => n + e.min, 0), pesado = mayor(carga), largo = mayorClave(minDia), materia = mayorClave(cuantas.size ? cuantas : minMat);
    return { anio, entregas: hechas.length, porMes: entregas, mejorMes: mayor(entregas), aTiempo: conDia.filter(t => t.hechaEn <= t.fecha).length, conDia: conDia.length, racha, total, ratos: estudio.length, dias: minDia.size, seguidos, largo: largo && { f: largo, min: minDia.get(largo) },
      materia: materia && { n: materia, entregas: cuantas.get(materia) || 0, min: minMat.get(materia) || 0 }, carga, pesado: carga[pesado] ? { mes: pesado, n: carga[pesado], ex: examenes[pesado], hechas: hechasMes[pesado] } : null,
      porDia, mejorDia: mayorClave(porDia), primero: [...porDia.keys()].sort()[0] || null };
  }
  const horasTxt = m => (m < 60 ? [`${Math.round(m)}`, m === 1 ? 'minuto' : 'minutos'] : [`${Math.floor(m / 60)}`, Math.floor(m / 60) === 1 ? 'hora' : 'horas']);
  const diaMes = f => `${deIso(f).getDate()} de ${MESES[deIso(f).getMonth()]}`;

  // El cielo del año: cada arco es un mes (enero adentro, diciembre afuera) y cada estrella un día; brilla más entre más hiciste, y la roja es tu mejor día
  function dibujarCieloAnio({ punto, estrella }, cx, cy, R, d) {
    const hoy = hoyIso(); let prendidos = 0;
    for (let m = 0; m < 12; m++) { const n = new Date(d.anio, m + 1, 0).getDate(), r = R * (.33 + .67 * m / 11);
      for (let i = 0; i < n; i++) {
        const f = iso(new Date(d.anio, m, i + 1)), v = d.porDia.get(f) || 0, a = (-87 + 174 * i / (n - 1)) * Math.PI / 180, x = cx + r * Math.sin(a), y = cy - r * Math.cos(a);
        if (v) prendidos++; if (f === d.mejorDia) estrella(x, y, R * .042, '#ff4248'); else if (v) punto(x, y, R * (v <= 1 ? .0078 : v <= 3 ? .0112 : .0148), v <= 1 ? 'rgba(255,255,255,.72)' : '#fff'); else punto(x, y, R * .0044, `rgba(255,255,255,${f > hoy ? .12 : .3})`);
      } }
    return prendidos;
  }
  function dibujarAnio(lienzo, d) { // 1080 × 1920, el tamaño de los estados
    const p = pincel(lienzo), { x, W, punto, texto } = p, H = lienzo.height, [arriba, abajo] = [ESPACIO, [70, 32, 84]];
    x.fillStyle = css3(ESPACIO); x.fillRect(0, 0, W, H); p.cielo(1180, arriba, abajo);
    texto('Mi año en Punto', W / 2, 190, 44, TINTA.claro, 'center'); texto(String(d.anio), W / 2, 372, 200, '#fff', 'center', 800);
    dibujarCieloAnio(p, W / 2, 1010, 470, d); p.lomas(1000, 190, abajo);
    const [h, uh] = horasTxt(d.total), datos = [d.entregas && [String(d.entregas), d.entregas === 1 ? 'entrega' : 'entregas'], d.conDia && [`${Math.round(100 * d.aTiempo / d.conDia)}%`, 'a tiempo'], d.total && [h, `${uh} de estudio`], d.racha.n >= 2 && [String(d.racha.n), 'seguidas a tiempo']].filter(Boolean);
    const col = datos.length === 1 ? [W / 2] : [W * .29, W * .71]; datos.forEach(([n, t], i) => { const cx = datos.length === 3 && i === 2 ? W / 2 : col[i % col.length], y = 1345 + Math.floor(i / 2) * 212; texto(n, cx, y, 118, '#fff', 'center', 800); texto(t, cx, y + 52, 34, TINTA.tenue, 'center'); });
    if (d.pesado) texto(`Mi mes más pesado: ${MESES[d.pesado.mes]}`, W / 2, 1722, 38, TINTA.blanco, 'center', 600);
    punto(W / 2 - 58, 1818, 9, TINTA.rojo); texto('Punto', W / 2 - 34, 1830, 34, TINTA.tenue, 'left', 600);
  }
  const fraseAnio = d => [d.entregas && `${d.entregas} ${d.entregas === 1 ? 'entrega' : 'entregas'}`, d.conDia && `${Math.round(100 * d.aTiempo / d.conDia)}% a tiempo`, d.total && `${fmtMin(d.total)} de estudio`, d.racha.n >= 2 && `racha de ${d.racha.n} seguidas a tiempo`, d.pesado && `mes más pesado, ${MESES[d.pesado.mes]}`].filter(Boolean).join(', ');

  function pantallasAnio(d) {
    const barras = (l, marca) => { const max = Math.max(1, ...l); return `<div class="an-meses" role="img" aria-label="Por mes: ${l.map((n, i) => `${MESES[i]} ${n}`).join(', ')}">${l.map((n, i) => `<span class="${i === marca ? 'r' : ''}"><small>${n || ''}</small><i style="--h:${(n / max).toFixed(3)};--k:${i}"></i><em>${MESES[i][0].toUpperCase()}</em></span>`).join('')}</div>`; };
    const num = (n, u) => `<p class="an-num"><b data-cuenta="${n}">${n}</b> <span>${u}</span></p>`, P = [], mes0 = d.primero ? deIso(d.primero).getMonth() : 0;
    P.push(`<h2 class="an-t"><small>Tu año en Punto</small>${d.anio}</h2><canvas class="an-cielo" width="900" height="500" aria-hidden="true"></canvas>
      <p>Cada estrella es un día: brilla más entre más hiciste.${d.mejorDia ? ` La roja es tu mejor día, el <b>${diaMes(d.mejorDia)}</b>.` : ''}</p>${mes0 > 0 ? `<p class="an-chico">Cuenta lo que anotaste desde ${MESES[mes0]}.</p>` : ''}`);
    if (d.entregas) P.push(`<h2>Entregaste</h2>${num(d.entregas, d.entregas === 1 ? 'tarea o examen' : 'tareas y exámenes')}${barras(d.porMes, d.mejorMes)}
      <p>${d.conDia ? `<b>${Math.round(100 * d.aTiempo / d.conDia)}%</b> a tiempo. ` : ''}Tu mejor mes fue <b>${MESES[d.mejorMes]}</b>, con ${d.porMes[d.mejorMes]}.</p>`);
    if (d.racha.n >= 3) { const n = Math.min(14, d.racha.n), p = constelacion(n, d.anio * 131 + d.racha.n).map(([x, y]) => [20 + x * 320, 22 + y * 86]);
      P.push(`<h2>Tu mejor racha</h2>${num(d.racha.n, 'entregas seguidas a tiempo')}<svg class="an-cons" viewBox="0 0 360 130" aria-hidden="true"><path class="cons-l" d="M${p.map(q => q.map(v => v.toFixed(1)).join(' ')).join('L')}"/>${p.map(([x, y], i) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><path style="--k:${i}" d="${ESTRELLA}"/></g>`).join('')}</svg>
      <p>${d.racha.desde === d.racha.hasta ? `Todas el <b>${diaMes(d.racha.desde)}</b>.` : `Del <b>${diaMes(d.racha.desde)}</b> al <b>${diaMes(d.racha.hasta)}</b>.`}</p>`); }
    if (d.total) { const [h, u] = horasTxt(d.total), resto = Math.round(d.total % 60), dd = Math.floor(d.total / 1440), hh = Math.floor(d.total % 1440 / 60);
      P.push(`<h2>Estudiaste</h2>${num(h, `${u}${d.total >= 60 && resto ? ` y ${resto} min` : ''}`)}<ul class="an-lista"><li><b>${d.ratos}</b> ${d.ratos === 1 ? 'rato' : 'ratos'} en <b>${d.dias}</b> ${d.dias === 1 ? 'día' : 'días'}</li>${d.seguidos >= 2 ? `<li><b>${d.seguidos}</b> días seguidos, tu mejor racha de estudio</li>` : ''}<li>Tu día más largo: <b>${diaMes(d.largo.f)}</b>, ${fmtMin(d.largo.min)}</li></ul>
      ${dd ? `<p>Es como estudiar <b>${dd} ${dd === 1 ? 'día' : 'días'}${hh ? ` y ${hh} h` : ''}</b> sin parar.</p>` : ''}`); }
    if (d.materia) P.push(`<h2>Tu materia del año</h2><p class="an-nombre">${esc(d.materia.n)}</p><p>${[d.materia.entregas && `<b>${d.materia.entregas}</b> ${d.materia.entregas === 1 ? 'entrega' : 'entregas'}`, d.materia.min && `<b>${fmtMin(d.materia.min)}</b> de estudio`].filter(Boolean).join(' y ')}.</p>`);
    if (d.pesado) { const x = d.pesado, t = x.n - x.ex; P.push(`<h2>Tu mes más pesado</h2><p class="an-nombre">${mayus(MESES[x.mes])}</p>${barras(d.carga, x.mes)}<p>${[t && `<b>${t}</b> ${t === 1 ? 'tarea' : 'tareas'}`, x.ex && `<b>${x.ex}</b> ${x.ex === 1 ? 'examen' : 'exámenes'}`].filter(Boolean).join(' y ')}. ${x.hechas === x.n ? 'Lo entregaste todo.' : `Entregaste ${x.hechas} de ${x.n}.`}</p>`); }
    P.push(`<h2 class="sr-only">Para compartir</h2><canvas class="an-img" width="1080" height="1920" role="img" aria-label="Tu ${d.anio} en Punto: ${esc(fraseAnio(d))}."></canvas>
      <p class="an-chico">No lleva tu nombre, tus materias ni tu dinero.</p><button class="btn" data-an="compartir">Compartir imagen</button>`);
    return P;
  }

  let anioAbierto = false, cerrarAnio = () => {};
  function abrirAnio(anio, desde) {
    if (anioAbierto) return; const d = datosAnio(anio); if (!d.entregas && !d.total) return aviso(`Todavía no hay nada anotado en ${anio}.`);
    const P = pantallasAnio(d), n = P.length, el = document.createElement('div'), tapados = [...document.body.children].filter(x => x.id !== 'aviso' && !x.inert), idDesde = desde && desde.id, H0 = { ini: 360, fin: 1170 }; let i = 0, imagen = null, capa = 0;
    el.id = 'anio'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', `Tu ${anio} en Punto`); el.tabIndex = -1;
    el.innerHTML = `<div class="an-fondo" aria-hidden="true"><i></i><i></i><b class="cielo-estrellas"></b><b class="an-sol"></b><svg class="lomas" viewBox="0 0 400 74" preserveAspectRatio="none"><path class="l1" d="M0 26C46 2 92 4 142 22S238 46 288 22 366 2 400 14V74H0Z"/><path class="l2" d="M0 40C52 52 92 26 150 32S250 58 300 44 372 26 400 34V74H0Z"/><path class="l3" d="M0 62C70 44 128 52 190 60S320 66 400 50V75H0Z"/></svg></div>
      <div class="an-arriba"><div class="an-barras" aria-hidden="true">${P.map(() => '<i></i>').join('')}</div><button class="icono-btn" data-an="cerrar" aria-label="Cerrar">${ICO.abajo}</button></div>
      <div class="an-cuerpo" aria-live="polite"></div>
      <div class="an-nav"><button class="btn-chico" data-an="atras">Atrás</button><span></span><button class="btn-chico an-sig" data-an="sigue">Siguiente</button></div>`;
    const cuerpo = $('.an-cuerpo', el), fondos = $$('.an-fondo > i', el), quien = b => $(`[data-an="${b}"]`, el);
    const pintar = lado => {
      const k = n > 1 ? i / (n - 1) : 1, m = H0.ini - 60 + k * (H0.fin - H0.ini + 165), [a, b] = cieloEspacio(m, H0), dia = m >= H0.ini && m <= H0.fin;
      capa = 1 - capa; fondos[capa].style.backgroundImage = `linear-gradient(${css3(a)}, ${css3(b)} 78%), linear-gradient(rgb(7 6 15 / .76), rgb(7 6 15 / .66)), var(--via)`; fondos[capa].classList.add('on'); fondos[1 - capa].classList.remove('on');
      el.style.setProperty('--l1', css3(mezcla(b, ESPACIO, .5))); el.style.setProperty('--l2', css3(mezcla(b, ESPACIO, .76))); el.style.setProperty('--noche', dia ? 0 : 1); el.style.setProperty('--x', (dia || i ? k * 2 - 1 : -1).toFixed(3));
      cuerpo.innerHTML = `<div class="an-p an-p${i}">${P[i]}</div>`; $$('.an-barras i', el).forEach((x, j) => x.classList.toggle('on', j <= i)); $('.an-nav span', el).textContent = `${i + 1} de ${n}`;
      quien('atras').style.visibility = i ? '' : 'hidden'; quien('sigue').textContent = i < n - 1 ? 'Siguiente' : 'Listo'; el.scrollTop = 0; cuerpo.scrollTop = 0;
      const c = $('.an-cielo', cuerpo), g = $('.an-img', cuerpo);
      if (c) dibujarCieloAnio(pincel(c), 450, 482, 430, d);
      if (g) { dibujarAnio(g, d); imagen = new Promise(ok => g.toBlob(ok, 'image/png')); } // desde ahora: "Compartir" tiene que responder al toque
      if (menosMov) return;
      if (lado) cuerpo.firstElementChild.animate([{ opacity: 0, transform: `translateX(${34 * lado}px)` }, { opacity: 1, transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.9,.2,1)' });
      if (c) c.animate([{ clipPath: 'circle(6% at 50% 96%)' }, { clipPath: 'circle(112% at 50% 96%)' }], { duration: 1300, easing: 'cubic-bezier(.3,.7,.2,1)' });
      const e = $('[data-cuenta]', cuerpo), fin = e && Number(e.dataset.cuenta); if (e && fin > 1) { const t0 = performance.now(), paso = t => { const q = Math.min(1, (t - t0) / 800); e.textContent = Math.round(fin * (1 - Math.pow(1 - q, 3))); if (q < 1 && e.isConnected) requestAnimationFrame(paso); }; e.textContent = '0'; requestAnimationFrame(paso); }
    };
    const mover = p => { if (i + p < 0) return; if (i + p >= n) return cerrarAnio(); i += p; vibra(6); pintar(p); };
    const tecla = e => { if (e.key === 'Escape') { e.stopPropagation(); cerrarAnio(); } else if (e.key === 'ArrowRight') { e.preventDefault(); if (i < n - 1) mover(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); mover(-1); } };
    let x0 = null, y0 = 0, movio = false; // deslizar de lado también cambia de pantalla
    el.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; movio = false; });
    el.addEventListener('pointerup', e => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(e.clientY - y0) * 1.4) { movio = true; if (dx > 0 || i < n - 1) mover(dx < 0 ? 1 : -1); } });
    el.addEventListener('pointercancel', () => { x0 = null; });
    el.onclick = async e => {
      if (movio) { movio = false; return; } const b = e.target.closest('[data-an]');
      if (!b) { if (!e.target.closest('canvas.an-img') && !String(getSelection())) { if (e.clientX < innerWidth * .3) mover(-1); else if (i < n - 1) mover(1); } return; } // tocar la pantalla: a la izquierda regresa, lo demás avanza
      const q = b.dataset.an; if (q === 'cerrar') return cerrarAnio(); if (q === 'sigue') return mover(1); if (q === 'atras') return mover(-1);
      const img = await imagen; if (!img) return error('No se pudo hacer la imagen.');
      try { await compartirArchivo(`punto-${anio}.png`, img, 'image/png', `Mi ${anio}`); chispas(b); } catch (x) { if (x.name !== 'AbortError') aviso('No se pudo compartir.'); }
    };
    cerrarAnio = () => {
      if (!anioAbierto) return; anioAbierto = false; document.removeEventListener('keydown', tecla, true); tapados.forEach(x => { x.inert = false; }); document.documentElement.classList.remove('con-anio'); el.classList.add('sale'); historial();
      const volver = desde && desde.isConnected ? desde : idDesde && document.getElementById(idDesde); if (volver) volver.focus({ preventScroll: true });
      setTimeout(() => el.remove(), menosMov ? 0 : 260);
    };
    document.body.append(el); tapados.forEach(x => { x.inert = true; }); document.documentElement.classList.add('con-anio'); anioAbierto = true; document.addEventListener('keydown', tecla, true); pintar(0); el.focus({ preventScroll: true }); historial();
  }

  // ---------- por dónde se entra ----------
  // En Hoy sale solo, del 15 de diciembre al 15 de enero (se puede quitar). En Resumen está siempre.
  const temporadaAnio = h => (h.getMonth() === 11 && h.getDate() >= 15 ? h.getFullYear() : h.getMonth() === 0 && h.getDate() <= 15 ? h.getFullYear() - 1 : null);
  function avisoAnio() {
    const a = temporadaAnio(hoyD()); if (!a || D.ajustes.anioVisto === a || !aniosConDatos().includes(a)) return '';
    return `<div class="anio-aviso"><button class="anio-abre" id="ver-anio" data-anio="${a}"><i aria-hidden="true"></i><span><b>Tu ${a} en Punto</b><small>Tu año, estrella por estrella</small></span></button><button class="icono-btn" id="quitar-anio" aria-label="Quitar de Hoy">${CRUZ}</button></div>`;
  }
  const CRUZ = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  function conectarAvisoAnio() {
    const b = $('#ver-anio'), q = $('#quitar-anio'); if (!b) return; b.onclick = () => { vibra(8); abrirAnio(Number(b.dataset.anio), b); };
    q.onclick = () => { D.ajustes.anioVisto = Number(b.dataset.anio); guardar(); vibra(6); refrescar(); aviso('Listo. Lo sigues teniendo en Resumen.', { texto: 'Deshacer', accion: () => { D.ajustes.anioVisto = null; guardar(); if (seccion === 'hoy') refrescar(); } }); };
  }
  function tarjetaAnio() {
    const l = aniosConDatos(); return l.length ? `<section class="tarjeta anio-res"><h2>Tu año en Punto</h2><div>${l.map((a, i) => `<button class="btn-chico" data-ver-anio="${a}" id="anio-${a}">${i ? '' : 'Ver '}${a}</button>`).join('')}</div></section>` : '';
  }
  const conectarTarjetaAnio = () => $$('[data-ver-anio]').forEach(b => { b.onclick = () => { vibra(8); abrirAnio(Number(b.dataset.verAnio), b); }; });
