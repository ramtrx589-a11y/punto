  // ---------- TU SEMANA EN PUNTOS ----------
  // Una imagen para compartir, con el mismo cielo de Hoy. Solo lleva números: ni nombre, ni materias, ni dinero.
  const DIG = { // dígitos de puntos de 4 × 7, para la racha
    0: ['.##.', '#..#', '#..#', '#..#', '#..#', '#..#', '.##.'], 1: ['..#.', '.##.', '..#.', '..#.', '..#.', '..#.', '.###'],
    2: ['.##.', '#..#', '...#', '..#.', '.#..', '#...', '####'], 3: ['###.', '...#', '...#', '.##.', '...#', '...#', '###.'],
    4: ['#..#', '#..#', '#..#', '####', '...#', '...#', '...#'], 5: ['####', '#...', '###.', '...#', '...#', '#..#', '.##.'],
    6: ['.##.', '#...', '#...', '###.', '#..#', '#..#', '.##.'], 7: ['####', '...#', '..#.', '..#.', '.#..', '.#..', '.#..'],
    8: ['.##.', '#..#', '#..#', '.##.', '#..#', '#..#', '.##.'], 9: ['.##.', '#..#', '#..#', '.###', '...#', '...#', '.##.'],
  };
  const TINTA = { blanco: '#f5f3ff', tenue: '#b0abcf', apagado: '#2f2a55', rojo: '#ee2f3b', claro: '#ddd8fa' };
  // lo que comparten las dos imágenes (la semana y el año): punto, texto, estrella, cielo y lomas
  function pincel(lienzo) {
    const x = lienzo.getContext('2d'), W = lienzo.width, letra = getComputedStyle(document.body).fontFamily;
    const forma = (d, color, ex, ey, k) => { x.save(); x.translate(ex, ey); x.scale(k, k); x.fillStyle = color; x.fill(new Path2D(d)); x.restore(); };
    return { x, W, punto: (cx, cy, r, color) => { x.fillStyle = color; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); },
      texto: (t, px, py, tam, color, lado = 'left', peso = 400) => { x.font = `${peso} ${tam}px ${letra}`; x.fillStyle = color; x.textAlign = lado; x.fillText(t, px, py); return x.measureText(t).width; },
      estrella: (cx, cy, r, color) => forma(ESTRELLA, color, cx, cy, r),
      cielo: (alto, arriba, abajo) => { const g = x.createLinearGradient(0, 0, 0, alto); g.addColorStop(0, css3(arriba)); g.addColorStop(.9, css3(abajo)); x.fillStyle = g; x.fillRect(0, 0, W, alto);
        // la Vía Láctea en diagonal: manchas de luz que se suman, y polvo de estrellas siempre igual
        x.save(); x.globalCompositeOperation = 'lighter';
        [[.12, .74, .5, '96,58,190', .3], [.38, .52, .44, '170,70,180', .26], [.62, .34, .46, '226,110,170', .24], [.9, .14, .42, '92,84,220', .28]].forEach(([u, v, r, c, a]) => { const m = x.createRadialGradient(u * W, v * alto, 0, u * W, v * alto, r * W); m.addColorStop(0, `rgba(${c},${a})`); m.addColorStop(1, `rgba(${c},0)`); x.fillStyle = m; x.fillRect(0, 0, W, alto); });
        for (let i = 0; i < 150; i++) { const l = suerte('t', i) > .9 ? 3 : 1.8; x.fillStyle = `rgba(255,255,255,${(.18 + .5 * suerte('b', i)).toFixed(2)})`; x.fillRect(suerte('x', i) * W, suerte('y', i) * alto * .86, l, l); } x.restore(); },
      // las mismas tres lomas de Hoy, a lo ancho de la imagen; la de enfrente se funde con lo oscuro de abajo
      lomas: (y, alto, color) => { const kx = W / 400, ky = alto / 74; x.save(); x.translate(0, y); x.scale(kx, ky);
        [['M0 26C46 2 92 4 142 22S238 46 288 22 366 2 400 14V74H0Z', .5], ['M0 40C52 52 92 26 150 32S250 58 300 44 372 26 400 34V74H0Z', .76], ['M0 62C70 44 128 52 190 60S320 66 400 50V76H0Z', 1]].forEach(([d, k]) => { x.fillStyle = css3(mezcla(color, ESPACIO, k)); x.fill(new Path2D(d)); }); x.restore(); } };
  }
  function datosSemana(atras = 0) {
    const h = hoyD(), lunes = masDias(h, -((h.getDay() + 6) % 7) - 7 * atras), dias = Array.from({ length: 7 }, (_, i) => iso(masDias(lunes, i))), fin = dias[6];
    const suyas = D.tareas.filter(t => t.fecha >= dias[0] && t.fecha <= fin), hechas = suyas.filter(t => t.hecha), min = dias.map(f => D.estudio.filter(e => e.fecha === f).reduce((s, e) => s + e.min, 0));
    const a = deIso(dias[0]), b = deIso(fin), rango = a.getMonth() === b.getMonth() ? `${a.getDate()} al ${b.getDate()} de ${MESES[b.getMonth()]}` : `${a.getDate()} de ${MESES[a.getMonth()]} al ${b.getDate()} de ${MESES[b.getMonth()]}`;
    return { ini: dias[0], rango, de: suyas.length, hechas: hechas.length, aTiempo: hechas.filter(t => t.hechaEn && t.hechaEn <= t.fecha).length, min, total: min.reduce((x, y) => x + y, 0), dias: min.filter(Boolean).length, racha: rachaATiempo(atras ? fin : null) };
  }
  const hayEnSemana = s => s.hechas + s.total > 0;
  const fraseSemana = s => [s.de && `${s.hechas} de ${s.de} ${s.de === 1 ? 'entrega' : 'entregas'}`, s.total && `${fmtMin(s.total)} de estudio`, s.racha >= 2 && `racha de ${s.racha} a tiempo`].filter(Boolean).join(', ') || 'Todavía no hay nada anotado';
  function dibujarSemana(lienzo, s) {
    const { x, W, punto, texto, estrella, cielo, lomas } = pincel(lienzo), H = lienzo.height, { blanco: BLANCO, tenue: TENUE, apagado: APAGADO, rojo: ROJO } = TINTA;
    const conTareas = s.de > 0, avance = conTareas ? s.hechas / s.de : s.dias / 7, [arriba, abajo] = [ESPACIO, [70, 32, 84]];
    x.fillStyle = css3(ESPACIO); x.fillRect(0, 0, W, H); cielo(930, arriba, abajo);
    texto('Mi semana', 90, 112, 54, BLANCO, 'left', 700); texto(s.rango, W - 90, 112, 34, TINTA.claro, 'right');
    // el arco es la semana de entregas: el sol va en lo que llevas. Debajo, la constelación: una estrella por entrega (o por día, si solo estudiaste)
    const CX = W / 2, CY = 668, R = 430, aRad = g => (g - 90) * Math.PI / 180, g0 = ARCO.lado, sol = -g0 + 2 * g0 * avance;
    const arco = (a, b, ancho, color) => { x.beginPath(); x.arc(CX, CY, R, aRad(a), aRad(b)); x.lineWidth = ancho; x.lineCap = 'round'; x.strokeStyle = color; x.stroke(); };
    arco(-g0, g0, 4, 'rgba(255,255,255,.28)'); if (avance > 0) arco(-g0, sol, 13, BLANCO);
    lomas(812, 122, abajo);
    const sx = CX + R * Math.cos(aRad(sol)), sy = CY + R * Math.sin(aRad(sol)), brillo = x.createRadialGradient(sx, sy, 20, sx, sy, 92); brillo.addColorStop(0, 'rgba(255,96,72,.55)'); brillo.addColorStop(1, 'rgba(255,96,72,0)');
    x.fillStyle = brillo; x.fillRect(sx - 92, sy - 92, 184, 184); punto(sx, sy, 34, '#ec2f36');
    const n = conTareas ? Math.min(TOPE_ESTRELLAS, s.de) : 7, on = conTareas ? prendidas(s.hechas, s.de) : s.dias, p = bajoArco(constelacion(n, semillaSemana(s.ini)), { cx: CX, cy: CY, r: R, x0: 270, x1: 810, aire: 80, piso: 480 });
    if (on > 1) { x.setLineDash([7, 10]); x.lineWidth = 3; x.lineCap = 'butt'; x.strokeStyle = 'rgba(255,255,255,.4)'; x.beginPath(); p.slice(0, on).forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q))); x.stroke(); x.setLineDash([]); }
    p.forEach(([a, b], i) => (i < on ? estrella(a, b, 24, '#fff') : punto(a, b, 6, 'rgba(255,255,255,.45)')));
    texto(String(conTareas ? s.hechas : s.total), W / 2, 782, 300, '#fff', 'center', 800);
    texto(conTareas ? `de ${s.de} ${s.de === 1 ? 'entrega' : 'entregas'}` : 'minutos de estudio', W / 2, 978, 46, BLANCO, 'center', 600);
    texto(conTareas ? (s.aTiempo === s.hechas && s.hechas ? 'todas a tiempo' : `${s.aTiempo} a tiempo`) : `en ${s.dias} ${s.dias === 1 ? 'día' : 'días'}`, W / 2, 1026, 34, TENUE, 'center');
    for (let i = 0; i < 31; i++) punto(90 + i * 30, 1070, 3, APAGADO); // la raya, también de puntos
    // estudio: una columna por día; cada punto son 15 minutos (o más, si un día se sale)
    const max = Math.max(...s.min), paso = max <= 75 ? 15 : max <= 150 ? 30 : 60, C = 58;
    texto('Estudio', 90, 1128, 32, TENUE); texto(fmtMin(s.total), 90 + 6 * C + 20, 1128, 32, BLANCO, 'right', 600);
    s.min.forEach((m, d) => { const llenos = Math.min(5, Math.ceil(m / paso)); for (let k = 0; k < 5; k++) punto(100 + d * C, 1260 - k * 25, k < llenos ? 9.5 : 7.5, k < llenos ? BLANCO : APAGADO); texto('LMMJVSD'[d], 100 + d * C, 1302, 24, TENUE, 'center'); });
    // racha, con dígitos de puntos
    const conRacha = s.racha >= 1, num = [...String(Math.min(999, conRacha ? s.racha : s.dias))], P = 19, x1 = 640;
    texto(conRacha ? 'Racha' : 'Días con estudio', x1, 1128, 32, TENUE);
    num.forEach((ch, i) => DIG[ch].forEach((fila, fy) => [...fila].forEach((c, fx) => punto(x1 + 9 + (i * 5 + fx) * P, 1158 + fy * P, c === '#' ? 7.6 : 3, c === '#' ? BLANCO : APAGADO))));
    if (conRacha) { const xt = x1 + num.length * 5 * P + 14; texto(s.racha === 1 ? 'entrega' : 'entregas', xt, 1226, 30, TENUE); texto('a tiempo', xt, 1264, 30, TENUE); }
    punto(W - 172, 1294, 8, ROJO); texto('Punto', W - 90, 1304, 30, TENUE, 'right', 600);
  }
  function hojaSemana() {
    const esta = datosSemana(0), pasada = datosSemana(1); let atras = !hayEnSemana(esta) && hayEnSemana(pasada) ? 1 : 0, imagen = null;
    abrirHoja(`<h3>Tu semana en puntos</h3>
      <div class="pastillas" id="sem-cual">${['Esta semana', 'La pasada'].map((t, i) => `<button class="pastilla ${i === atras ? 'sel' : ''}" data-v="${i}">${t}</button>`).join('')}</div>
      <canvas class="sem-img" id="sem-img" width="1080" height="1350" role="img"></canvas>
      <p class="tenue" id="sem-nota">Solo lleva números: ni tu nombre, ni tus materias, ni tu dinero.</p>
      <div class="acciones pegado"><button class="btn" id="sem-ok">Compartir imagen</button></div>`, c => {
      const lienzo = $('#sem-img', c), pintar = () => {
        const s = atras ? pasada : esta; dibujarSemana(lienzo, s); lienzo.setAttribute('aria-label', `Tu semana del ${s.rango}: ${fraseSemana(s)}.`);
        $('#sem-ok', c).disabled = !hayEnSemana(s); $('#sem-nota', c).textContent = hayEnSemana(s) ? 'Solo lleva números: ni tu nombre, ni tus materias, ni tu dinero.' : 'Cuando entregues algo o estudies un rato, aquí sale tu imagen.';
        imagen = new Promise(ok => lienzo.toBlob(ok, 'image/png')); // se prepara desde ahora: "Compartir" tiene que responder al toque
        if (!menosMov) lienzo.animate([{ clipPath: 'circle(8% at 50% 38%)' }, { clipPath: 'circle(82% at 50% 40%)' }], { duration: 480, easing: 'cubic-bezier(.2,.9,.2,1)' }); // se abre desde el centro
      };
      pastillas($('#sem-cual', c), v => { atras = Number(v); pintar(); }); pintar();
      $('#sem-ok', c).onclick = async e => {
        const b = await imagen, ini = (atras ? pasada : esta).ini; if (!b) return error('No se pudo hacer la imagen.');
        try { await compartirArchivo(`punto-semana-${ini}.png`, b, 'image/png', 'Mi semana'); chispas(e.target); } catch (x) { if (x.name !== 'AbortError') aviso('No se pudo compartir.'); }
      };
    });
  }
