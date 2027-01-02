  // ---------- LADEO: el cielo tiene fondo ----------
  // Al inclinar el celular, la pantalla es una ventana: lo más lejano (las estrellas) se recorre más, el sol o la luna menos, y la Tierra no se
  // recorre, gira tantito (así nunca deja un hueco en las orillas). Solo mueve capas que ya están dibujadas.
  // No hay un "derecho" fijo: el centro es como lo traes agarrado, y si cambias de postura se vuelve a centrar solo.
  const HONDO = { lejos: 24, cerca: 16, sol: 8, gira: 9, cabecea: 3.4, centra: 3.2, suave: 9, pulso: .6 }; // pixeles, grados, y segundos para volver a centrarse
  const ladeo = { x: 0, y: 0 }, visto = { x: 0, y: 0 }; // de -1 a 1, en el sentido de la pantalla; "visto" es lo mismo sin el temblor de la mano
  let haySensor = false, oyeLadeo = false, centroL = null, metaL = null, cuadroL = 0, antesL = 0, puestoL = '';
  const quiereLadeo = () => !menosMov && D.ajustes.ladeo !== false && typeof DeviceOrientationEvent !== 'undefined';
  // hacia dónde es "arriba" visto desde el celular. Con esto no importa si lo traes acostado, parado o de lado
  function arribaDe(beta, gamma, pantalla) {
    const r = Math.PI / 180, b = beta * r, g = gamma * r, a = pantalla * r, x = -Math.cos(b) * Math.sin(g), y = Math.sin(b);
    return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), Math.cos(b) * Math.cos(g)];
  }
  function alLadear(e) {
    if (e.beta == null || e.gamma == null) return; if (!haySensor) { haySensor = true; document.documentElement.classList.add('ladea'); } metaL = arribaDe(e.beta, e.gamma, (screen.orientation && screen.orientation.angle) || 0); if (!centroL) centroL = [...metaL];
    if (!cuadroL) cuadroL = requestAnimationFrame(pasoLadeo);
  }
  const frena = v => Math.tanh(v * 3.8); // al principio responde luego luego y en las orillas se va frenando
  function pasoLadeo(t) {
    cuadroL = 0; if (!metaL || !oyeLadeo) return; const dt = antesL ? Math.min(.1, (t - antesL) / 1000) : .016; antesL = t;
    const k = 1 - Math.exp(-dt / HONDO.centra), s = 1 - Math.exp(-dt * HONDO.suave), quieto = cieloHora !== null; // mientras recorres el día con el dedo, se queda derecho
    centroL = centroL.map((v, i) => v + (metaL[i] - v) * k);
    const x = quieto ? 0 : frena(metaL[0] - centroL[0]), y = quieto ? 0 : -frena(metaL[1] * centroL[2] - metaL[2] * centroL[1]);
    ladeo.x += (x - ladeo.x) * s; ladeo.y += (y - ladeo.y) * s; ponerLadeo();
    if (Math.hypot(x - ladeo.x, y - ladeo.y) > .008 || Math.hypot(...metaL.map((v, i) => v - centroL[i])) > .004) cuadroL = requestAnimationFrame(pasoLadeo); // termina de acomodarse aunque el sensor ya no diga nada
  }
  // El pulso de la mano no se dibuja: lo que se ve va tantito atrás y no se mueve hasta que de veras inclinas. En el reloj de estudio el eclipse se queda en su lugar, porque rodea a los números
  function ponerLadeo() {
    const dx = ladeo.x - visto.x, dy = ladeo.y - visto.y, d = Math.hypot(dx, dy) * HONDO.lejos, a = d > HONDO.pulso ? 1 - HONDO.pulso / d : 0; visto.x += dx * a; visto.y += dy * a;
    const c = `${(visto.x * HONDO.lejos).toFixed(1)},${(visto.y * HONDO.lejos).toFixed(1)}`, casas = document.querySelectorAll('.cielo, .escena, .can-cielo, .enf-cielo'); if (c === puestoL && [...casas].every(e => e.dataset.ladeo === c)) return; puestoL = c;
    const en = (e, k) => { if (e) e.style.translate = `${(visto.x * k).toFixed(1)}px ${(visto.y * k).toFixed(1)}px`; };
    for (const e of casas) { e.dataset.ladeo = c; e.style.setProperty('--ix', `${(visto.x * HONDO.lejos).toFixed(1)}px`); e.style.setProperty('--iy', `${(visto.y * HONDO.lejos).toFixed(1)}px`); en($('.cielo-estrellas', e), HONDO.cerca); en($('.cielo-arco, .esc-astro', e), HONDO.sol); }
  }
  // Solo se escucha al sensor mientras el cielo está a la vista
  function oirLadeo() {
    const si = quiereLadeo() && !document.hidden && (!tierra || seVeT); if (si === oyeLadeo) return; oyeLadeo = si;
    if (si) { centroL = metaL = null; antesL = 0; addEventListener('deviceorientation', alLadear); } else removeEventListener('deviceorientation', alLadear);
  }
  document.addEventListener('visibilitychange', oirLadeo);
  const filaLadeo = () => (!menosMov && (haySensor || D.ajustes.ladeo === false) ? `<div class="ajuste"><div>Cielo con profundidad<small>Las estrellas, el sol y la Tierra se mueven al inclinar tu celular</small></div><button class="interruptor" id="ladeo" role="switch" aria-checked="${D.ajustes.ladeo !== false}" aria-label="Cielo con profundidad"></button></div>` : '');
  function conectarLadeo() {
    const b = $('#ladeo'); if (!b) return;
    b.onclick = () => { const si = D.ajustes.ladeo === false; if (si) delete D.ajustes.ladeo; else D.ajustes.ladeo = false; guardar(); vibra(10); b.setAttribute('aria-checked', String(si)); oirLadeo(); if (!si) { ladeo.x = ladeo.y = visto.x = visto.y = 0; ponerLadeo(); } };
  }
