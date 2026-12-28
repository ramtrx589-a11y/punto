  // ---------- TU SEMANA EN PUNTOS ----------
  // Una imagen para compartir, dibujada con la misma matriz de Hoy. Solo lleva números: ni nombre, ni materias, ni dinero.
  function datosSemana(atras = 0) {
    const h = hoyD(), lunes = masDias(h, -((h.getDay() + 6) % 7) - 7 * atras), dias = Array.from({ length: 7 }, (_, i) => iso(masDias(lunes, i))), fin = dias[6];
    const suyas = D.tareas.filter(t => t.fecha >= dias[0] && t.fecha <= fin), hechas = suyas.filter(t => t.hecha), min = dias.map(f => D.estudio.filter(e => e.fecha === f).reduce((s, e) => s + e.min, 0));
    const a = deIso(dias[0]), b = deIso(fin), rango = a.getMonth() === b.getMonth() ? `${a.getDate()} al ${b.getDate()} de ${MESES[b.getMonth()]}` : `${a.getDate()} de ${MESES[a.getMonth()]} al ${b.getDate()} de ${MESES[b.getMonth()]}`;
    return { ini: dias[0], rango, de: suyas.length, hechas: hechas.length, aTiempo: hechas.filter(t => t.hechaEn && t.hechaEn <= t.fecha).length, min, total: min.reduce((x, y) => x + y, 0), dias: min.filter(Boolean).length, racha: rachaATiempo(atras ? fin : null) };
  }
  const hayEnSemana = s => s.hechas + s.total > 0;
  const fraseSemana = s => [s.de && `${s.hechas} de ${s.de} ${s.de === 1 ? 'entrega' : 'entregas'}`, s.total && `${fmtMin(s.total)} de estudio`, s.racha >= 2 && `racha de ${s.racha} a tiempo`].filter(Boolean).join(', ') || 'Todavía no hay nada anotado';
  function dibujarSemana(lienzo, s) {
    const W = 1080, H = 1350, x = lienzo.getContext('2d'), letra = getComputedStyle(document.body).fontFamily, BLANCO = '#f4f4f5', TENUE = '#a1a4ab', APAGADO = '#26272c', ROJO = '#d71921';
    const punto = (cx, cy, r, color) => { x.fillStyle = color; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); };
    const texto = (t, px, py, tam, color, lado = 'left', peso = 400) => { x.font = `${peso} ${tam}px ${letra}`; x.fillStyle = color; x.textAlign = lado; x.fillText(t, px, py); return x.measureText(t).width; };
    x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
    texto('Mi semana', 90, 112, 54, BLANCO, 'left', 700); texto(s.rango, W - 90, 112, 34, TENUE, 'right');
    // la matriz: adentro el número de entregas y en el anillo cuánto llevas de la semana; si no hubo entregas, los minutos de estudio
    const G = 30, X0 = (W - GN * G) / 2, Y0 = 158, conTareas = s.de > 0, on = pixelesTexto(conTareas ? Math.min(99, s.hechas) : Math.min(999, s.total)), avance = conTareas ? s.hechas / s.de : s.dias / 7;
    const n = ANILLO.length, prendidos = Math.round(avance * n), orden = new Map(ANILLO.map((l, i) => [l, i]));
    for (const l of LEDS) { const i = orden.get(l), va = l.anillo ? i < prendidos : on.has(`${l.x},${l.y}`), cabeza = l.anillo && prendidos > 0 && i === prendidos - 1;
      punto(X0 + (l.x + .5) * G, Y0 + (l.y + .5) * G, va ? G * .38 : G * .3, cabeza ? ROJO : va ? BLANCO : APAGADO); }
    texto(conTareas ? `de ${s.de} ${s.de === 1 ? 'entrega' : 'entregas'}` : 'minutos de estudio', W / 2, 978, 46, BLANCO, 'center', 600);
    texto(conTareas ? (s.aTiempo === s.hechas && s.hechas ? 'todas a tiempo' : `${s.aTiempo} a tiempo`) : `en ${s.dias} ${s.dias === 1 ? 'día' : 'días'}`, W / 2, 1026, 34, TENUE, 'center');
    for (let i = 0; i < 31; i++) punto(90 + i * 30, 1070, 3, APAGADO); // la raya, también de puntos
    // estudio: una columna por día; cada punto son 15 minutos (o más, si un día se sale)
    const max = Math.max(...s.min), paso = max <= 75 ? 15 : max <= 150 ? 30 : 60, C = 58;
    texto('Estudio', 90, 1128, 32, TENUE); texto(fmtMin(s.total), 90 + 6 * C + 20, 1128, 32, BLANCO, 'right', 600);
    s.min.forEach((m, d) => { const llenos = Math.min(5, Math.ceil(m / paso)); for (let k = 0; k < 5; k++) punto(100 + d * C, 1260 - k * 25, k < llenos ? 9.5 : 7.5, k < llenos ? BLANCO : APAGADO); texto('LMMJVSD'[d], 100 + d * C, 1302, 24, TENUE, 'center'); });
    // racha, con los mismos dígitos de la matriz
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
        if (!menosMov) lienzo.animate([{ clipPath: 'circle(8% at 50% 40%)' }, { clipPath: 'circle(82% at 50% 40%)' }], { duration: 480, easing: 'cubic-bezier(.2,.9,.2,1)' }); // se enciende desde el centro, como la de Hoy
      };
      pastillas($('#sem-cual', c), v => { atras = Number(v); pintar(); }); pintar();
      $('#sem-ok', c).onclick = async e => {
        const b = await imagen, ini = (atras ? pasada : esta).ini; if (!b) return error('No se pudo hacer la imagen.');
        try { await compartirArchivo(`punto-semana-${ini}.png`, b, 'image/png', 'Mi semana'); chispas(e.target); } catch (x) { if (x.name !== 'AbortError') aviso('No se pudo compartir.'); }
      };
    });
  }
