  // ---------- atajos del ícono (?nuevo=…) ----------
  // también recibe lo que compartes a Punto desde otra app (?titulo=…&texto=…&enlace=…)
  function revisarAtajo() {
    const q = new URLSearchParams(location.search), que = q.get('nuevo'), titulo = (q.get('titulo') || '').trim(), texto = (q.get('texto') || '').trim(), enlace = (q.get('enlace') || '').trim();
    const compartido = [titulo && !texto.includes(titulo) ? titulo : '', texto, enlace && !texto.includes(enlace) ? enlace : ''].filter(Boolean).join(' ');
    if (!que && !compartido) return;
    history.replaceState({ p: prof }, '', location.pathname);
    if (compartido) setTimeout(() => recibirCompartido(compartido), 250);
    else if (['tarea', 'salida', 'entrada', 'pendiente', 'estudiar'].includes(que)) nuevo(que);
  }

  // ---------- versión nueva ----------
  let regSW = null;
  function registrarSW() {
    const habia = !!navigator.serviceWorker.controller; let recargado = false;
    const avisar = w => aviso('Hay una versión nueva de Punto.', { texto: 'Actualizar', accion: () => w.postMessage('actualizar') });
    navigator.serviceWorker.register('sw.js').then(reg => {
      regSW = reg;
      if (reg.waiting && habia) avisar(reg.waiting);
      reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) avisar(w); }); });
    }).catch(() => {});
    // solo se recarga cuando cambia una versión que ya estaba (la primera instalación no recarga la página)
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (habia && !recargado) { recargado = true; location.reload(); } });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }

  // ---------- arranque ----------
  let arrancada = false, claveVista = null;
  function arrancar() {
    if (arrancada) return; arrancada = true; aplicarLetra();
    if (D.ajustes.pin) bloquear(); else { ir('hoy'); revisarAtajo(); }
    if (D.ajustes.temporizador) abrirEnfoque(); // si dejaste un rato de estudio corriendo, el reloj sigue ahí
  }
  // cada 20 s: actualiza los "faltan N min", cambia de clase cuando toca y revisa si ya acabó el rato de estudio
  setInterval(() => {
    if (document.hidden || bloqueada || !arrancada) return;
    const m = minutosAhora();
    $$('[data-faltan]').forEach(el => { el.textContent = `faltan ${fmtMin(aMin(el.dataset.faltan) - m)}`; });
    $$('[data-empieza]').forEach(el => { el.textContent = fmtMin(aMin(el.dataset.empieza) - m); });
    const k = claveClase() + '|' + hoyIso();
    if (claveVista !== null && k !== claveVista && !hojaAbierta && !enfoqueAbierto && (seccion === 'hoy' || (seccion === 'tareas' && tLista === 'horario'))) refrescar();
    claveVista = k;
    revisarEnfoque();
  }, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && arrancada) revisarEnfoque(); });
  if (desdeLocal) arrancar(); // dibuja ya, sin esperar a IndexedDB
  leerBD().then(v => {
    if (v && typeof v === 'object' && (!desdeLocal || (v.t || 0) > (D.t || 0))) {
      D = normalizar(v); espejo(JSON.stringify(D)); aplicarLetra();
      if (arrancada) {
        if (D.ajustes.pin && !bloqueada) bloquear(); else if (!D.ajustes.pin && bloqueada) desbloquear(); else if (!bloqueada) refrescar();
      }
    } else if (desdeLocal && (!v || (D.t || 0) > (v.t || 0))) { const t = JSON.stringify(D); espejo(t); escribirBD(JSON.parse(t)); } // la base se quedó atrás (p. ej. se cerró a medio guardar)
    if (!bd && !desdeLocal) aviso('No se pudo abrir el almacenamiento del celular.');
    arrancar();
  });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const r = () => (window.requestIdleCallback || setTimeout)(registrarSW, { timeout: 4000 });
    if (document.readyState === 'complete') r(); else addEventListener('load', r, { once: true });
  }
  window.PUNTO = { get datos() { return D; } }; // para revisar desde la consola
