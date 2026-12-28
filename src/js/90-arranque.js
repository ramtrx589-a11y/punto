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
  // Versión nueva. Antes solo salía un aviso de 6 s que quedaba DEBAJO de la pantalla del PIN y luego no volvía;
  // la versión nueva se quedaba esperando hasta cerrar la app por completo (en Android casi nunca pasa).
  // Ahora: (1) al abrir, si ya está descargada, se aplica de inmediato (todavía no escribiste nada);
  // (2) si llega mientras la usas, queda una tarjeta fija en Hoy y se aplica sola al salir de la app, si no estás editando;
  // (3) si estaba bloqueada, el aviso sale al quitar el PIN. Tus datos no se tocan: se guardan en cada cambio.
  let regSW = null, hayNueva = null;
  const editando = () => hojaAbierta || visorAbierto || anioAbierto || eligiendoFoto || tFotos.length > 0 || escribiendo() || (typeof enfoqueAbierto !== 'undefined' && enfoqueAbierto);
  const aplicarNueva = () => { if (hayNueva) { try { hayNueva.postMessage('actualizar'); } catch (e) { /* ya se aplicó */ } } };
  function avisarNueva(w) {
    hayNueva = w;
    if (bloqueada && !digitosPin && !editando()) return aplicarNueva(); // en la pantalla del PIN, sin escribir nada: no se pierde nada
    if (!bloqueada) aviso('Hay una versión nueva de Punto.', { texto: 'Actualizar', accion: aplicarNueva });
    if ((seccion === 'hoy' || seccion === 'ajustes') && !hojaAbierta && !bloqueada) refrescar(); // aparece la tarjeta fija (o el botón "Actualizar" en Ajustes)
  }
  let habia = false, recargado = false; // habia: ya había una versión instalada al abrir
  function registrarSW() {
    navigator.serviceWorker.register('sw.js').then(reg => {
      regSW = reg;
      // ojo: esto corre hasta 4 s después de abrir, y para entonces ya puedes estar usando la app: aquí solo se avisa
      // (aplicar de inmediato lo hace la revisión del arranque, y en la pantalla del PIN lo decide avisarNueva)
      if (reg.waiting && habia) avisarNueva(reg.waiting);
      reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) avisarNueva(w); }); });
      if (reg.installing) reg.installing.addEventListener('statechange', e => { if (e.target.state === 'installed' && navigator.serviceWorker.controller) avisarNueva(e.target); });
    }).catch(() => {});
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }

  // ---------- arranque ----------
  let arrancada = false, claveVista = null;
  function arrancar() {
    if (arrancada) return; arrancada = true; aplicarLetra();
    if (D.ajustes.pin) { $('#candado').classList.add('ya'); bloquear(); } else { ir('hoy'); revisarAtajo(); revisarEspera(); }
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
    claveVista = k; pintarCielo(); if (cieloHora === null) moverCielo();
    revisarEnfoque();
  }, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && arrancada) { pintarCielo(); if (cieloHora === null) moverCielo(); revisarEnfoque(); copiaDiaria(); } });
  if (desdeLocal) arrancar(); // dibuja ya, sin esperar a IndexedDB
  leerBD().then(v => {
    if (v && typeof v === 'object' && (!desdeLocal || (v.t || 0) > (D.t || 0))) {
      D = normalizar(v); espejo(JSON.stringify(D)); aplicarLetra();
      if (arrancada) {
        if (D.ajustes.pin && !bloqueada) bloquear(); else if (!D.ajustes.pin && bloqueada) desbloquear(); else if (!bloqueada) refrescar();
      }
    } else if (desdeLocal && (!v || (D.t || 0) > (v.t || 0))) { const t = JSON.stringify(D); espejo(t); escribirBD(JSON.parse(t)); } // la base se quedó atrás (p. ej. se cerró a medio guardar)
    if (!bd && !desdeLocal) aviso('No se pudo abrir el almacenamiento del celular.');
    // un respaldo con fotos cargado en una versión anterior las dejó entre los datos: se pasan a su lugar
    if (D.fotos) traerFotos(D.fotos).then(n => { if (n >= 0) { delete D.fotos; guardar(); if (n) refrescar(); } });
    arrancar(); darPlan(); setTimeout(limpiarFotos, 9000); setTimeout(copiaDiaria, 1500); // ya con los datos definitivos; en reposo para no estorbar el arranque
  });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // se escucha desde el principio: si se registraba después, la versión nueva entraba antes y la página seguía siendo la vieja hasta abrirla otra vez.
    // solo se recarga cuando cambia una versión que ya estaba (la primera instalación no recarga la página)
    habia = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (habia && !recargado) { recargado = true; location.reload(); } });
    // revisión inmediata y barata: si una versión nueva ya se descargó la vez pasada, se aplica antes de que toques algo
    navigator.serviceWorker.getRegistration().then(r => { if (r && r.waiting && navigator.serviceWorker.controller && !editando()) { hayNueva = r.waiting; aplicarNueva(); } }).catch(() => {});
    const r = () => (window.requestIdleCallback || setTimeout)(() => { registrarSW(); setTimeout(prepararSuelo, 1500); }, { timeout: 4000 });
    if (document.readyState === 'complete') r(); else addEventListener('load', r, { once: true });
    // al salir de la app (pantalla de inicio, otra app): si hay versión nueva y no estás editando, se instala en segundo plano
    document.addEventListener('visibilitychange', () => { if (document.hidden && hayNueva && !editando()) aplicarNueva(); });
  }
  window.PUNTO = { get datos() { return D; }, entender, limpiarFotos }; // para revisar desde la consola
