  // ---------- avisos, vibración, chispas y números que cuentan ----------
  let tAviso, nAviso = 0;
  function aviso(txt, boton) {
    nAviso++; const a = $('#aviso'); a.innerHTML = esc(txt) + (boton ? `<button>${esc(boton.texto)}</button>` : '');
    if (boton) a.querySelector('button').onclick = () => { boton.accion(); a.classList.remove('ver'); };
    // con "Deshacer" una raya se vacía en los 6 s que hay para arrepentirse (se reinicia en cada aviso)
    a.classList.remove('con-boton'); if (boton) { void a.offsetWidth; a.classList.add('con-boton'); }
    a.classList.add('ver'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('ver'), boton ? 6000 : 2600);
  }
  // FLIP: anota dónde estaba cada fila, redibuja y desliza cada una de su lugar viejo al nuevo (solo transform).
  // Así, al entregar o borrar algo, el resto de la lista sube en vez de brincar.
  function reacomodar(redibujar, sel = '[data-id], [data-pid]') {
    if (menosMov) return redibujar();
    const antes = new Map($$(sel, vista).map(el => [el.dataset.id || el.dataset.pid, el.getBoundingClientRect().top]));
    redibujar();
    $$(sel, vista).forEach(el => {
      const t0 = antes.get(el.dataset.id || el.dataset.pid); if (t0 == null) return;
      const dy = t0 - el.getBoundingClientRect().top; if (Math.abs(dy) < 1 || Math.abs(dy) > innerHeight) return;
      el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.9,.2,1)' });
    });
  }
  // un aviso que se programa para después (p. ej. "quedó en negativo") no debe tapar uno más nuevo, como un error
  const avisoLuego = (txt, ms) => { const n = nAviso; setTimeout(() => { if (n === nAviso) aviso(txt); }, ms); };
  const vibra = p => { if (D.ajustes.vibrar !== false && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* sin vibrador */ } };
  const error = txt => { vibra([18, 40, 18]); aviso(txt); };
  function chispas(el, n = 14) {
    if (menosMov || !el) return; const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    for (let i = 0; i < n; i++) {
      const c = document.createElement('i'), a = (Math.PI * 2 * i) / n + Math.random() * .4, d = 34 + Math.random() * 40;
      c.className = 'chispa' + (i % 4 === 0 ? ' r' : ''); c.style.left = x - 3 + 'px'; c.style.top = y - 3 + 'px';
      c.style.setProperty('--dx', Math.cos(a) * d + 'px'); c.style.setProperty('--dy', Math.sin(a) * d + 'px');
      document.body.appendChild(c); setTimeout(() => c.remove(), 800);
    }
  }
  // al entrar a una sección los números cuentan desde 0; al refrescarla, desde el valor que ya se veía
  // al abrir la app salen ya completos: lo primero que quieres es leerlos
  const ultimos = new Map(); let animar = true, primera = false; // primera: es la primera pantalla desde que se abrió la app
  // corre algo justo después de que el navegador dibujó la pantalla (escondida no dibuja: entonces, de una vez)
  const trasDibujar = f => (document.hidden ? f() : requestAnimationFrame(() => setTimeout(f, 0)));
  function contar(root = vista) {
    $$('[data-cuenta]', root).forEach(el => {
      const fin = Number(el.dataset.cuenta), clave = el.dataset.clave, fmt = el.dataset.fmt === 'pesos' ? pesos : el.dataset.fmt === 'calif' ? fmtCalif : n => String(Math.round(n));
      const ini = primera ? fin : animar ? 0 : clave && ultimos.has(clave) ? ultimos.get(clave) : fin;
      if (clave) ultimos.set(clave, fin);
      if (menosMov || ini === fin) { el.textContent = fmt(fin); return; }
      el.textContent = fmt(ini);
      const t0 = performance.now(), dur = 700;
      const paso = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(ini + (fin - ini) * e); if (k < 1) requestAnimationFrame(paso); else el.textContent = fmt(fin); };
      requestAnimationFrame(paso);
    });
    requestAnimationFrame(() => {
      $$('[data-ancho]', root).forEach(i => { i.style.width = i.dataset.ancho; });
      $$('.anillo .avance', root).forEach(c => { c.style.strokeDashoffset = c.dataset.off; });
    });
  }
  // anillo de 12 puntos: se prenden según lo que llevas hecho (antes giraba sin decir nada, como si algo estuviera cargando)
  function matriz(hechas, total) {
    const n = total ? (hechas ? Math.max(1, Math.floor(12 * hechas / total)) : 0) : 0; let p = '';
    for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 + i * Math.PI / 6, x = 32 + 24 * Math.cos(a), y = 32 + 24 * Math.sin(a); p += `<circle class="${i < n ? 'on' : ''}" style="--k:${i}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2"/>`; }
    return `<svg class="matriz" viewBox="0 0 64 64" aria-hidden="true">${p}<circle cx="32" cy="32" r="5" class="r"/></svg>`;
  }
  // lo que acabas de anotar se abre como un renglón nuevo en su lugar, para que veas dónde quedó
  let recien = null;
  const marcarRecien = id => { recien = id; setTimeout(() => { if (recien === id) recien = null; }, 1400); };
  const esRecien = id => (id === recien ? ' recien' : '');
  const anillo = (pct, txt) => { const r = 36, c = 2 * Math.PI * r, k = Math.max(0, Math.min(1, pct || 0));
    return `<svg class="anillo" viewBox="0 0 84 84" aria-hidden="true"><circle class="base" cx="42" cy="42" r="${r}"/><circle class="avance" cx="42" cy="42" r="${r}" stroke-dasharray="${c.toFixed(1)}" style="stroke-dashoffset:${(animar ? c : c * (1 - k)).toFixed(1)}" data-off="${(c * (1 - k)).toFixed(1)}"/><text x="42" y="50" text-anchor="middle">${esc(txt)}</text></svg>`; };
  const pct = (a, b) => (b > 0 ? Math.floor(100 * Math.max(0, a) / b) : 0) + '%';
  // dibujos de puntos (# blanco, r rojo) que se encienden uno por uno
  const GLIFOS = {
    tareas: ['........#', '.......##', '......##.', '#....##..', '##..##...', '.####....', '..##.....'],
    dinero: ['...r...', '.#####.', '##.#...', '.###...', '...###.', '...#.##', '.#####.', '...#...'],
    cumple: ['..r.r.r..', '..#.#.#..', '.#######.', '.#.#.#.#.', '#########', '#.......#', '#########'],
    horario: ['..#####..', '.#.....#.', '#...#...#', '#...#...#', '#...r##.#', '#.......#', '.#.....#.', '..#####..'],
    calif: ['....r....', '...###...', '#########', '.#######.', '..#####..', '.###.###.', '##.....##'],
  };
  function glifo(nombre) {
    const f = GLIFOS[nombre], s = 12; let k = 0, p = '';
    f.forEach((fila, y) => [...fila].forEach((ch, x) => {
      p += ch === '.' ? `<circle class="off" cx="${x * s + 6}" cy="${y * s + 6}" r="3.6"/>` : `<circle class="on${ch === 'r' ? ' r' : ''}" style="--k:${k++}" cx="${x * s + 6}" cy="${y * s + 6}" r="4.6"/>`;
    }));
    return `<svg class="glifo" viewBox="0 0 ${f[0].length * s} ${f.length * s}" aria-hidden="true">${p}</svg>`;
  }
  const vacioGlifo = (g, txt) => `<div class="vacio-glifo">${glifo(g)}<p>${txt}</p></div>`;
  const ICO = {
    abajo: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>', arriba: '<svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg>',
    ajustes: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/></svg>',
    candado: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    izq: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    ojo: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    ojoNo: '<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a18 18 0 0 1-3.2 4.1M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7c1.8 0 3.4-.5 4.7-1.3M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
    lupa: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>', der: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  };
  const PALOMITA = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
