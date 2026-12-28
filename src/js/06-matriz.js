  // ---------- matriz Glyph (como la de atrás del Nothing Phone 3) ----------
  // 25×25 LEDs recortados en círculo. Los números se dibujan con dígitos de 4×7 (al doble si caben) y el anillo de
  // afuera marca un avance (las horas del día, la semana de tareas…). Se toca para cambiar de dato.
  const GN = 25, GC = 12, LEDS = [];
  for (let y = 0; y < GN; y++) for (let x = 0; x < GN; x++) {
    const d = Math.hypot(x - GC, y - GC);
    if (d <= 12.45) LEDS.push({ x, y, d, anillo: d > 11.55, f: (Math.atan2(x - GC, GC - y) / (2 * Math.PI) + 1) % 1 });
  }
  const ANILLO = LEDS.filter(l => l.anillo).sort((a, b) => a.f - b.f);
  const DIG = {
    0: ['.##.', '#..#', '#..#', '#..#', '#..#', '#..#', '.##.'], 1: ['..#.', '.##.', '..#.', '..#.', '..#.', '..#.', '.###'],
    2: ['.##.', '#..#', '...#', '..#.', '.#..', '#...', '####'], 3: ['###.', '...#', '...#', '.##.', '...#', '...#', '###.'],
    4: ['#..#', '#..#', '#..#', '####', '...#', '...#', '...#'], 5: ['####', '#...', '###.', '...#', '...#', '#..#', '.##.'],
    6: ['.##.', '#...', '#...', '###.', '#..#', '#..#', '.##.'], 7: ['####', '...#', '..#.', '..#.', '.#..', '.#..', '.#..'],
    8: ['.##.', '#..#', '#..#', '.##.', '#..#', '#..#', '.##.'], 9: ['.##.', '#..#', '#..#', '.###', '...#', '...#', '.##.'],
    '%': ['#...', '#..#', '..#.', '.#..', '#...', '#..#', '...#'],
  };
  // devuelve el conjunto de LEDs "x,y" que forman el texto, centrado en la matriz
  function pixelesTexto(txt) {
    const s = [...String(txt)], esc2 = s.length <= 2 ? 2 : 1, ancho = s.length * 4 * esc2 + (s.length - 1) * esc2, alto = 7 * esc2;
    const x0 = Math.floor((GN - ancho) / 2), y0 = Math.floor((GN - alto) / 2), on = new Set();
    s.forEach((ch, i) => (DIG[ch] || []).forEach((fila, fy) => [...fila].forEach((c, fx) => {
      if (c !== '#') return;
      for (let a = 0; a < esc2; a++) for (let b = 0; b < esc2; b++) on.add(`${x0 + i * (4 * esc2 + esc2) + fx * esc2 + a},${y0 + fy * esc2 + b}`);
    })));
    return on;
  }
  // caras de la matriz: cada una dice un número, cuánto se ha avanzado (0 a 1) y su texto
  function carasMatriz() {
    const h = hoyD(), hoyS = iso(h), ahora = new Date(), caras = [];
    caras.push({ id: 'dia', num: h.getDate(), avance: (ahora.getHours() * 60 + ahora.getMinutes()) / 1440, et: `Hoy es ${h.getDate()}. El anillo marca cuánto va del día; toca para ver más` });
    const pend = D.tareas.filter(t => !t.hecha), lunes = iso(masDias(h, -((h.getDay() + 6) % 7))), domingo = iso(masDias(deIso(lunes), 6));
    const semana = D.tareas.filter(t => t.fecha >= lunes && t.fecha <= domingo), hechasSem = semana.filter(t => t.hecha).length;
    caras.push({ id: 'tareas', num: Math.min(99, pend.length), avance: semana.length ? hechasSem / semana.length : 0,
      et: `${pend.length} ${pend.length === 1 ? 'tarea pendiente' : 'tareas pendientes'} · ${semana.length ? `entregaste ${hechasSem} de ${semana.length} de esta semana` : 'nada para esta semana'}` });
    const sig = proximos()[0];
    if (sig) caras.push({ id: 'cumple', num: Math.min(999, sig.dias), avance: 1 - sig.dias / 365, et: sig.dias === 0 ? `Hoy cumple ${sig.p.nombre}` : `${sig.dias} ${sig.dias === 1 ? 'día' : 'días'} para el cumpleaños de ${sig.p.nombre}` });
    const meta = D.metas[0];
    if (meta) { const k = Math.max(0, Math.min(1, ahorrado(meta.id) / meta.objetivo)); caras.push({ id: 'meta', num: `${Math.floor(k * 100)}%`, avance: k, et: `${Math.floor(k * 100)}% de tu meta: ${meta.nombre}` }); }
    void hoyS;
    return caras;
  }
  let caraMatriz = 0;
  function svgMatriz(cara) {
    const on = pixelesTexto(cara.num), n = ANILLO.length, prendidos = Math.round(cara.avance * n), ahora = cara.id === 'dia' ? Math.min(n - 1, Math.floor(cara.avance * n)) : -1;
    const anilloOn = new Map(ANILLO.map((l, i) => [l, i === ahora ? 'r p' : i < prendidos ? 'a' : '']));
    // los LEDs apagados son un solo patrón recortado en círculo; solo los prendidos son elementos (de ~490 a ~200 nodos)
    let p = '';
    for (const l of LEDS) {
      const c = l.anillo ? anilloOn.get(l) : on.has(`${l.x},${l.y}`) ? 'on' : '';
      if (c) p += `<circle cx="${l.x + .5}" cy="${l.y + .5}" r=".36" class="${c}" style="--d:${Math.round(l.d)}"/>`;
    }
    return `<svg class="gm-leds" viewBox="0 0 25 25" aria-hidden="true"><defs><pattern id="gm-off" width="1" height="1" patternUnits="userSpaceOnUse"><circle cx=".5" cy=".5" r=".36"/></pattern>
      <clipPath id="gm-c"><circle cx="12.5" cy="12.5" r="12.86"/></clipPath></defs><rect class="gm-off" width="25" height="25" fill="url(#gm-off)" clip-path="url(#gm-c)"/>${p}</svg>`;
  }
  // la matriz de Hoy: un botón que cambia de cara al tocarlo (el texto de abajo dice qué muestra)
  function matrizHoy() {
    const caras = carasMatriz(); if (caraMatriz >= caras.length) caraMatriz = 0;
    const c = caras[caraMatriz];
    return `<button class="gm" id="matriz" aria-describedby="gm-et" aria-label="Cambiar el dato de la matriz (${caraMatriz + 1} de ${caras.length})">${svgMatriz(c)}</button>
      <p class="gm-et" id="gm-et" aria-live="polite">${esc(c.et)}</p>
      <span class="gm-pasos" aria-hidden="true">${caras.map((_, i) => `<i class="${i === caraMatriz ? 'on' : ''}"></i>`).join('')}</span>`;
  }
  function conectarMatriz() {
    const b = $('#matriz'); if (!b) return;
    b.onclick = () => {
      const caras = carasMatriz(); caraMatriz = (caraMatriz + 1) % caras.length; vibra(6); b.classList.add('tocada');
      const c = caras[caraMatriz];
      b.innerHTML = svgMatriz(c); b.setAttribute('aria-label', `Cambiar el dato de la matriz (${caraMatriz + 1} de ${caras.length})`);
      $('#gm-et').textContent = c.et;
      $$('.gm-pasos i').forEach((x, i) => x.classList.toggle('on', i === caraMatriz));
    };
  }
