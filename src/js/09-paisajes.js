  // ---------- PAISAJES: cada sección es otro lugar bajo el mismo cielo ----------
  // El sol y la luna son los de Hoy, a la misma hora. Lo que cambia es el lugar, y siempre está hecho con tus datos:
  //   Tareas: estrellas (la más baja es la que sigue) · Personal: una base lunar (al terminar algo se prende su cúpula) · Horario: la órbita del día
  //   Calificaciones: montañas (la nieve empieza donde pasas) · Dinero: la línea de tu saldo de 30 días, con un velero en hoy
  //   Cumpleaños: planetas (el que sigue es rojo y trae anillo) · Resumen: una ciudad (una ventana prendida por cada cosa que hiciste ese día) · Ajustes: las lunas de esta semana
  // Son de línea fina sobre negro. El único color es el rojo: marca hoy, lo que sigue o lo urgente.
  // Todo va en un dibujo de 400 × 168. Deslizando el dedo se lee cada cosa, igual que en Hoy.
  const ESC_ARCO = { x: 200, y: 233, r: 211 }, dec1 = v => v.toFixed(1);
  // la estela que deja atrás en su órbita: va en el mismo brazo, así que se mueve con él sin volver a dibujarse
  const ESTELA = `<svg class="estela" viewBox="-1 -1.04 1 .75"><path d="M0-1A1 1 0 0 0-.94-.34"/><path class="fina" d="M0-1A1 1 0 0 0-.94-.34"/>${[[-9, .016], [-15, -.02], [-22, .024], [-31, -.014], [-41, .02]].map(([g, d], i) => { const a = g * Math.PI / 180, r = 1 + d; return `<circle cx="${(r * Math.sin(a)).toFixed(3)}" cy="${(-r * Math.cos(a)).toFixed(3)}" r="${(.0052 - i * .0006).toFixed(4)}" opacity="${(.8 - i * .14).toFixed(2)}"/>`; }).join('')}</svg>`;
  const astros = () => `<div class="esc-astro" aria-hidden="true"><i class="brazo sol">${ESTELA}<b class="astro"><svg viewBox="-1 -1 2 2"><use href="#a-sol"/></svg></b></i><i class="brazo luna">${ESTELA}<b class="astro"><svg viewBox="-1 -1 2 2">${lunaReal(faseLuna())}</svg></b></i></div>`;
  // número entre 0 y 1 que siempre es el mismo para el mismo texto: acomoda cada dibujo sin que brinque al refrescar
  const suerte = (s, n = 0) => { let h = 2166136261 ^ n; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };

  // El cielo de este momento, para toda la app: secciones, PIN y las líneas de cada dibujo, que siempre resaltan contra él
  let cieloPuesto = '';
  function pintarCielo() {
    const m = minutosAhora(), e = estadoCielo(m), b = cieloNegro(m, e.h)[1], linea = k => css3(mezcla(b, [255, 255, 255], k)), v = { ...e.vars, '--m1': linea(.5), '--casa': linea(.44), '--agua': linea(.34) };
    const clave = JSON.stringify(v), r = document.documentElement; if (clave === cieloPuesto) return; cieloPuesto = clave;
    for (const k in v) r.style.setProperty(k, v[k]);
    if (cieloHora === null) alumbrar('app', { ...e.luz, extra: 0 });
    r.classList.toggle('noche', !e.dia);
  }

  const EN_LA_LUNA = ['pueblo', 'montes', 'ciudad'];
  let escenaAhora = null, tNota = 0;
  function escena(tipo, { titulo, sub = '', botones = '', centro = '', dibujo = '', puntos = [], nota = '', que = '', astro = true }) {
    escenaAhora = { puntos, nota, i: -1 };
    return `<header class="escena es-${tipo}">
        <i class="cielo-estrellas" aria-hidden="true"></i>
        <div class="cab"><div><h1>${titulo}</h1><p>${sub}</p></div>${botones}</div>${centro}
        <div class="esc-lienzo" ${puntos.length ? `id="lienzo" role="slider" tabindex="0" aria-label="${que}" aria-valuemin="1" aria-valuemax="${puntos.length}" aria-valuenow="1" aria-valuetext="${esc(`${puntos[0].t}. ${puntos[0].s}`)}"` : ''}>
          ${astro ? astros() : ''}<div class="esc-lugar" aria-hidden="true"><svg class="esc-dib" viewBox="0 0 400 168">${tipo === 'pueblo' || tipo === 'ciudad' ? '<use class="lejana" href="#a-tierra" transform="translate(334 62)scale(15)"/>' : ''}${dibujo}</svg>${tipo === 'mar' ? '' : EN_LA_LUNA.includes(tipo) ? SUELO_LUNA : HORIZONTE}</div>${puntos.length ? '<i class="esc-marca" aria-hidden="true"></i>' : ''}
        </div>
      </header>
      ${nota ? `<p class="esc-nota" id="esc-nota">${nota}</p>` : ''}`;
  }
  // deslizar el dedo (o las flechas) va diciendo qué es cada cosa del paisaje
  function conectarEscena() {
    const c = $('#lienzo'), E = escenaAhora; if (!c || !E) return; const nota = $('#esc-nota'), marca = $('.esc-marca', c), P = E.puntos; let x0 = 0, y0 = 0, toca = false;
    const soltar = () => { clearTimeout(tNota); if (E.i < 0) return; E.i = -1; c.classList.remove('leyendo'); if (nota) nota.innerHTML = E.nota; };
    const ver = i => {
      clearTimeout(tNota); i = Math.max(0, Math.min(P.length - 1, i)); if (i === E.i) return; if (E.i >= 0) vibra(5); E.i = i; const p = P[i], k = c.clientWidth / 400;
      marca.style.transform = `translate(${dec1(p.x * k)}px,${dec1(p.y * k)}px)`; c.classList.add('leyendo'); c.setAttribute('aria-valuenow', i + 1); c.setAttribute('aria-valuetext', `${p.t}. ${p.s}`);
      if (nota) nota.innerHTML = `<b>${esc(p.t)}</b> ${esc(p.s)}`;
    };
    const enX = x => { const r = c.getBoundingClientRect(), u = (x - r.left) / r.width * 400; let i = 0; P.forEach((p, j) => { if (Math.abs(p.x - u) < Math.abs(P[i].x - u)) i = j; }); return i; };
    c.onpointerdown = e => { if (e.button > 0) return; x0 = e.clientX; y0 = e.clientY; toca = true; };
    c.onpointermove = e => { if (!toca) return; if (!c.hasPointerCapture(e.pointerId)) { if (Math.abs(e.clientX - x0) < 7) return; try { c.setPointerCapture(e.pointerId); } catch (x) { /* ya se soltó */ } } ver(enX(e.clientX)); };
    c.onpointerup = e => { if (!toca) return; toca = false; if (Math.abs(e.clientX - x0) < 7 && Math.abs(e.clientY - y0) < 7) { vibra(6); ver(enX(e.clientX)); } if (E.i >= 0) tNota = setTimeout(soltar, 2600); };
    c.onpointercancel = () => { toca = false; soltar(); };
    c.onkeydown = e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (e.key === 'Escape' && E.i >= 0) { e.stopPropagation(); return soltar(); }
      if (d) ver(E.i < 0 ? 0 : E.i + d); else if (e.key === 'Home') ver(0); else if (e.key === 'End') ver(P.length - 1); else return; e.preventDefault(); };
    c.onblur = soltar;
  }

  // ---------- los lugares ----------
  // Tareas: de izquierda a derecha en orden de entrega. La altura son los días que faltan; las de hoy y mañana ya casi tocan el horizonte.
  const TOPE_CIELO = 16;
  function lugarTareas(pend, hoyS, { x0 = 32, x1 = 368, tope = TOPE_CIELO, bajo = 106, alto = 82, talla = 1 } = {}) {
    const l = pend.slice(0, tope), n = l.length;
    const puntos = l.map((t, i) => { const d = difDias(hoyS, t.fecha), k = Math.sqrt(Math.min(21, Math.max(0, d)) / 21);
      return { x: n === 1 ? (x0 + x1) / 2 : x0 + i * (x1 - x0) / (n - 1), y: (d < 0 ? bajo + 8 * talla : bajo - k * alto) + (suerte(t.id) - .5) * 9 * talla, t: t.materia, s: `${t.tipo === 'examen' ? 'Examen' : 'Tarea'} · ${d < 0 ? 'se pasó, era ' : ''}${cuando(t.fecha).toLowerCase()} · ${t.texto}`, d, ex: t.tipo === 'examen' }; });
    return { puntos, dibujo: (n > 1 ? `<path class="cons-l" d="M${puntos.map(p => `${dec1(p.x)} ${dec1(p.y)}`).join('L')}"/>` : '') + puntos.map(p => `<g class="llega">${p.d <= 1 && talla === 1 ? `<path class="hilo" d="M${dec1(p.x)} ${dec1(p.y + 11)}V139"/>` : ''}<circle class="brillo" cx="${dec1(p.x)}" cy="${dec1(p.y)}" r="${dec1((p.ex ? 27 : 19) * talla)}" fill="url(#${p.ex ? 'g-roja' : 'g-luz'})"/><g transform="translate(${dec1(p.x)} ${dec1(p.y)})">${p.ex ? `<circle class="es-ex" r="${10 * talla}"/>` : ''}<path class="es-t ${p.d < 0 ? 'tarde' : ''}" d="${ESTRELLA}" transform="scale(${(p.ex ? 7 : 8) * talla})"/></g></g>`).join('') };
  }
  // Personal: una casa de la base lunar por pendiente, con la luz prendida si ya lo hiciste
  const TOPE_CASAS = 12;
  function lugarPueblo(pend, hechos) {
    const l = [...pend.slice(0, TOPE_CASAS), ...hechos.slice(0, Math.max(0, TOPE_CASAS - pend.length))].sort((a, b) => a.creada - b.creada), n = l.length;
    const puntos = l.map((x, i) => { const w = Math.min(58, 340 / n - 4) * (.74 + suerte(x.id) * .26), h = 4 + suerte(x.id, 7) * 7; return { x: 200 + (i - (n - 1) / 2) * Math.min(74, 336 / Math.max(1, n - 1)), y: 138 - h - w * .46, w, h, si: x.hecha, t: x.texto, s: x.hecha ? '· hecho' : x.fecha ? `· ${cuando(x.fecha).toLowerCase()}` : '· sin fecha' }; });
    // cada casa es un domo de paneles sobre su anillo; un túnel las une a todas
    const casa = (p, i) => { const a = p.w / 2, c = p.w * .46, y = p.y + c, arco = k => `M${dec1(-a * k)} ${dec1(y)}Q${dec1(-a * k)} ${dec1(p.y + c * .12)} 0 ${dec1(p.y)}Q${dec1(a * k)} ${dec1(p.y + c * .12)} ${dec1(a * k)} ${dec1(y)}`, piso = k => { const q = a * Math.sqrt(1 - k * k), z = y - c * k; return `M${dec1(-q)} ${dec1(z)}Q0 ${dec1(z + 3.4)} ${dec1(q)} ${dec1(z)}`; }, v = [-.56, -.2, .16].map(k => `M${dec1(a * k)} ${dec1(y + 2.4)}h${dec1(a * .4 - 2)}v3.4h${dec1(2 - a * .4)}z`).join('');
      return `<g class="llega">${p.si ? `<circle class="brillo" cx="${dec1(p.x)}" cy="${dec1(y + 4)}" r="${dec1(p.w * .8)}" fill="url(#g-luz)"/>` : ''}<g transform="translate(${dec1(p.x)} 0)">${i % 3 === 1 ? `<path class="antena" d="M0 ${dec1(p.y)}v-9M-3 ${dec1(p.y - 9)}h6"/>` : ''}<path class="casa" d="M${dec1(-a)} 162V${dec1(y)}A${dec1(a)} ${dec1(c)} 0 0 1 ${dec1(a)} ${dec1(y)}V162Z"/><path class="nervio" d="${arco(.42)}${arco(.02)}${piso(.38)}${piso(.72)}M${dec1(-a)} ${dec1(y)}H${dec1(a)}"/><path class="ventana ${p.si ? 'si' : ''}" d="${v}"/></g></g>`; };
    return { puntos, dibujo: (n > 1 ? `<path class="tunel" d="M${dec1(puntos[0].x)} 143H${dec1(puntos[n - 1].x)}"/>` : '') + puntos.map(casa).join('') };
  }
  // Horario: el arco del día que estás viendo, con sus clases
  function lugarArco(dia, esHoy) {
    const clases = clasesDel(dia), h = horasSol(clases), m = esHoy ? minutosAhora() : -1, q = g => { const a = g * Math.PI / 180; return [ESC_ARCO.x + ESC_ARCO.r * Math.sin(a), ESC_ARCO.y - ESC_ARCO.r * Math.cos(a)]; }, p = g => q(g).map(dec1).join(' ');
    const puntos = [], tramos = clases.map((c, i) => { const a = aMin(c.ini), b = aMin(c.fin), ga = gradosSol(a, h), gb = gradosSol(b, h), aire = Math.min(1.2, (gb - ga) / 4), [x, y] = q((ga + gb) / 2);
      puntos.push({ x, y, t: c.materia, s: `· ${horaCorta(c.ini)} a ${horaCorta(c.fin)}${c.salon ? ` · ${c.salon}` : ''}` });
      return `<path class="ar-c ${b <= m ? 'paso' : a <= m && m < b ? 'va' : ''} llega" d="M${p(ga + aire)}A${ESC_ARCO.r} ${ESC_ARCO.r} 0 0 1 ${p(gb - aire)}"/>`; }).join('');
    return { puntos, dibujo: `<path class="ar" d="M${p(-ARCO.lado)}A${ESC_ARCO.r} ${ESC_ARCO.r} 0 0 1 ${p(ARCO.lado)}"/>${tramos}` };
  }
  // Calificaciones: una montaña por materia. Todo lo que pasa de la calificación aprobatoria es nieve.
  const TOPE_MONTES = 10;
  function lugarMontes(materias, escala, apr) {
    const l = materias.slice(0, TOPE_MONTES), n = l.length, base = 150, lo = Math.min(apr * .6, ...l.map(x => x.prom * .82)), alto = v => 16 + 112 * Math.max(0, Math.min(1, (v - lo) / (escala - lo || 1))), yA = base - alto(apr), w = Math.max(44, Math.min(84, 400 / Math.max(1, n)));
    const puntos = l.map((x, i) => ({ x: n === 1 ? 200 : 44 + i * 312 / (n - 1), y: base - alto(x.prom), t: x.materia, s: `· ${fmtCalif(x.prom)}${x.prom < apr ? ` · te faltan ${fmtCalif(apr - x.prom)} para pasar` : ''}`, bien: x.prom >= apr }));
    const monte = ({ p, i }) => { const h = base - p.y, enY = (y, lado) => p.x + lado * w * (y - p.y) / h, pie = w * (172 - p.y) / h; let nieve = '';
      if (p.y < yA - 1.5) { const x1 = enY(yA, -1), x2 = enY(yA, 1), d = Math.min(7, (yA - p.y) * .3), m = [1, 2, 3, 4, 5].map(j => `L${dec1(x2 + (x1 - x2) * j / 6)} ${dec1(yA - (j % 2 ? d : 0))}`).join(''); nieve = `<path class="nieve" d="M${dec1(p.x)} ${dec1(p.y)}L${dec1(x2)} ${dec1(yA)}${m}L${dec1(x1)} ${dec1(yA)}Z"/>`; }
      // la arista baja quebrada, siempre igual para la misma materia: de un lado pega la luz y del otro no. Otras dos caras le dan volumen
      const baja = (k, lado) => [p.x + lado * w * (172 - p.y) * k / h, p.y + (172 - p.y) * k], une = l => `M${l.map(q => q.map(dec1).join(' ')).join('L')}Z`;
      const arista = [.13, .3, .5, .74, 1].map((k, j) => [p.x + (suerte(p.t, j) - .36) * w * k * .42, p.y + (172 - p.y) * k]);
      const caras = `<path class="cara" d="${une([[p.x, p.y], ...arista, baja(1, 1)])}"/><path class="cara media" d="${une([baja(.24 + .1 * suerte(p.t, 6), -1), [p.x - pie * (.2 + .1 * suerte(p.t, 7)), p.y + (172 - p.y) * .56], [p.x - pie * .34, 172], [p.x - pie * .72, 172]])}"/><path class="cara clara" d="${une([baja(.3 + .12 * suerte(p.t, 8), 1), [p.x + pie * .36, p.y + (172 - p.y) * .7], [p.x + pie * .5, 172], baja(1, 1)])}"/>`;
      return `<g class="llega"><path class="monte" d="M${dec1(p.x - pie)} 172L${dec1(p.x)} ${dec1(p.y)}L${dec1(p.x + pie)} 172Z"/>${nieve}${caras}<path class="pie" d="M${dec1(p.x - pie)} 172L${dec1(p.x)} ${dec1(p.y)}L${dec1(p.x + pie)} 172Z"/>${p.bien ? '' : `<circle class="abajo" cx="${dec1(p.x)}" cy="${dec1(p.y - 8)}" r="4"/>`}</g>`; };
    const orden = puntos.map((p, i) => ({ p, i })).sort((a, b) => a.p.y - b.p.y); // las altas, atrás
    return { puntos, dibujo: orden.map(monte).join('') + (n ? `<path class="raya" d="M-300 ${dec1(yA)}H700"/><text class="raya-t" x="394" y="${dec1(yA - 5)}" text-anchor="end">${fmtCalif(apr)}</text>` : '') };
  }
  // Dinero: una línea de luz con tu saldo de los últimos 30 días; el punto rojo va en hoy. Con las cantidades ocultas, queda en calma.
  function curva(p) { // pasa por todos los puntos sin picos
    let d = `M${dec1(p[0][0])} ${dec1(p[0][1])}`; for (let i = 0; i < p.length - 1; i++) { const [x1, y1] = p[i], [x2, y2] = p[i + 1], m = (x1 + x2) / 2; d += `C${dec1(m)} ${dec1(y1)} ${dec1(m)} ${dec1(y2)} ${dec1(x2)} ${dec1(y2)}`; } return d;
  }
  function lugarMar(saldos, oculto, { hondo = 122, alto = 62, talla = 1 } = {}) {
    const v = saldos.map(s => s.v), min = Math.min(...v), max = Math.max(...v), r = max - min, y = x => (oculto || !r ? hondo - alto / 3 : hondo - alto * (x - min) / r), P = saldos.map((s, i) => [16 + i * 348 / (saldos.length - 1), y(s.v)]), fin = P[P.length - 1];
    const agua = (dy, k, hasta) => { const q = P.map(([x, a]) => [x, hondo - alto / 3 + dy + (a - hondo + alto / 3) * k]); return curva([[-300, q[0][1]], ...q, ...(hasta ? [[hasta, q[q.length - 1][1]]] : [])]); };
    const puntos = oculto ? [] : saldos.map((s, i) => ({ x: P[i][0], y: P[i][1], t: pesos(s.v), s: `· ${i === saldos.length - 1 ? 'hoy' : `${deIso(s.f).getDate()} de ${MESES[deIso(s.f).getMonth()]}`}` }));
    const eco = (clase, dy, k) => `<path class="eco ${clase}" d="${agua(dy, k, 700)}"/>`, fondo = hondo + (talla === 1 ? 74 : 40);
    return { puntos, dibujo: `${talla === 1 ? `<path class="mar1" d="${agua(0, 1, 700)}V300H-300Z"/>` : ''}<path class="luz" d="${agua(0, 1)}V${fondo}H-300Z"/>${talla === 1 ? eco('', 17, .7) + eco('dos', 33, .42) + eco('tres', 47, .2) : ''}<path class="sigue-linea" d="M${dec1(fin[0] + 10)} ${dec1(fin[1])}H700"/><path class="aura" d="${agua(0, 1)}"/><path class="ola" d="${agua(0, 1)}"/><g class="velero" transform="translate(${dec1(fin[0])} ${dec1(fin[1])})"><circle class="brillo" r="${dec1(24 * Math.sqrt(talla))}" fill="url(#g-roja)"/><circle class="casco" r="${dec1(5 * Math.sqrt(talla))}"/><circle class="nucleo" r="${dec1(1.8 * Math.sqrt(talla))}"/></g>` };
  }
  // Cumpleaños: un planeta por persona, del más cercano al más lejano. El que sigue es rojo, trae anillos y es el que está más cerca.
  const TOPE_GLOBOS = 9;
  const planeta = (sig, cual = 0, r = 17) => `<g class="globo ${sig ? 'sig' : ''}" transform="$T">${sig ? `<g transform="scale(${r})"><use class="g1 g4" href="#a-anillos"/></g>` : `<circle class="g1" r="${r}" fill="url(#a-m${cual % 3})"/>`}</g>`;
  function lugarGlobos(prox) {
    const l = prox.slice(0, TOPE_GLOBOS), n = l.length, grande = n < 7, cerca = grande ? 172 : 102; // con pocas personas cabe en grande el planeta de quien sigue
    const puntos = l.map((x, i) => { const k = Math.sqrt(Math.min(365, x.dias) / 365), e = 1.12 - .66 * k; return { x: n === 1 ? 200 : i ? (n === 2 ? 280 : cerca + (i - 1) * (374 - cerca) / (n - 2)) : grande ? 78 : 44, y: 96 - 66 * Math.sqrt(Math.min(200, x.dias) / 200) + (suerte(x.p.id) - .5) * 10, e, t: x.p.nombre, s: x.dias === 0 ? '· ¡es hoy!' : `· ${x.dias === 1 ? 'mañana' : `en ${x.dias} días`} · ${x.fecha.getDate()} de ${MESES[x.fecha.getMonth()]}` }; });
    return { puntos, dibujo: puntos.map((p, i) => ({ p, i })).reverse().map(({ p, i }) => `<g class="llega">${planeta(!i, i, i ? 17 : grande ? 25 : 11.5).replace('$T', `translate(${dec1(p.x)} ${dec1(p.y)})scale(${p.e.toFixed(2)})`)}</g>`).join('') };
  }
  // Resumen: un edificio por cada uno de los últimos 14 días, con una ventana prendida por cada cosa que hiciste
  function lugarCiudad(h) {
    const cuenta = new Map(), suma = (f, k, v) => { if (!f) return; if (!cuenta.has(f)) cuenta.set(f, { ent: 0, pen: 0, min: 0 }); cuenta.get(f)[k] += v; };
    D.tareas.forEach(t => t.hecha && suma(t.hechaEn, 'ent', 1)); D.pendientes.forEach(x => x.hecha && suma(x.hechaEn, 'pen', 1)); D.estudio.forEach(e => suma(e.fecha, 'min', e.min));
    const puntos = Array.from({ length: 14 }, (_, i) => { const d = masDias(h, i - 13), c = cuenta.get(iso(d)) || { ent: 0, pen: 0, min: 0 }, luces = c.ent + c.pen + Math.ceil(c.min / 25), pisos = Math.min(7, Math.max(2 + Math.floor(suerte(iso(d)) * 2), Math.ceil(luces / 2))), hizo = [c.ent && `${c.ent} ${c.ent === 1 ? 'entrega' : 'entregas'}`, c.pen && `${c.pen} ${c.pen === 1 ? 'pendiente' : 'pendientes'}`, c.min && `${fmtMin(c.min)} de estudio`].filter(Boolean);
      return { x: 18 + i * 28, y: 138 - pisos * 14, luces, pisos, t: i === 13 ? 'Hoy' : `${mayus(DIAS_C[d.getDay()])} ${d.getDate()}`, s: `· ${hizo.join(' · ') || 'nada anotado'}` }; });
    const edif = (p, i) => { let v = ''; for (let k = 0; k < p.pisos * 2; k++) { const piso = Math.floor(k / 2); v += `<path class="ventana ${k < p.luces ? 'si' : ''}" d="M${k % 2 ? 2.5 : -7.5} ${134 - piso * 14 - 8}h5v6h-5z"/>`; } return `<g class="llega"><g transform="translate(${p.x} 0)"><path class="casa" d="M-12 160V${p.y}H12V160Z"/>${v}${i === 13 ? `<path class="antena" d="M0 ${p.y}V${p.y - 10}"/><circle class="abajo" cy="${p.y - 12}" r="3"/>` : ''}</g></g>`; };
    return { puntos, dibujo: puntos.map(edif).join('') };
  }
  // Ajustes: la luna de esta noche y de las que siguen, con la fase que les toca
  function lugarLunas(h) {
    const noche = d => { const x = new Date(d); x.setHours(22, 0, 0, 0); return x; }, puntos = Array.from({ length: 7 }, (_, i) => { const d = masDias(h, i), f = faseLuna(noche(d)); return { x: i ? 88 + (i - 1) * 284 / 5 : 40, y: 82 - 40 * Math.sin(Math.PI * i / 6), f, t: i ? `${mayus(DIAS[d.getDay()])} ${d.getDate()}` : 'Esta noche', s: `· ${nombreLuna(f)}` }; });
    let llena = h; for (let i = 0; i < 31; i++) { const d = masDias(h, i); if (Math.abs(faseLuna(noche(d)) - .5) <= .5 / 29.53) { llena = d; break; } }
    return { puntos, dibujo: puntos.map((p, i) => `<g class="llega"><g class="lunita ${i ? '' : 'hoy'}" transform="translate(${dec1(p.x)} ${dec1(p.y)})scale(${i ? 17 : 27})">${lunaReal(p.f)}</g></g>`).join(''), nota: `Esta noche: ${nombreLuna(puntos[0].f)}. Luna llena: ${llena === h ? 'hoy' : `${llena.getDate()} de ${MESES[llena.getMonth()]}`}.` };
  }

  // ---------- tu mes es una galaxia ----------
  // Espiral de 1.7 vueltas, en porcentaje del cuadro. El radio crece con la raíz del avance para que todos los días queden a la misma distancia del siguiente.
  const enEspiral = t => { const r = Math.sqrt(.06 + .94 * t), a = (r - .245) / .755 * 10.7; return [50 + 46 * r * Math.cos(a), 50 + 44 * r * Math.sin(a)]; };
  function galaxiaMes(gastos, dias, max) { // la nube de estrellas de atrás es una imagen (fuentes/arte.html) con la misma espiral
    return `<span class="w-mes-pts" aria-hidden="true">${gastos.map((v, i) => { const [x, y] = enEspiral(i / Math.max(1, dias - 1)); return `<i class="h${!v ? 0 : v <= max * .33 ? 1 : v <= max * .66 ? 2 : 3}${i === gastos.length - 1 ? ' hoy' : ''}" style="--x:${dec1(x)}%;--y:${dec1(y)}%"></i>`; }).join('')}</span>`;
  }

  // ---------- un dibujo por cuadro ----------
  // Cada cuadro de Hoy lleva una sola cosa de su lugar, arriba a la derecha; el número y el texto quedan solos sobre negro.
  const objeto = (tipo, caja, dibujo) => `<svg class="w-lugar o-${tipo}" viewBox="${caja}" aria-hidden="true">${dibujo}</svg>`;
  const ventanaTareas = (pend, hoyS) => objeto('tareas', '0 0 120 76', lugarTareas(pend, hoyS, { x0: 16, x1: 106, tope: 4, bajo: 58, alto: 36, talla: .8 }).dibujo);
  // cumpleaños: la luna se va llenando conforme se acerca. A 10 días es un gajito, la víspera casi está llena y el mero día es luna llena
  const llenaPorDias = d => (d <= 0 ? 1 : 1 / (1 + (d / 3.5) ** 1.6)), ventanaLuna = dias => (dias === null ? '' : objeto('luna', '-1 -1 2 2', lunaReal(Math.min(.4999, faseMeta(Math.max(.035, llenaPorDias(dias)))))));
  const ventanaMar = saldos => objeto('mar', '0 0 400 96', lugarMar(saldos, D.ajustes.oculto, { hondo: 74, alto: 54, talla: .7 }).dibujo);
  // qué fase tiene la luna para que se vea iluminada esa parte
  const faseMeta = p => Math.acos(1 - 2 * Math.max(0, Math.min(1, p))) / (2 * Math.PI);
  // la meta es un eclipse: la corona se va cerrando con lo que llevas, y la chispa va en la punta
  function ventanaMeta(p) {
    p = Math.max(0, Math.min(1, p)); const a = p * 2 * Math.PI, x = .8 * Math.sin(a), y = -.8 * Math.cos(a), arco = p >= 1 ? 'M0-.8A.8 .8 0 1 1-.001-.8Z' : `M0-.8A.8 .8 0 ${p > .5 ? 1 : 0} 1 ${x.toFixed(3)} ${y.toFixed(3)}`;
    return objeto('meta', '-1 -1 2 2', `<circle class="ecl" r=".8"/>${p > 0 ? `<path class="cor ancha" d="${arco}"/><path class="cor" d="${arco}"/><g transform="translate(${x.toFixed(3)} ${y.toFixed(3)})"><circle r=".42" fill="url(#g-luz)"/><path fill="#fff" d="${ESTRELLA}" transform="scale(.24)"/></g>` : ''}`);
  }
  // el estudio es un pulsar: una línea por día de la semana, más alta entre más estudiaste; la roja es hoy
  function ventanaPulso(porDia, max, hoy) {
    return objeto('pulso', '0 0 120 84', porDia.map((m, d) => { const y = 24 + d * 9, alto = 4 + 30 * m / max, P = Array.from({ length: 41 }, (_, i) => { const x = i * 3, c = Math.exp(-(((x - 60) / 17) ** 2)), v = (m ? alto * c * (.62 + .38 * suerte(d, i)) : 2.4 * c * suerte(d, i)) + suerte(d + 9, i) * .9; return `${x} ${dec1(y - v)}`; }).join('L'); return `<path class="dia-p ${d === hoy ? 'hoy' : ''} ${m ? 'con' : ''}" d="M${P}"/>`; }).join(''));
  }
