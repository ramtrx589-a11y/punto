  // ---------- botón de atrás del celular ----------
  // La pila es: Hoy → otra sección → hoja abierta. Atrás cierra la hoja, luego regresa a Hoy, luego sale de la app.
  let prof = (history.state && history.state.p) || 0, ignorarPop = 0, ignorarHasta = 0, tHist = 0;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  function historial() {
    clearTimeout(tHist);
    tHist = setTimeout(() => {
      const t = (seccion && seccion !== 'hoy' ? 1 : 0) + (enfoqueAbierto ? 1 : 0) + (hojaAbierta ? 1 : 0);
      if (t > prof) while (prof < t) { prof++; history.pushState({ p: prof }, ''); }
      else if (t < prof) { ignorarPop++; ignorarHasta = Date.now() + 1000; history.go(t - prof); prof = t; }
    }, 0);
  }
  addEventListener('popstate', e => {
    if (ignorarPop && Date.now() < ignorarHasta) { ignorarPop--; return; }
    ignorarPop = 0; prof = (e.state && e.state.p) || 0;
    if (bloqueada) return;
    if (hojaAbierta) cerrarHoja(); else if (enfoqueAbierto) cerrarEnfoque(); else if (seccion !== 'hoy') ir('hoy'); else historial();
  });

  // ---------- hoja de abajo ----------
  let hojaAbierta = false, tCierre = 0, abridor = null;
  const hoja = $('#hoja'), panel = $('.hoja-panel'), fondo = $('.hoja-fondo');
  function abrirHoja(html, montar) {
    clearTimeout(tCierre);
    // el contenido de atrás se aleja desde el centro de lo que se está viendo (no desde arriba de la página)
    document.documentElement.style.setProperty('--hoja-y', `${Math.round(scrollY + innerHeight * .42)}px`);
    if (!hojaAbierta && document.activeElement && document.activeElement !== document.body && !panel.contains(document.activeElement)) abridor = document.activeElement;
    $('#hoja-cuerpo').innerHTML = html; hoja.hidden = false;
    const titulo = $('#hoja-cuerpo h3'); if (titulo) { titulo.id = 'hoja-titulo'; panel.setAttribute('aria-labelledby', 'hoja-titulo'); } else panel.removeAttribute('aria-labelledby'); // el lector de pantalla dice qué se abrió
    panel.scrollTop = 0; panel.style.transform = '';
    hojaAbierta = true; document.documentElement.classList.add('con-hoja');
    requestAnimationFrame(() => requestAnimationFrame(() => { if (hojaAbierta) hoja.classList.add('abierta'); }));
    if (montar) montar($('#hoja-cuerpo'));
    if (!panel.contains(document.activeElement)) panel.focus({ preventScroll: true });
    historial();
  }
  function cerrarHoja() {
    if (!hojaAbierta) return;
    hojaAbierta = false; hoja.classList.remove('abierta'); document.documentElement.classList.remove('con-hoja');
    if (panel.contains(document.activeElement)) document.activeElement.blur();
    // el foco regresa al botón que abrió la hoja (si sigue en la pantalla), para no perder el lugar con teclado o lector
    // (si la pantalla se redibujó mientras tanto, se busca el mismo botón por su id)
    const volver = abridor && !abridor.isConnected && abridor.id ? document.getElementById(abridor.id) : abridor; abridor = null;
    if (volver && volver.isConnected && !volver.closest('[hidden]')) try { volver.focus({ preventScroll: true }); } catch (e) { /* sin foco */ }
    tCierre = setTimeout(() => { hoja.hidden = true; $('#hoja-cuerpo').innerHTML = ''; }, 380);
    historial();
  }
  hoja.addEventListener('click', e => { if (e.target.closest('[data-cerrar]')) cerrarHoja(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && hojaAbierta) cerrarHoja(); });
  // arrastrar la hoja hacia abajo la cierra
  (() => {
    let y0 = 0, x0 = 0, t0 = 0, dy = 0, posible = false, activo = false;
    panel.addEventListener('touchstart', e => {
      activo = false; dy = 0;
      if (e.touches.length !== 1 || !hojaAbierta) { posible = false; return; }
      const t = e.touches[0]; y0 = t.clientY; x0 = t.clientX; t0 = performance.now();
      posible = !!e.target.closest('.hoja-agarre') || (panel.scrollTop <= 0 && !e.target.closest('input, textarea, select, .desliza'));
    }, { passive: true });
    panel.addEventListener('touchmove', e => {
      if (!posible) return;
      const t = e.touches[0], d = t.clientY - y0, dx = t.clientX - x0;
      if (!activo) {
        if (d > 10 && d > Math.abs(dx) * 1.2) { activo = true; panel.classList.add('arrastra'); }
        else { if (d < -6 || Math.abs(dx) > 10) posible = false; return; }
      }
      if (e.cancelable) e.preventDefault();
      dy = Math.max(0, d - 10); panel.style.transform = `translateY(${dy}px)`; fondo.style.opacity = String(Math.max(0, 1 - dy / 420));
    }, { passive: false });
    const soltar = () => {
      posible = false; if (!activo) return; activo = false;
      panel.classList.remove('arrastra'); fondo.style.opacity = ''; panel.style.transform = '';
      const v = dy / Math.max(1, performance.now() - t0);
      if (dy > 120 || (v > .5 && dy > 40)) cerrarHoja();
    };
    panel.addEventListener('touchend', soltar); panel.addEventListener('touchcancel', soltar);
  })();

  // pastillas que se eligen (una a la vez); "Otra fecha" no tiene data-v y abre el calendario
  function pastillas(cont, alElegir) {
    cont.addEventListener('click', e => {
      const b = e.target.closest('.pastilla[data-v]'); if (!b || !cont.contains(b)) return;
      $$('.pastilla', cont).forEach(x => x.classList.toggle('sel', x === b)); vibra(5); alElegir && alElegir(b.dataset.v, b);
    });
  }

  // ---------- navegación ----------
  const ORDEN = ['hoy', 'tareas', 'dinero', 'gente'];
  let seccion = null, diaVisto = hoyIso();
  const VISTAS = { hoy: vHoy, tareas: vTareas, dinero: vDinero, gente: vGente, ajustes: vAjustes, resumen: vResumen };
  const conVT = typeof document.startViewTransition === 'function';
  // dirPestana: al cambiar de pestaña dentro de una sección (Prepa → Horario) también hay transición, hacia ese lado
  // origen: el cuadro de Hoy que tocaste. Se convierte en la primera tarjeta de esa sección (y al volver, regresa a su lugar).
  const DESTINO = { dinero: '.saldo-c', tareas: '.estado', gente: '.sigue', resumen: '#vista > .tarjeta' }, claseCuadro = el => [...el.classList].find(c => /^w-/.test(c));
  let ultimoCuadro = null;
  const nombrar = (el, si) => { if (el) el.style.viewTransitionName = si ? 'cuadro' : ''; };
  const aLaVista = el => { if (!el) return false; const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
  function ir(s, anim = true, dirPestana = '', origen = null) {
    if (!VISTAS[s]) s = 'hoy';
    olvidarCalculos();
    const antes = seccion, cambia = s !== antes, y = cambia ? 0 : scrollY; // leer o mover el scroll obliga a medir la página: solo cuando hace falta
    const a = ORDEN.indexOf(antes), b = ORDEN.indexOf(s), dir = dirPestana || (cambia && a >= 0 && b >= 0 ? (b > a ? 'der' : 'izq') : '');
    const usaVT = conVT && anim && (cambia || !!dirPestana) && antes !== null && !menosMov && !document.hidden;
    let par = null; // [de, a]: los dos extremos del cuadro que se transforma
    if (usaVT && cambia) {
      if (origen) { ultimoCuadro = { s, clase: claseCuadro(origen) }; par = [origen, () => (ultimoCuadro.clase === 'w-estudio' ? $('.estudio', vista) : null) || $(DESTINO[s] || '.cab', vista)]; }
      else if (s === 'hoy' && ultimoCuadro && ultimoCuadro.s === antes) { const de = ultimoCuadro.clase === 'w-estudio' ? $('.estudio', vista) : $(DESTINO[antes] || '.cab', vista), c = ultimoCuadro.clase; if (aLaVista(de)) par = [de, () => $(`.${c}`, vista)]; }
      if (!origen) ultimoCuadro = null;
    }
    let llegada = null;
    const pintar = () => {
      if (par) nombrar(par[0], false);
      seccion = s; animar = anim; primera = antes === null; diaVisto = hoyIso(); vista.onclick = null;
      $$('.barra [data-ir]').forEach(x => { const on = x.dataset.ir === s; x.classList.toggle('activo', on); if (on) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
      moverPunto(cambia && antes !== null);
      VISTAS[s]();
      // el contenido es nuevo cada vez, así que sus animaciones empiezan solas: no hace falta forzar un reflow
      // "vt": la entrada ya la hizo la transición de vista; sin esa marca, la animación CSS de respaldo se repetiría al terminar
      vista.className = (!anim ? 'quieta' : primera ? 'primera' : dir ? `entra ${dir}` : 'entra') + (usaVT ? ' vt' : '');
      contar(); montarTitulo();
      if (cambia) { if (antes !== null) scrollTo(0, 0); historial(); } else if (y) scrollTo(0, y);
      if (par) { llegada = par[1](); if (aLaVista(llegada)) nombrar(llegada, true); else llegada = null; }
    };
    // Cambio de sección: la página vieja sale y la nueva entra hacia el lado de la barra (View Transitions).
    // Sin soporte, con "reducir movimiento" o al refrescar la misma sección, se dibuja directo.
    if (usaVT) {
      const raiz = document.documentElement; raiz.dataset.vt = dir || 'centro'; if (par) nombrar(par[0], true);
      const t = document.startViewTransition(pintar), fin = () => { if (raiz.dataset.vt) delete raiz.dataset.vt; nombrar(llegada, false); };
      t.ready.catch(() => {}); t.updateCallbackDone.catch(() => {}); t.finished.then(fin, fin);
    } else pintar();
  }
  // al bajar, el título grande se va y queda uno chico arriba (para no perder dónde estás)
  let obsTitulo = null;
  function montarTitulo() {
    const t = $('#titulo-fijo'), ref = $('.cab h1', vista) || $('.portada', vista);
    if (obsTitulo) { obsTitulo.disconnect(); obsTitulo = null; }
    document.documentElement.classList.remove('con-titulo');
    if (!t || !ref || !('IntersectionObserver' in window)) return;
    t.textContent = seccion === 'hoy' ? 'Hoy' : ref.textContent.trim();
    obsTitulo = new IntersectionObserver(([e]) => document.documentElement.classList.toggle('con-titulo', !e.isIntersecting && e.boundingClientRect.top < 0));
    obsTitulo.observe(ref);
  }
  const refrescar = () => { if (seccion) ir(seccion, false); };
  const enSeccion = (s, f) => { if (seccion === s && !bloqueada) f(); };
  // el punto rojo de la barra se desliza a la sección activa (la columna se calcula con CSS, sin medir nada)
  const COLUMNA = { hoy: 0, tareas: 1, dinero: 3, gente: 4 };
  function moverPunto(deslizar) {
    const p = $('.barra-punto'), i = COLUMNA[seccion];
    if (i === undefined) { p.style.opacity = '0'; return; }
    p.style.setProperty('--i', i); p.style.opacity = '1';
    if (deslizar && !menosMov) { p.classList.remove('estira'); requestAnimationFrame(() => p.classList.add('estira')); }
    if (!p.classList.contains('listo')) requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add('listo')));
  }
  // La barra de abajo se esconde solo si el teclado está abierto: la pantalla se encogió Y estás escribiendo en un campo.
  // (Así no se esconde si usas la app en pantalla dividida.)
  let altoMax = 0, tAlto = 0;
  const escribiendo = () => { const a = document.activeElement; return !!a && (a.tagName === 'TEXTAREA' || a.isContentEditable || (a.tagName === 'INPUT' && !/^(button|checkbox|radio|file|date|time|range|submit)$/.test(a.type))); };
  const revisarTeclado = () => { altoMax = Math.max(altoMax, innerHeight); document.documentElement.classList.toggle('teclado-abierto', escribiendo() && innerHeight < altoMax * .78); };
  addEventListener('resize', () => { clearTimeout(tAlto); tAlto = setTimeout(revisarTeclado, 90); });
  document.addEventListener('focusout', () => setTimeout(revisarTeclado, 120));
  addEventListener('load', () => { altoMax = innerHeight; }, { once: true });
  $$('.barra [data-ir]').forEach(b => b.onclick = () => {
    if (b.dataset.ir === seccion) { scrollTo({ top: 0, behavior: menosMov ? 'auto' : 'smooth' }); return; }
    vibra(6); ir(b.dataset.ir);
  });
  $('#btn-mas').onclick = () => { vibra(8); abrirHoja(`<h3>¿Qué anotas?</h3><div class="opciones-mas entra">
      <button data-n="salida"><span class="dot rojo">−$</span>Gasto</button><button data-n="entrada"><span class="dot">+$</span>Entrada</button>
      <button data-n="tarea"><span class="dot">✓</span>Tarea</button><button data-n="pendiente"><span class="dot">○</span>Pendiente</button>
      <button data-n="deuda"><span class="dot">⇄</span>Préstamo o deuda</button><button data-n="cumple"><span class="dot">*</span>Cumpleaños</button>
      <button data-n="calif"><span class="dot">10</span>Calificación</button><button data-n="estudiar"><span class="dot">25</span>Estudiar</button></div>`,
    c => c.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (!b) return; cerrarHoja(); setTimeout(() => nuevo(b.dataset.n), 340); })); };
  function nuevo(que) {
    if (que === 'salida' || que === 'entrada') hojaMov({ tipo: que });
    else if (que === 'tarea') { tLista = 'prepa'; if (seccion === 'tareas') refrescar(); else ir('tareas'); setTimeout(() => { const t = $('#t-texto'); if (t) { t.focus(); t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, 140); }
    else if (que === 'cumple') hojaPersona();
    else if (que === 'deuda') hojaDeuda();
    else if (que === 'calif') hojaCalif(null, materiaSugerida());
    else if (que === 'estudiar') { if (D.ajustes.temporizador) abrirEnfoque(); else empezarEnfoque(D.ajustes.enfoqueMin, materiaSugerida(), false); }
    else if (que === 'pendiente') { tLista = 'personal'; if (seccion === 'tareas') refrescar(); else ir('tareas'); setTimeout(() => { const t = $('#pe-texto'); if (t) { t.focus(); t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, 140); }
  }
  // ojo para tapar o mostrar las cantidades de dinero
  const botonOjo = () => `<button class="icono-btn" id="ojo" aria-label="${D.ajustes.oculto ? 'Mostrar cantidades' : 'Ocultar cantidades'}" aria-pressed="${D.ajustes.oculto}">${D.ajustes.oculto ? ICO.ojoNo : ICO.ojo}</button>`;
  function conectarOjo() { const b = $('#ojo'); if (b) b.onclick = () => { D.ajustes.oculto = !D.ajustes.oculto; guardar(); vibra(8); ultimos.clear(); refrescar(); aviso(D.ajustes.oculto ? 'Cantidades ocultas.' : 'Cantidades visibles.'); }; }
  const aplicarLetra = () => { document.documentElement.dataset.letra = D.ajustes.letra; };
