  // ---------- CIELO: la parte de arriba de Hoy ----------
  // El sol cruza el arco de tu día y las partes gruesas del arco son tus clases. De noche sale la luna, con la fase que toca.
  // Debajo del arco va la constelación de la semana: una estrella por cada entrega, y se unen las que ya entregaste.
  // Deslizando el dedo (o con las flechas) se recorre el día: el cielo cambia y dice qué tienes a esa hora.
  const ARCO = { x: 200, y: 282, r: 190, lado: 64.2 }; // centro, radio y grados del arco a cada lado, en un dibujo de 400 × 250
  const enArco = g => { const a = g * Math.PI / 180; return [ARCO.x + ARCO.r * Math.sin(a), ARCO.y - ARCO.r * Math.cos(a)]; };
  // el arco va de que amanece a que anochece; si una clase empieza antes o acaba después, se estira
  function horasSol(clases) { return { ini: Math.min(360, ...clases.map(c => aMin(c.ini))), fin: Math.max(1170, ...clases.map(c => aMin(c.fin))) }; }
  const gradosSol = (m, h) => -ARCO.lado + 2 * ARCO.lado * (m - h.ini) / (h.fin - h.ini);
  const gradosLuna = (m, h) => -ARCO.lado + 2 * ARCO.lado * ((m - h.fin + 1440) % 1440) / (1440 - h.fin + h.ini);
  // color de arriba y del horizonte según la hora. Todos son lo bastante oscuros para que el texto blanco se lea encima
  const TONOS = { noche: [[6, 7, 15], [16, 18, 38]], alba0: [[16, 20, 46], [92, 48, 62]], alba: [[29, 44, 86], [150, 74, 50]], manana: [[27, 66, 108], [74, 112, 140]], dia: [[26, 78, 128], [62, 116, 152]],
    tarde: [[33, 62, 100], [138, 94, 64]], ocaso: [[36, 28, 70], [164, 62, 44]], tarde0: [[17, 17, 42], [78, 34, 60]] };
  const mezcla = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  function colorCielo(m, h) {
    const { ini, fin } = h, k = [[ini - 80, 'noche'], [ini - 12, 'alba0'], [ini + 30, 'alba'], [ini + 140, 'manana'], [(ini + fin) / 2, 'dia'], [fin - 150, 'tarde'], [fin - 22, 'ocaso'], [fin + 35, 'tarde0'], [fin + 110, 'noche']];
    if (m <= k[0][0] || m >= k[8][0]) return TONOS.noche;
    const i = k.findIndex(x => x[0] > m), [a, b] = [k[i - 1], k[i]], t = (m - a[0]) / (b[0] - a[0]);
    return [0, 1].map(n => mezcla(TONOS[a[1]][n], TONOS[b[1]][n], t));
  }
  // el espacio es negro. El color solo está en el planeta: azul en la orilla y naranja cuando el sol sale o se mete
  const gris = ([r, g, b], k) => { const v = (.3 * r + .59 * g + .11 * b) * k; return [v * .97, v * .98, v * 1.07].map(Math.round); };
  const cieloNegro = (m, h) => { const [a, b] = colorCielo(m, h); return [gris(a, .12), gris(b, .36)]; };
  // la luz de atrás del horizonte: azul de día, naranja cuando el sol sale o se mete y casi nada de noche
  const resplandor = (m, h) => { const cerca = Math.min(Math.abs(m - h.ini), Math.abs(m - h.fin)) / 80, k = Math.max(0, 1 - cerca), dia = m > h.ini && m < h.fin ? Math.min(1, cerca) : 0; return `${mezcla([70, 130, 255], [255, 138, 66], k).join(' ')} / ${(.06 + .06 * dia + .16 * k).toFixed(3)}`; };
  const css3 = c => `rgb(${c.join(',')})`;
  // el sol es blanco; cerca del horizonte se pone tibio, él y su resplandor
  const tibieza = (m, h) => { const k = Math.max(0, 1 - Math.min(Math.abs(m - h.ini), Math.abs(m - h.fin)) / 95); return { '--disco': css3(mezcla([255, 255, 255], [255, 222, 184], k)), '--aura': mezcla([255, 240, 214], [255, 158, 82], k).join(' ') }; };
  // la luz que cae sobre la superficie de la luna: blanca de día, tibia cuando el sol sale o se mete, y casi nada de noche
  const luzSuelo = (m, h) => { const cerca = Math.min(Math.abs(m - h.ini), Math.abs(m - h.fin)) / 95, k = Math.max(0, 1 - cerca), dia = m > h.ini && m < h.fin; return mezcla(dia ? [255, 255, 255] : [138, 140, 148], [255, 178, 120], Math.min(1, k * 1.25)).join(' '); };

  // fase de la luna: días desde una luna nueva conocida (6 ene 2000, 18:14 UTC) entre lo que dura una vuelta
  const faseLuna = (d = new Date()) => { const v = (d - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588853; return v - Math.floor(v); };
  // la luna de verdad: apenas se ve la parte oscura, y la línea de sombra es suave. El primer trazo es la fase exacta; el segundo la lleva hasta afuera para que la orilla quede nítida
  let nLuna = 0;
  function lunaReal(f) {
    const id = `luna${nLuna = (nLuna + 1) % 40}`, k = Math.cos(2 * Math.PI * f), crece = f < .5;
    return `<mask id="${id}" x="-1.1" y="-1.1" width="2.2" height="2.2" maskUnits="userSpaceOnUse"><g fill="#fff" filter="url(#f-suave)"><path d="${trazoLuna(f)}"/><path d="M0-1.3A1.3 1.3 0 0 ${crece ? 1 : 0} 0 1.3L0 1A${Math.abs(k).toFixed(3)} 1 0 0 ${(k > 0) === crece ? 0 : 1} 0-1Z"/></g></mask><use href="#a-luna" opacity=".1"/><g mask="url(#${id})"><use href="#a-luna"/></g>`;
  }
  const nombreLuna = f => (f < .03 || f > .97 ? 'luna nueva' : f < .22 ? 'luna creciente' : f < .28 ? 'cuarto creciente' : f < .47 ? 'luna creciente' : f < .53 ? 'luna llena' : f < .72 ? 'luna menguante' : f < .78 ? 'cuarto menguante' : 'luna menguante');
  function trazoLuna(f) { // la parte iluminada, en un círculo de radio 1: media orilla y de regreso por la línea de sombra
    const k = Math.cos(2 * Math.PI * f), crece = f < .5;
    return `M0-1A1 1 0 0 ${crece ? 1 : 0} 0 1A${Math.abs(k).toFixed(3)} 1 0 0 ${(k > 0) === crece ? 0 : 1} 0-1`;
  }

  // Constelación: n estrellas de izquierda a derecha. La semilla es la semana, así que cada una tiene su propio dibujo y siempre es el mismo.
  const TOPE_ESTRELLAS = 12;
  function constelacion(n, semilla) {
    let s = semilla % 2147483646 + 1; const azar = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 4; i++) azar();
    let y = azar(); return Array.from({ length: n }, (_, i) => { y = y > .5 ? azar() * .42 : .58 + azar() * .42; return [(i + .5 + (azar() - .5) * .5) / n, y]; });
  }
  // la acomoda debajo de un arco (centro cx, cy y radio r), de x0 a x1: cada estrella queda entre el arco, con su aire, y el piso
  const bajoArco = (p, { cx, cy, r, x0, x1, aire, piso }) => p.map(([u, v]) => { const x = x0 + u * (x1 - x0), y = Math.max(cy - r + aire * 1.1, cy - Math.sqrt(r * r - (x - cx) ** 2) + aire); return [x, y + v * (piso - y)]; });
  const semillaSemana = f => Math.round(deIso(f).getTime() / 864e5) * 7919;
  const ESTRELLA = 'M0-1Q.13-.13 1 0Q.13.13 0 1Q-.13.13-1 0Q-.13-.13 0-1'; // cuatro picos, radio 1
  // entregas que vencen esta semana (la misma cuenta que en Tareas y en la imagen de la semana)
  function entregasSemana() {
    const h = hoyD(), lunes = iso(masDias(h, -((h.getDay() + 6) % 7))), domingo = iso(masDias(deIso(lunes), 6)), s = D.tareas.filter(t => t.fecha >= lunes && t.fecha <= domingo);
    return { lunes, de: s.length, hechas: s.filter(t => t.hecha).length };
  }
  // si hay más entregas que estrellas, se prende la parte que corresponde (y la última, solo cuando ya entregaste todo)
  const prendidas = (hechas, de) => (de <= TOPE_ESTRELLAS ? hechas : hechas >= de ? TOPE_ESTRELLAS : Math.min(TOPE_ESTRELLAS - 1, Math.max(hechas ? 1 : 0, Math.floor(TOPE_ESTRELLAS * hechas / de))));
  function svgConstelacion(e) {
    const n = Math.min(TOPE_ESTRELLAS, e.de); if (!n) return '';
    const on = prendidas(e.hechas, e.de), p = bajoArco(constelacion(n, semillaSemana(e.lunes)), { cx: ARCO.x, cy: ARCO.y, r: ARCO.r, x0: 100, x1: 300, aire: 32, piso: 170 });
    return `<g class="cons">${on > 1 ? `<path class="cons-l" d="M${p.slice(0, on).map(q => q.map(v => v.toFixed(1)).join(' ')).join('L')}"/>` : ''}${p.map(([x, y], i) => (i < on ? `<path class="on" d="${ESTRELLA}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})scale(7)"/>` : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.9"/>`)).join('')}</g>`;
  }

  // qué hay a cierta hora de hoy
  function queHay(m, clases) {
    const c = clases.find(x => aMin(x.ini) <= m && m < aMin(x.fin)); if (c) return { t: c.materia, s: c.salon, id: c.id };
    if (!clases.length) return { t: 'Hoy no tienes clases' };
    const sig = clases.find(x => aMin(x.ini) > m); if (!sig) return { t: 'Ya no tienes clases' };
    return { t: sig === clases[0] ? `Entras a las ${horaCorta(sig.ini)}` : `Libre hasta las ${horaCorta(sig.ini)}` };
  }
  let cieloHora = null, tCielo = 0; // hora que se está viendo al deslizar (null: la de verdad)
  const horaTxt = m => `${Math.floor(m / 60)}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
  // todo lo que cambia con la hora; se usa al dibujar y al mover
  function estadoCielo(m) {
    const clases = clasesDel(diaSemana()), h = horasSol(clases), [arriba, abajo] = cieloNegro(m, h), dia = m >= h.ini && m <= h.fin, q = queHay(m, clases), falta = dia ? 0 : Math.min(1, Math.min(Math.abs(m - h.fin), Math.abs(h.ini - m)) / 70);
    return { h, clases, dia, q, luz: luzTierra(m, h), vars: { ...tibieza(m, h), '--ca': css3(arriba), '--cb': css3(abajo), '--halo': resplandor(m, h), '--luz': luzSuelo(m, h), '--sol': `${gradosSol(m, h).toFixed(2)}deg`, '--cola': Math.max(0, Math.min(1, ((dia ? gradosSol(m, h) : gradosLuna(m, h)) + ARCO.lado) / 26)).toFixed(2), '--luna': `${gradosLuna(m, h).toFixed(2)}deg`, '--noche': falta.toFixed(2) },
      dice: `${horaTxt(m)}. ${q.t}${q.s ? `, ${q.s}` : ''}` };
  }
  const CIELO_VISTO = 'punto-cielo-visto'; let cieloVisto = false; try { cieloVisto = !!localStorage.getItem(CIELO_VISTO); } catch (e) { /* sin almacenamiento */ }
  // la Tierra: aquí va la foto fija y encima el lienzo que gira (12-tierra.js). Los lugares que se construyen están en la luna.
  const HORIZONTE = '<i class="suelo lomas" aria-hidden="true"></i>', SUELO_LUNA = '<i class="suelo lunar lomas" aria-hidden="true"></i>';
  function cieloHoy() {
    cieloHora = null; clearTimeout(tCielo);
    const m = minutosAhora(), e = estadoCielo(m), s = entregasSemana(), p = g => enArco(g).map(v => v.toFixed(1)).join(' ');
    const tramo = c => { const a = aMin(c.ini), b = aMin(c.fin), ga = gradosSol(a, e.h), gb = gradosSol(b, e.h), aire = Math.min(1.3, (gb - ga) / 4); return `<path class="ar-c ${b <= m ? 'paso' : a <= m ? 'va' : ''}" data-ini="${a}" data-fin="${b}" d="M${p(ga + aire)}A190 190 0 0 1 ${p(gb - aire)}"/>`; };
    return `<div class="cielo ${e.dia ? '' : 'es-noche'}" id="cielo" role="slider" tabindex="0" aria-label="Recorrer tu día" aria-valuemin="0" aria-valuemax="1439" aria-valuenow="${Math.floor(m)}" aria-valuetext="${esc(e.dice)}" style="${Object.entries(e.vars).map(x => x.join(':')).join(';')}">
        <i class="cielo-estrellas" aria-hidden="true"></i><i class="fugaz" aria-hidden="true"></i>
        <div class="cielo-arco" aria-hidden="true">
          <svg viewBox="0 0 400 250"><path class="ar" d="M${p(-ARCO.lado)}A190 190 0 0 1 ${p(ARCO.lado)}"/>${e.clases.map(tramo).join('')}${svgConstelacion(s)}</svg>
          ${astros()}
          <p class="cielo-lee"><b class="dot"></b><span></span></p>
        </div>
        ${HORIZONTE}
      </div>`;
  }
  // la estrella va dibujada: escrita como letra obliga a buscar otra fuente y Hoy tarda más en abrir
  function notaCielo() {
    const s = entregasSemana(), ayuda = cieloVisto ? '' : 'Desliza el dedo por el cielo para ver tu día.', t = s.de ? `<svg viewBox="-1 -1 2 2" aria-hidden="true"><path d="${ESTRELLA}"/></svg> ${s.hechas} de ${s.de} ${s.de === 1 ? 'entrega' : 'entregas'} de esta semana` : '';
    return t || ayuda ? `<p class="cielo-nota">${[t, ayuda].filter(Boolean).join('<br>')}</p>` : '';
  }
  // mueve el cielo a una hora sin volver a dibujarlo
  function moverCielo(m = minutosAhora(), leer = false) {
    const c = $('#cielo'); if (!c) return; const e = estadoCielo(m);
    for (const k in e.vars) if (c.style.getPropertyValue(k) !== e.vars[k]) c.style.setProperty(k, e.vars[k]); alumbrar('app', { ...e.luz, extra: (m - minutosAhora()) * .06 }); if (cieloHora !== null) moverTierra();
    c.classList.toggle('es-noche', !e.dia); pintarFranja(); c.setAttribute('aria-valuenow', Math.floor(m)); c.setAttribute('aria-valuetext', e.dice);
    if (leer) { $('.cielo-lee b', c).textContent = horaTxt(m); $('.cielo-lee span', c).textContent = e.q.t + (e.q.s ? ` · ${e.q.s}` : ''); }
    else $$('.ar-c', c).forEach(x => { x.classList.toggle('paso', x.dataset.fin <= m); x.classList.toggle('va', x.dataset.ini <= m && m < x.dataset.fin); });
    return e.q;
  }
  // deja de recorrer y el sol regresa a su lugar
  function soltarCielo() {
    clearTimeout(tCielo); const c = $('#cielo'); if (cieloHora === null) return; const de = cieloHora, a = minutosAhora(); cieloHora = null; if (!c) return;
    c.classList.remove('leyendo'); if (menosMov || document.hidden) return void moverCielo();
    const t0 = performance.now(), dur = Math.min(900, 350 + Math.abs(a - de)), paso = t => { if (cieloHora !== null || !c.isConnected) return; const k = Math.min(1, (t - t0) / dur), s = 1 - Math.pow(1 - k, 3); if (k < 1) { moverCielo(de + (a - de) * s); requestAnimationFrame(paso); } else moverCielo(); };
    requestAnimationFrame(paso);
  }
  function conectarCielo() {
    const c = $('#cielo'); if (!c || c.onpointerdown) return; let x0 = 0, y0 = 0, toca = false, clase = null;
    const ver = m => {
      m = Math.max(0, Math.min(1439, Math.round(m))); clearTimeout(tCielo); if (cieloHora === null) { c.classList.add('leyendo'); clase = null; } cieloHora = m; const q = moverCielo(m, true);
      if ((q.id || '') !== (clase || '')) { if (clase !== null) vibra(5); clase = q.id || ''; }
      if (!cieloVisto) { cieloVisto = true; try { localStorage.setItem(CIELO_VISTO, '1'); } catch (e) { /* sin almacenamiento */ } }
    };
    // el sol queda bajo el dedo; pasando las orillas del arco sigue la noche
    const enX = x => { const r = $('.cielo-arco', c).getBoundingClientRect(), h = horasSol(clasesDel(diaSemana())), u = ((x - r.left) / r.width * 400 - ARCO.x) / ARCO.r, tope = Math.sin(ARCO.lado * Math.PI / 180), v = c.getBoundingClientRect(), orilla = Math.max(8, (x > r.left + r.width / 2 ? v.right - r.right : r.left - v.left) / r.width * 400 + 29) / ARCO.r;
      if (Math.abs(u) <= tope) return h.ini + (Math.asin(u) * 180 / Math.PI + ARCO.lado) / (2 * ARCO.lado) * (h.fin - h.ini);
      const k = Math.min(1, (Math.abs(u) - tope) / orilla); return u > 0 ? h.fin + k * (1439 - h.fin) : h.ini - k * Math.min(h.ini, 150); };
    c.onpointerdown = e => { if (e.button > 0) return; x0 = e.clientX; y0 = e.clientY; toca = true; };
    c.onpointermove = e => { if (!toca) return; if (cieloHora === null || !c.hasPointerCapture(e.pointerId)) { if (Math.abs(e.clientX - x0) < 7) return; try { c.setPointerCapture(e.pointerId); } catch (x) { /* ya se soltó */ } } ver(enX(e.clientX)); };
    c.onpointerup = e => { if (!toca) return; toca = false; if (Math.abs(e.clientX - x0) < 7 && Math.abs(e.clientY - y0) < 7) { vibra(6); ver(enX(e.clientX)); } if (cieloHora !== null) tCielo = setTimeout(soltarCielo, 1900); };
    c.onpointercancel = () => { toca = false; soltarCielo(); };
    c.onkeydown = e => {
      const m = cieloHora === null ? minutosAhora() : cieloHora, paso = { ArrowRight: 15, ArrowUp: 15, ArrowLeft: -15, ArrowDown: -15, PageUp: 60, PageDown: -60 }[e.key];
      if (e.key === 'Escape' && cieloHora !== null) { e.stopPropagation(); return soltarCielo(); }
      if (paso) ver(paso > 0 ? Math.floor(m / 15) * 15 + paso : Math.ceil(m / 15) * 15 + paso); else if (e.key === 'Home') ver(0); else if (e.key === 'End') ver(1439); else return; e.preventDefault();
    };
    c.onblur = soltarCielo;
  }
