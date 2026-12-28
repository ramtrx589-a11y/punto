  // ---------- ¿CUÁNTO NECESITO SACAR? ----------
  // Con porcentajes en todas: falta calificar 100 − lo anotado. Sin porcentajes: la que sigue cuenta igual que las demás,
  // o lo que tú digas que vale (p. ej. el examen final es el 40%).
  function cuentaNecesaria(lista, meta, vale) {
    const escala = D.ajustes.escala, prom = promedioDe(lista), ponderado = lista.every(x => x.peso > 0);
    let x, ya;
    if (ponderado) { const suma = lista.reduce((s, c) => s + c.peso, 0); x = (100 - suma) / 100; ya = lista.reduce((s, c) => s + c.valor * c.peso, 0) / 100; if (x < .0005) return { cerrado: true, prom, ponderado }; }
    else { x = vale ? vale / 100 : 1 / (lista.length + 1); ya = prom * (1 - x); }
    // se redondea hacia arriba: si dice 72.4, con 72.4 sí alcanza
    return { ponderado, x, minimo: ya, maximo: ya + escala * x, necesita: Math.ceil(((meta - ya) / x) * 10 - 1e-6) / 10 };
  }
  const LEDS_REGLA = 25;
  function seccionNecesito(materia, lista) {
    const { escala, aprobatoria } = D.ajustes, f = D.finales[materia] || {}, meta = f.meta || null, ponderado = lista.every(x => x.peso > 0);
    const metas = [[null, `Pasar con ${fmtCalif(aprobatoria)}`], ...[.7, .8, .9, 1].filter(m => m * escala > aprobatoria).map(m => [m, fmtCalif(m * escala)])];
    if (meta && !metas.some(m => m[0] === meta)) metas.push([meta, fmtCalif(meta * escala)]);
    const queda = ponderado ? 100 - lista.reduce((s, x) => s + x.peso, 0) : 0;
    return `<section class="necesito" id="necesito" aria-labelledby="ne-t"><h4 id="ne-t">¿Cuánto necesito sacar?</h4>
      <div class="pastillas desliza" id="ne-meta" role="group" aria-label="Qué quieres lograr">${metas.map(([v, t]) => `<button class="pastilla ${v === meta ? 'sel' : ''}" data-v="${v == null ? '' : v}" aria-pressed="${v === meta}">${t}</button>`).join('')}</div>
      ${ponderado ? (queda > .05 ? `<p class="tenue ne-nota">Te falta calificar el ${fmtCalif(queda)}%.</p>` : '')
        : `<label class="etq" for="ne-vale">Lo que falta vale <b id="ne-vale-t"></b></label><input type="range" class="rango" id="ne-vale" min="5" max="95" step="5" value="${f.vale || Math.round(20 / (lista.length + 1)) * 5}">`}
      <div class="ne-res"><b class="dot" id="ne-num"></b><p id="ne-txt" role="status"></p></div>
      <div class="regla" id="ne-regla" aria-hidden="true">${Array.from({ length: LEDS_REGLA }, (_, i) => `<i style="--k:${i}"></i>`).join('')}</div>
      <div class="regla-et" aria-hidden="true"><span>0</span><span>${escala}</span></div></section>`;
  }
  function conectarNecesito(c, materia, lista) {
    const sec = $('#necesito', c); if (!sec) return;
    const { escala, aprobatoria } = D.ajustes, est = { vale: null, meta: null, ...D.finales[materia] }, rango = $('#ne-vale', sec);
    const pintar = () => {
      const meta = est.meta ? est.meta * escala : aprobatoria, r = cuentaNecesaria(lista, meta, est.vale), num = $('#ne-num', sec), txt = $('#ne-txt', sec);
      const logro = est.meta ? `terminar con ${fmtCalif(meta)}` : 'pasar'; let n = 0, clase = '';
      if ($('#ne-vale-t', sec)) $('#ne-vale-t', sec).textContent = est.vale ? `${est.vale}% de tu calificación final` : 'lo mismo que cada una de las otras';
      if (r.cerrado) { const pasa = r.prom >= meta - 1e-6; num.textContent = fmtCalif(r.prom); clase = pasa ? 'bien' : 'mal'; n = r.prom / escala; txt.textContent = pasa ? `Ya está calificado el 100% y sí alcanza para ${logro}.` : `Ya está calificado el 100% y no alcanza para ${logro}.`; }
      else if (r.necesita <= 0) { num.textContent = '0'; clase = 'bien'; txt.textContent = `Ya lo tienes: aunque saques 0 en lo que falta, alcanza para ${logro}.`; }
      else if (r.necesita > escala) { num.textContent = '–'; clase = 'mal'; n = 1; txt.textContent = `No alcanza para ${logro}: con ${escala} en lo que falta llegas a ${fmtCalif(Math.floor(r.maximo * 10 + 1e-6) / 10)}.`; }
      else { num.textContent = fmtCalif(r.necesita); n = r.necesita / escala; txt.textContent = `es lo mínimo que necesitas en lo que falta para ${logro}.`; }
      sec.dataset.estado = clase;
      const hasta = Math.ceil(n * LEDS_REGLA - 1e-6); $$('#ne-regla i', sec).forEach((x, i) => x.classList.toggle('on', i < hasta));
    };
    const recordar = () => { if (est.vale || est.meta) D.finales[materia] = { ...est }; else delete D.finales[materia]; guardar(); };
    pastillas($('#ne-meta', sec), (v, b) => { est.meta = v ? Number(v) : null; $$('#ne-meta .pastilla', sec).forEach(x => x.setAttribute('aria-pressed', String(x === b))); pintar(); recordar(); });
    if (rango) { rango.oninput = () => { est.vale = Number(rango.value); pintar(); }; rango.onchange = () => { vibra(5); recordar(); }; }
    pintar();
  }
  // para la lista de materias: qué se necesita en la que sigue para pasar (solo si vas abajo)
  function pistaPasar(materia, lista) {
    const apr = D.ajustes.aprobatoria, r = cuentaNecesaria(lista, apr, (D.finales[materia] || {}).vale);
    return r.cerrado ? '' : r.necesita > D.ajustes.escala ? 'con una más no alcanza para pasar' : `para pasar necesitas ${fmtCalif(Math.max(0, r.necesita))} en lo que falta`;
  }
