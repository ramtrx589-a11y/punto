  // ---------- TEMPORIZADOR DE ESTUDIO ----------
  // Ratos de estudio (25 min por omisión) con descanso. Se guarda la hora de fin, así sigue contando aunque cierres la app;
  // la pantalla se mantiene prendida mientras ves el reloj. Al terminar se anota el tiempo estudiado.
  let enfoqueAbierto = false, tEnfoque = 0, candadoPantalla = null, puntosPrendidos = -1;
  const PUNTOS = 60;
  const restanteMs = () => { const t = D.ajustes.temporizador; if (!t) return 0; return Math.max(0, t.pausa ? t.fin - t.pausa : t.fin - Date.now()); };
  const relojTxt = ms => { const s = Math.ceil(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  const horaDe = ms => { const d = new Date(ms); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
  function semanaEstudio() {
    const h = hoyD(), lunes = masDias(h, -((h.getDay() + 6) % 7)), dias = Array.from({ length: 7 }, (_, i) => iso(masDias(lunes, i)));
    const porDia = dias.map(f => D.estudio.filter(e => e.fecha === f).reduce((s, e) => s + e.min, 0));
    return { dias, porDia, total: porDia.reduce((a, b) => a + b, 0), hoy: iso(h) };
  }
  function tarjetaEstudio() {
    const { dias, porDia, total, hoy } = semanaEstudio(), max = Math.max(60, ...porDia), t = D.ajustes.temporizador, a = D.ajustes;
    return `<section class="tarjeta estudio"><h2>Estudiar <span>${total ? `${fmtMin(total)} esta semana` : 'Ratos cortos, sin distracciones'}</span></h2>
      <div class="estudio-semana" aria-label="Minutos estudiados por día esta semana">${porDia.map((m, i) => `<span class="${dias[i] === hoy ? 'hoy' : ''} ${m ? 'con' : ''}" title="${fmtMin(m)}"><i style="--h:${(m / max).toFixed(3)};--k:${i}"></i><small>${'LMMJVSD'[i]}</small></span>`).join('')}</div>
      ${t ? `<button class="btn" id="est-ver">${t.descanso ? 'En descanso' : 'Estudiando'} · ${t.pausa ? 'en pausa' : `termina a las ${horaDe(t.fin)}`}</button>`
        : `<button class="btn" id="est-ir">Empezar ${a.enfoqueMin} min${tMateria ? ` de ${esc(tMateria)}` : ''}</button>`}
    </section>`;
  }
  function conectarEstudio() {
    const a = $('#est-ir'); if (a) a.onclick = () => empezarEnfoque(D.ajustes.enfoqueMin, tMateria, false);
    const b = $('#est-ver'); if (b) b.onclick = abrirEnfoque;
  }
  function empezarEnfoque(min, materia, descanso) {
    D.ajustes.temporizador = { fin: Date.now() + min * 60000, min, materia: materia || null, pausa: null, descanso: !!descanso };
    guardar(); vibra([10, 40, 10]); puntosPrendidos = -1; abrirEnfoque();
  }
  // capa de pantalla completa con el reloj de puntos
  function capaEnfoque() {
    let el = $('#enfoque'); if (el) return el;
    el = document.createElement('div'); el.id = 'enfoque'; el.className = 'enfoque'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Temporizador de estudio');
    document.body.appendChild(el);
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-e]'); if (!b) return;
      const t = D.ajustes.temporizador, acc = b.dataset.e; vibra(8);
      if (acc === 'cerrar') cerrarEnfoque();
      else if (acc === 'pausa' && t) { if (t.pausa) { t.fin += Date.now() - t.pausa; t.pausa = null; } else t.pausa = Date.now(); guardar(); pintarEnfoque(true); }
      else if (acc === 'terminar') terminarEnfoque(false);
      else if (acc === 'descanso') empezarEnfoque(D.ajustes.descansoMin, null, true);
      else if (acc === 'otra') empezarEnfoque(D.ajustes.enfoqueMin, el.dataset.materia || null, false);
      else if (acc === 'mas5' && t) { t.fin += 5 * 60000; t.min += 5; guardar(); pintarEnfoque(true); }
    });
    return el;
  }
  function abrirEnfoque() {
    const el = capaEnfoque(); el.hidden = false; enfoqueAbierto = true; puntosPrendidos = -1;
    requestAnimationFrame(() => requestAnimationFrame(() => { if (enfoqueAbierto) el.classList.add('abierto'); }));
    pintarEnfoque(true); clearInterval(tEnfoque); tEnfoque = setInterval(() => pintarEnfoque(false), 250);
    mantenerPantalla(); historial();
  }
  function cerrarEnfoque() {
    const el = $('#enfoque'); if (!el || !enfoqueAbierto) return;
    enfoqueAbierto = false; el.classList.remove('abierto'); clearInterval(tEnfoque); soltarPantalla();
    setTimeout(() => { if (!enfoqueAbierto) { el.hidden = true; el.innerHTML = ''; } }, 360);
    historial(); if (seccion) refrescar();
  }
  async function mantenerPantalla() { if (NATIVO) return NATIVO.pantalla(true); try { if ('wakeLock' in navigator && !candadoPantalla && !document.hidden) { candadoPantalla = await navigator.wakeLock.request('screen'); candadoPantalla.addEventListener('release', () => { candadoPantalla = null; }); } } catch (e) { candadoPantalla = null; } }
  function soltarPantalla() { if (NATIVO) NATIVO.pantalla(false); if (candadoPantalla) { candadoPantalla.release().catch(() => {}); candadoPantalla = null; } }
  function anilloEnfoque() {
    let p = ''; const r = 96;
    for (let i = 0; i < PUNTOS; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / PUNTOS; p += `<circle cx="${(110 + r * Math.cos(a)).toFixed(1)}" cy="${(110 + r * Math.sin(a)).toFixed(1)}" r="3.4" style="--k:${i}"/>`; }
    return `<svg class="enfoque-anillo" viewBox="0 0 220 220" aria-hidden="true">${p}</svg>`;
  }
  // mientras estudias cae la tarde allá abajo: cuando acabas ya es de noche y se prendieron las ciudades. En el descanso sale la luna.
  const CIELO_ENFOQUE = `<div class="enf-cielo" aria-hidden="true"><i class="cielo-estrellas"></i><i class="enf-astro"><b class="astro"><svg viewBox="-1 -1 2 2"><use class="d-sol" href="#a-eclipse"/><use class="d-luna" href="#a-luna"/></svg></b></i>${HORIZONTE}</div>`;
  function atardecer(el, p, descanso) {
    p = Math.max(0, Math.min(1, p)); const h = { ini: 360, fin: 1170 }, [a, b] = cieloNegro(descanso ? 0 : 930 + 280 * p, h), v = { '--ca': css3(a), '--cb': css3(b), '--halo': resplandor(descanso ? 0 : 930 + 280 * p, h), '--luz': luzSuelo(descanso ? 0 : 930 + 280 * p, h), '--noche': descanso ? 1 : Math.max(0, p * 3 - 2).toFixed(2), '--baja': (descanso ? 1 - p : p).toFixed(3) };
    for (const k in v) el.style.setProperty(k, v[k]); alumbrar('reloj', descanso ? { sol: 175, alba: 0, brillo: 0 } : { sol: 8 + 112 * p, alba: Math.max(0, 1 - Math.abs(p - .55) / .35), brillo: .15 + .75 * Math.max(0, 1 - Math.abs(p - .55) / .35) }); el.classList.toggle('es-descanso', !!descanso);
  }
  // el eclipse va justo atrás del anillo, quede donde quede según la pantalla y el tamaño de letra
  function centrarEclipse() {
    const el = $('#enfoque'), r = el && el.querySelector('.enfoque-reloj'), a = el && el.querySelector('.enf-astro'); if (!r || !a) return;
    const f = el.getBoundingClientRect(), q = r.getBoundingClientRect(); if (f.height) a.style.setProperty('--cy', `${((q.top + q.height / 2 - f.top) / f.height * 100).toFixed(2)}%`);
  }
  addEventListener('resize', centrarEclipse);
  function pintarEnfoque(todo) {
    const el = $('#enfoque'), t = D.ajustes.temporizador; if (!el || !enfoqueAbierto) return;
    if (!t) { if (todo || !el.querySelector('.enfoque-fin')) el.innerHTML = el.dataset.final || ''; return; }
    const ms = restanteMs();
    if (ms <= 0 && !t.pausa) return terminarEnfoque(true);
    if (todo || !el.querySelector('.enfoque-tiempo')) {
      el.innerHTML = `${CIELO_ENFOQUE}<button class="icono-btn enfoque-cerrar" data-e="cerrar" aria-label="Minimizar el reloj">${ICO.abajo}</button>
        <span class="enfoque-et">${t.descanso ? 'Descanso' : t.materia ? `Estudiando ${esc(t.materia)}` : 'Estudiando'}</span>
        <div class="enfoque-reloj ${t.descanso ? 'descanso' : ''}">${anilloEnfoque()}<b class="dot enfoque-tiempo" role="timer" aria-live="off">${relojTxt(ms)}</b><small class="enfoque-sub">${t.pausa ? 'En pausa' : `Termina a las ${horaDe(t.fin)}`}</small></div>
        <div class="enfoque-btns"><button class="btn sec" data-e="pausa">${t.pausa ? 'Seguir' : 'Pausa'}</button><button class="btn sec" data-e="mas5">+5 min</button><button class="btn peligro" data-e="terminar">Terminar</button></div>`;
      el.classList.toggle('en-pausa', !!t.pausa); puntosPrendidos = -1;
    }
    $('.enfoque-tiempo', el).textContent = relojTxt(ms);
    const n = Math.ceil((PUNTOS * ms) / (t.min * 60000));
    if (n !== puntosPrendidos) { $$('.enfoque-anillo circle', el).forEach((c, i) => { c.classList.toggle('on', i < n); c.classList.toggle('pulso', i === n - 1); }); puntosPrendidos = n; atardecer(el, 1 - ms / (t.min * 60000), t.descanso); centrarEclipse(); }
  }
  function terminarEnfoque(completo) {
    const t = D.ajustes.temporizador; if (!t) return;
    const hecho = completo ? t.min : Math.floor((t.min * 60000 - restanteMs()) / 60000);
    D.ajustes.temporizador = null;
    if (!t.descanso && hecho >= 1) D.estudio.push({ id: uid(), fecha: hoyIso(), min: hecho, materia: t.materia || null });
    guardar();
    const el = capaEnfoque(); if (!enfoqueAbierto) { el.hidden = false; enfoqueAbierto = true; requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('abierto'))); historial(); }
    clearInterval(tEnfoque); soltarPantalla(); el.classList.remove('en-pausa'); el.dataset.materia = t.materia || '';
    const semana = semanaEstudio().total;
    atardecer(el, 1, t.descanso); el.dataset.final = el.innerHTML = `${CIELO_ENFOQUE}<button class="icono-btn enfoque-cerrar" data-e="cerrar" aria-label="Cerrar">${ICO.abajo}</button>
      <div class="enfoque-fin">${glifo(t.descanso ? 'horario' : 'tareas')}
        <b>${t.descanso ? 'Se acabó el descanso' : hecho >= 1 ? `¡Listo! ${fmtMin(hecho)}${t.materia ? ` de ${esc(t.materia)}` : ''}` : 'Terminaste antes de un minuto'}</b>
        <p class="tenue">${t.descanso ? '¿Le seguimos?' : semana ? `Esta semana llevas ${fmtMin(semana)} de estudio.` : ''}</p></div>
      <div class="enfoque-btns">${t.descanso ? '' : `<button class="btn" data-e="descanso">Descansar ${D.ajustes.descansoMin} min</button>`}<button class="btn ${t.descanso ? '' : 'sec'}" data-e="otra">Estudiar otros ${D.ajustes.enfoqueMin} min</button><button class="btn sec" data-e="cerrar">Cerrar</button></div>`;
    if (completo) { vibra([180, 90, 180, 90, 260]); setTimeout(() => chispas($('.enfoque-fin', el), 26), 200); }
  }
  // al volver a la app o cada rato: si el tiempo ya se acabó, enseña que terminaste
  function revisarEnfoque() {
    const t = D.ajustes.temporizador; if (!t || bloqueada) return;
    if (restanteMs() <= 0 && !t.pausa) { if (!enfoqueAbierto) abrirEnfoque(); else terminarEnfoque(true); }
    else if (enfoqueAbierto) mantenerPantalla();
  }
