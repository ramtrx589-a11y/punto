  // ---------- PAISAJES: cada sección es otro lugar bajo el mismo cielo ----------
  // El sol y la luna son los de Hoy, a la misma hora. Lo que cambia es el lugar, y siempre está hecho con tus datos:
  //   Tareas: estrellas (la más baja es la que sigue) · Personal: una base lunar (al terminar algo se prende su cúpula) · Horario: la órbita del día
  //   Calificaciones: montañas de otro planeta (la nieve empieza donde pasas) · Dinero: un mar de estrellas con un velero solar (tu saldo de 30 días)
  //   Cumpleaños: planetas (el que sigue es el más cercano y trae anillo) · Resumen: una ciudad (una ventana prendida por cada cosa que hiciste ese día) · Ajustes: las lunas de esta semana
  // Todo va en un dibujo de 400 × 168. Deslizando el dedo se lee cada cosa, igual que en Hoy.
  const ESC_ARCO = { x: 200, y: 233, r: 211 }, dec1 = v => v.toFixed(1);
  const LOMA = ['M-300 122L0 118C46 98 92 100 142 116S238 138 288 116 366 98 400 108L700 112V176H-300Z', 'M-300 132L0 130C52 142 92 120 150 125S250 148 300 136 372 122 400 128L700 130V176H-300Z', 'M-300 152L0 150C70 134 128 142 190 149S320 155 400 141L700 144V176H-300Z'];
  const lomas = (...cuales) => cuales.map(i => `<path class="l${i}" d="${LOMA[i - 1]}"/>`).join('');
  const astros = () => `<div class="esc-astro" aria-hidden="true"><i class="brazo sol"><b class="astro"></b></i><i class="brazo luna"><b class="astro"><svg viewBox="-1.05 -1.05 2.1 2.1"><circle r="1"/><path d="${trazoLuna(faseLuna())}"/><circle class="crater" cx="-.36" cy="-.3" r=".21"/><circle class="crater" cx=".34" cy=".12" r=".27"/><circle class="crater" cx="-.24" cy=".46" r=".15"/><circle class="crater" cx=".2" cy="-.56" r=".11"/></svg></b></i></div>`;
  // número entre 0 y 1 que siempre es el mismo para el mismo texto: acomoda cada dibujo sin que brinque al refrescar
  const suerte = (s, n = 0) => { let h = 2166136261 ^ n; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };

  // El cielo de este momento, para toda la app: secciones, cuadros de Hoy, PIN y el filo de las tarjetas
  const luzDe = c => { const [r, g, b] = c.map(v => (v / 255 <= .03928 ? v / 3294.6 : ((v / 255 + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; }, contraste = (a, b) => { a = luzDe(a); b = luzDe(b); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };
  let cieloPuesto = '';
  function pintarCielo() {
    const m = minutosAhora(), e = estadoCielo(m), [a, b] = cieloEspacio(m, e.h), claro = contraste(mezcla(a, b, .75), mezcla(b, ESPACIO, .42)) < 1.4, v = { ...e.vars,
      // de día montañas, casas y agua son más oscuras que el cielo; cuando ya no se distinguirían, les da la luz de la luna
      ...Object.fromEntries([['--m1', .42, .3], ['--m2', .64, .15], ['--casa', .86, .26], ['--agua', .55, .22], ['--agua2', .76, .1]].map(([n, d, l]) => [n, css3(claro ? mezcla(b, [186, 176, 236], l) : mezcla(b, ESPACIO, d))])),
      '--luz': css3(mezcla(b, [255, 255, 255], .25)) };
    const clave = JSON.stringify(v), r = document.documentElement; if (clave === cieloPuesto) return; cieloPuesto = clave;
    for (const k in v) r.style.setProperty(k, v[k]);
    r.classList.toggle('noche', !e.dia);
  }

  let escenaAhora = null, tNota = 0;
  function escena(tipo, { titulo, sub = '', botones = '', centro = '', dibujo = '', puntos = [], nota = '', que = '', astro = true }) {
    escenaAhora = { puntos, nota, i: -1 };
    return `<header class="escena es-${tipo}">
        <i class="cielo-estrellas" aria-hidden="true"></i>
        <div class="cab"><div><h1>${titulo}</h1><p>${sub}</p></div>${botones}</div>${centro}
        <div class="esc-lienzo" ${puntos.length ? `id="lienzo" role="slider" tabindex="0" aria-label="${que}" aria-valuemin="1" aria-valuemax="${puntos.length}" aria-valuenow="1" aria-valuetext="${esc(`${puntos[0].t}. ${puntos[0].s}`)}"` : ''}>
          ${astro ? astros() : ''}<svg class="esc-dib" viewBox="0 0 400 168" aria-hidden="true">${dibujo}</svg>${puntos.length ? '<i class="esc-marca" aria-hidden="true"></i>' : ''}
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
    return { puntos, dibujo: lomas(1, 2) + puntos.map((p, i) => `<g class="llega">${p.d <= 1 && talla === 1 ? `<path class="hilo" d="M${dec1(p.x)} ${dec1(p.y + 11)}V128"/>` : ''}<g transform="translate(${dec1(p.x)} ${dec1(p.y)})">${p.ex ? `<circle class="es-ex" r="${10 * talla}"/>` : ''}<path class="es-t ${p.d < 0 ? 'tarde' : ''}" d="${ESTRELLA}" transform="scale(${(p.ex ? 7 : 8) * talla})"/></g></g>`).join('') + lomas(3) };
  }
  // Personal: una casa de la base lunar por pendiente, con la luz prendida si ya lo hiciste
  const TOPE_CASAS = 12;
  function lugarPueblo(pend, hechos) {
    const l = [...pend.slice(0, TOPE_CASAS), ...hechos.slice(0, Math.max(0, TOPE_CASAS - pend.length))].sort((a, b) => a.creada - b.creada), n = l.length;
    const puntos = l.map((x, i) => { const w = 19 + suerte(x.id) * 6, h = 17 + suerte(x.id, 7) * 15; return { x: 200 + (i - (n - 1) / 2) * Math.min(48, 344 / Math.max(1, n - 1)), y: 128 - h, w, h, si: x.hecha, t: x.texto, s: x.hecha ? '· hecho' : x.fecha ? `· ${cuando(x.fecha).toLowerCase()}` : '· sin fecha' }; });
    const casa = (p, i) => { const a = p.w / 2, y = p.y; return `<g class="llega"><g transform="translate(${dec1(p.x)} 0)"><path class="casa" d="M${dec1(-a)} 156V${dec1(y)}A${dec1(a)} 11 0 0 1 ${dec1(a)} ${dec1(y)}V156Z"/><path class="techo" d="M${dec1(-a)} ${dec1(y)}A${dec1(a)} 11 0 0 1 ${dec1(a)} ${dec1(y)}Z"/>${p.si ? `<circle class="brillo" cy="${dec1(y + 8)}" r="17"/>` : ''}<path class="ventana ${p.si ? 'si' : ''}" d="M${dec1(-a * .58)} ${dec1(y + 4)}h5.5v7h-5.5zM${dec1(a * .58 - 5.5)} ${dec1(y + 4)}h5.5v7h-5.5z"/></g></g>`; };
    return { puntos, dibujo: lomas(1, 2) + puntos.map(casa).join('') + lomas(3) };
  }
  // Horario: el arco del día que estás viendo, con sus clases
  function lugarArco(dia, esHoy) {
    const clases = clasesDel(dia), h = horasSol(clases), m = esHoy ? minutosAhora() : -1, q = g => { const a = g * Math.PI / 180; return [ESC_ARCO.x + ESC_ARCO.r * Math.sin(a), ESC_ARCO.y - ESC_ARCO.r * Math.cos(a)]; }, p = g => q(g).map(dec1).join(' ');
    const puntos = [], tramos = clases.map((c, i) => { const a = aMin(c.ini), b = aMin(c.fin), ga = gradosSol(a, h), gb = gradosSol(b, h), aire = Math.min(1.2, (gb - ga) / 4), [x, y] = q((ga + gb) / 2);
      puntos.push({ x, y, t: c.materia, s: `· ${horaCorta(c.ini)} a ${horaCorta(c.fin)}${c.salon ? ` · ${c.salon}` : ''}` });
      return `<path class="ar-c ${b <= m ? 'paso' : a <= m && m < b ? 'va' : ''} llega" d="M${p(ga + aire)}A${ESC_ARCO.r} ${ESC_ARCO.r} 0 0 1 ${p(gb - aire)}"/>`; }).join('');
    return { puntos, dibujo: `<path class="ar" d="M${p(-ARCO.lado)}A${ESC_ARCO.r} ${ESC_ARCO.r} 0 0 1 ${p(ARCO.lado)}"/>${tramos}${lomas(1, 2, 3)}` };
  }
  // Calificaciones: una montaña por materia. Todo lo que pasa de la calificación aprobatoria es nieve.
  const TOPE_MONTES = 10;
  function lugarMontes(materias, escala, apr) {
    const l = materias.slice(0, TOPE_MONTES), n = l.length, base = 150, lo = Math.min(apr * .6, ...l.map(x => x.prom * .82)), alto = v => 16 + 112 * Math.max(0, Math.min(1, (v - lo) / (escala - lo || 1))), yA = base - alto(apr), w = Math.max(38, Math.min(86, 300 / Math.max(1, n)));
    const puntos = l.map((x, i) => ({ x: n === 1 ? 200 : 44 + i * 312 / (n - 1), y: base - alto(x.prom), t: x.materia, s: `· ${fmtCalif(x.prom)}${x.prom < apr ? ` · te faltan ${fmtCalif(apr - x.prom)} para pasar` : ''}`, bien: x.prom >= apr }));
    const monte = ({ p, i }) => { const h = base - p.y, enY = (y, lado) => p.x + lado * w * (y - p.y) / h, pie = p.x + w * .22; let nieve = '';
      if (p.y < yA - 1.5) { const x1 = enY(yA, -1), x2 = enY(yA, 1), d = Math.min(7, (yA - p.y) * .3), m = [1, 2, 3, 4, 5].map(j => `L${dec1(x2 + (x1 - x2) * j / 6)} ${dec1(yA - (j % 2 ? d : 0))}`).join(''); nieve = `<path class="nieve" d="M${dec1(p.x)} ${dec1(p.y)}L${dec1(x2)} ${dec1(yA)}${m}L${dec1(x1)} ${dec1(yA)}Z"/>`; }
      return `<g class="llega"><path class="monte" d="M${dec1(p.x - w)} ${base}L${dec1(p.x)} ${dec1(p.y)}L${dec1(p.x + w)} ${base}Z"/><path class="sombra" d="M${dec1(p.x)} ${dec1(p.y)}L${dec1(p.x + w)} ${base}H${dec1(pie)}Z"/>${nieve}${p.bien ? '' : `<circle class="abajo" cx="${dec1(p.x)}" cy="${dec1(p.y - 8)}" r="4"/>`}</g>`; };
    const orden = puntos.map((p, i) => ({ p, i })).sort((a, b) => a.p.y - b.p.y); // las altas, atrás
    return { puntos, dibujo: lomas(1) + orden.map(monte).join('') + (n ? `<path class="raya" d="M-300 ${dec1(yA)}H700"/><text class="raya-t" x="394" y="${dec1(yA - 5)}" text-anchor="end">${fmtCalif(apr)}</text>` : '') + lomas(3) };
  }
  // Dinero: la superficie de este mar de estrellas es tu saldo de los últimos 30 días y el velero solar va en hoy. Con las cantidades ocultas, el mar está en calma.
  function curva(p) { // pasa por todos los puntos sin picos
    let d = `M${dec1(p[0][0])} ${dec1(p[0][1])}`; for (let i = 0; i < p.length - 1; i++) { const [x1, y1] = p[i], [x2, y2] = p[i + 1], m = (x1 + x2) / 2; d += `C${dec1(m)} ${dec1(y1)} ${dec1(m)} ${dec1(y2)} ${dec1(x2)} ${dec1(y2)}`; } return d;
  }
  function lugarMar(saldos, oculto, { hondo = 122, alto = 62 } = {}) {
    const v = saldos.map(s => s.v), min = Math.min(...v), max = Math.max(...v), r = max - min, y = x => (oculto || !r ? hondo - alto / 3 : hondo - alto * (x - min) / r), P = saldos.map((s, i) => [16 + i * 348 / (saldos.length - 1), y(s.v)]), fin = P[P.length - 1];
    const agua = (dy, k) => { const q = P.map(([x, a]) => [x, hondo - alto / 3 + dy + (a - hondo + alto / 3) * k]); return `${curva([[-300, q[0][1]], ...q, [700, q[q.length - 1][1]]])}`; };
    const puntos = oculto ? [] : saldos.map((s, i) => ({ x: P[i][0], y: P[i][1], t: pesos(s.v), s: `· ${i === saldos.length - 1 ? 'hoy' : `${deIso(s.f).getDate()} de ${MESES[deIso(s.f).getMonth()]}`}` }));
    return { puntos, dibujo: `<path class="mar3" d="${agua(-13, .55)}V176H-300Z"/><g class="velero" transform="translate(${dec1(fin[0])} ${dec1(fin[1])})"><g><path class="v1" d="M0-34L14-20H0ZM0-6L-14-20H0Z"/><path class="v2" d="M0-34L-14-20H0ZM0-6L14-20H0Z"/><path class="mastil" d="M0-34V0M-14-20H14"/><path class="casco" d="M-8-3H8L5 4H-5Z"/></g></g><path class="mar1" d="${agua(0, 1)}V176H-300Z"/><path class="ola" d="${agua(0, 1)}"/><path class="brillitos" d="${P.filter((_, i) => i % 3 === 1).map(([x, y], i) => `M${dec1(x)} ${dec1(y + 7 + suerte('m', i) * 9)}h0M${dec1(x + 13)} ${dec1(y + 12 + suerte('n', i) * 8)}h0`).join('')}"/><path class="mar2" d="${agua(20, .7)}V176H-300Z"/><path class="mar4" d="${agua(38, .35)}V176H-300Z"/>` };
  }
  // Cumpleaños: un planeta por persona, del más cercano al más lejano. El que sigue es rojo, trae anillo y es el que está más cerca.
  const TOPE_GLOBOS = 9;
  const planeta = (sig, tono) => `<g class="globo ${sig ? 'sig' : `p${tono}`}" transform="$T">${sig ? '<ellipse class="g4" rx="25" ry="6.5" transform="rotate(-18)"/>' : ''}<circle class="g1" r="17"/><path class="g2" d="M-16.4-4.5C-8-8 6 1 16.7-3.2A17 17 0 0 1 16.4 4.6C5 8-7-1-16.9 1.6A17 17 0 0 1-16.4-4.5ZM-12.9 11C-5 8.4 3 13.4 10.4 13.4A17 17 0 0 1-12.9 11Z"/><path class="g3" d="M5-16.2A17 17 0 1 1-13.2 10.7A20 20 0 0 0 5-16.2Z"/>${sig ? '<path class="g4" d="M-25 0A25 6.5 0 0 0 25 0" transform="rotate(-18)"/>' : ''}</g>`;
  function lugarGlobos(prox) {
    const l = prox.slice(0, TOPE_GLOBOS), n = l.length;
    const puntos = l.map((x, i) => { const k = Math.sqrt(Math.min(365, x.dias) / 365), e = 1.12 - .66 * k; return { x: n === 1 ? 200 : 38 + i * 324 / (n - 1), y: 92 - 62 * Math.sqrt(Math.min(200, x.dias) / 200) + (suerte(x.p.id) - .5) * 10, e, t: x.p.nombre, s: x.dias === 0 ? '· ¡es hoy!' : `· ${x.dias === 1 ? 'mañana' : `en ${x.dias} días`} · ${x.fecha.getDate()} de ${MESES[x.fecha.getMonth()]}` }; });
    return { puntos, dibujo: lomas(1, 2) + puntos.map((p, i) => ({ p, i })).reverse().map(({ p, i }) => `<g class="llega">${planeta(!i, Math.floor(suerte(p.t) * 5)).replace('$T', `translate(${dec1(p.x)} ${dec1(p.y)})scale(${p.e.toFixed(2)})`)}</g>`).join('') + lomas(3) };
  }
  // Resumen: un edificio por cada uno de los últimos 14 días, con una ventana prendida por cada cosa que hiciste
  function lugarCiudad(h) {
    const cuenta = new Map(), suma = (f, k, v) => { if (!f) return; if (!cuenta.has(f)) cuenta.set(f, { ent: 0, pen: 0, min: 0 }); cuenta.get(f)[k] += v; };
    D.tareas.forEach(t => t.hecha && suma(t.hechaEn, 'ent', 1)); D.pendientes.forEach(x => x.hecha && suma(x.hechaEn, 'pen', 1)); D.estudio.forEach(e => suma(e.fecha, 'min', e.min));
    const puntos = Array.from({ length: 14 }, (_, i) => { const d = masDias(h, i - 13), c = cuenta.get(iso(d)) || { ent: 0, pen: 0, min: 0 }, luces = c.ent + c.pen + Math.ceil(c.min / 25), pisos = Math.min(7, Math.max(2 + Math.floor(suerte(iso(d)) * 2), Math.ceil(luces / 2))), hizo = [c.ent && `${c.ent} ${c.ent === 1 ? 'entrega' : 'entregas'}`, c.pen && `${c.pen} ${c.pen === 1 ? 'pendiente' : 'pendientes'}`, c.min && `${fmtMin(c.min)} de estudio`].filter(Boolean);
      return { x: 18 + i * 28, y: 138 - pisos * 14, luces, pisos, t: i === 13 ? 'Hoy' : `${mayus(DIAS_C[d.getDay()])} ${d.getDate()}`, s: `· ${hizo.join(' · ') || 'nada anotado'}` }; });
    const edif = (p, i) => { let v = ''; for (let k = 0; k < p.pisos * 2; k++) { const piso = Math.floor(k / 2); v += `<path class="ventana ${k < p.luces ? 'si' : ''}" d="M${k % 2 ? 2.5 : -7.5} ${134 - piso * 14 - 8}h5v6h-5z"/>`; } return `<g class="llega"><g transform="translate(${p.x} 0)"><path class="casa" d="M-12 160V${p.y + 6}Q-12 ${p.y} -6 ${p.y}H6Q12 ${p.y} 12 ${p.y + 6}V160Z"/>${v}${i === 13 ? `<path class="antena" d="M0 ${p.y}V${p.y - 10}"/><circle class="abajo" cy="${p.y - 12}" r="3"/>` : ''}</g></g>`; };
    return { puntos, dibujo: lomas(1) + puntos.map(edif).join('') + lomas(3) };
  }
  // Ajustes: la luna de esta noche y de las que siguen, con la fase que les toca
  function lugarLunas(h) {
    const noche = d => { const x = new Date(d); x.setHours(22, 0, 0, 0); return x; }, puntos = Array.from({ length: 7 }, (_, i) => { const d = masDias(h, i), f = faseLuna(noche(d)); return { x: 40 + i * 320 / 6, y: 74 - 34 * Math.sin(Math.PI * i / 6), f, t: i ? `${mayus(DIAS[d.getDay()])} ${d.getDate()}` : 'Esta noche', s: `· ${nombreLuna(f)}` }; });
    let llena = h; for (let i = 0; i < 31; i++) { const d = masDias(h, i); if (Math.abs(faseLuna(noche(d)) - .5) <= .5 / 29.53) { llena = d; break; } }
    return { puntos, dibujo: puntos.map((p, i) => `<g class="llega"><g class="lunita ${i ? '' : 'hoy'}" transform="translate(${dec1(p.x)} ${dec1(p.y)})scale(${i ? 12 : 17})"><circle r="1"/><path d="${trazoLuna(p.f)}"/></g></g>`).join('') + lomas(1, 2, 3), nota: `Esta noche: ${nombreLuna(puntos[0].f)}. Luna llena: ${llena === h ? 'hoy' : `${llena.getDate()} de ${MESES[llena.getMonth()]}`}.` };
  }

  // ---------- tu mes es una galaxia ----------
  // Espiral de 1.7 vueltas, en porcentaje del cuadro. El radio crece con la raíz del avance para que todos los días queden a la misma distancia del siguiente.
  const enEspiral = (t, giro = 0) => { const r = Math.sqrt(.06 + .94 * t), a = (r - .245) / .755 * 10.7 + giro; return [50 + 46 * r * Math.cos(a), 50 + 44 * r * Math.sin(a)]; };
  let polvoGalaxia = '';
  function galaxiaMes(gastos, dias, max) {
    if (!polvoGalaxia) { // dos brazos de polvo: el de los días y el de enfrente
      const brazo = (giro, n, ancho) => Array.from({ length: n }, (_, i) => { const [x, y] = enEspiral((i + .5) / n, giro), k = ancho * (.4 + i / n); return `M${dec1(x * 4 + (suerte('x', i + n) - .5) * k)} ${dec1(y * 1.86 + (suerte('y', i + n) - .5) * k)}h0`; }).join('');
      polvoGalaxia = `<svg viewBox="0 0 400 186">${`<path d="${brazo(0, 90, 17)}${brazo(Math.PI, 130, 26)}"/><path d="${brazo(.35, 34, 30)}${brazo(3.5, 46, 34)}"/>`}</svg>`;
    }
    return `<span class="w-mes-pts" aria-hidden="true">${polvoGalaxia}${gastos.map((v, i) => { const [x, y] = enEspiral(i / Math.max(1, dias - 1)); return `<i class="h${!v ? 0 : v <= max * .33 ? 1 : v <= max * .66 ? 2 : 3}${i === gastos.length - 1 ? ' hoy' : ''}" style="--x:${dec1(x)}%;--y:${dec1(y)}%"></i>`; }).join('')}</span>`;
  }

  // ---------- los mismos lugares, vistos desde los cuadros de Hoy ----------
  // Cada cuadro es una ventana a su sección. Se ve la orilla derecha del dibujo; el número y el texto quedan a la izquierda y abajo, sobre lo oscuro.
  const ventana = (dibujo, y = 'Max') => `<svg class="w-lugar" viewBox="0 0 400 168" preserveAspectRatio="xMaxY${y} slice" aria-hidden="true">${dibujo}</svg>`;
  const ventanaTareas = (pend, hoyS) => ventana(lugarTareas(pend, hoyS, { x0: 322, x1: 386, tope: 4, bajo: 34, alto: 34, talla: .66 }).dibujo);
  const ventanaGlobo = dias => ventana(`${lomas(1, 2)}${dias !== null ? planeta(true).replace('$T', `translate(${dias > 99 ? '386 19)scale(.5' : '376 28)scale(.86'})`) : ''}${lomas(3)}`);
  const ventanaMar = saldos => ventana(lugarMar(saldos, D.ajustes.oculto, { hondo: 74, alto: 20 }).dibujo, 'Mid');
  // la meta es una cumbre con bandera; el punto rojo va subiendo según lo que llevas
  const ventanaCumbre = p => { p = Math.max(0, Math.min(1, p)); const x = 268 + 76 * p, y = 138 - 92 * p; return ventana(`${lomas(1)}<path class="monte" d="M250 160L344 46L438 160Z"/><path class="sombra" d="M344 46L438 160H366Z"/><path class="nieve" d="M344 46L359 64L352 60L346 66L339 60L329 64Z"/><path class="asta" d="M344 46V26"/><path class="bandera" d="M344 26L358 31L344 36Z"/><circle class="abajo" cx="${dec1(x)}" cy="${dec1(y - 3)}" r="4.5"/>${lomas(3)}`); };
