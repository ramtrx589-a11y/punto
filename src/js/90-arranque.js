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
  // Chrome falla de dos maneras al cambiar de versión (medido: una de cada 10 veces), y la app se quedaba en la vieja hasta abrirla otra vez:
  //  a) aplica la nueva entre que cierra una página y abre la otra, antes de que la app alcance a escuchar → revisarVersion
  //  b) dice que la vieja sigue ocupada y nunca deja entrar a la nueva → usarNueva, que abre la página nueva ya descargada sin esperar el cambio
  let pedida = 0, porRecargar = false; // pedida: cuándo se mandó aplicar · porRecargar: ya entró, pero estabas escribiendo
  const recargar = () => { if (!recargado) { recargado = true; location.reload(); } };
  const ocupado = () => editando() || digitosPin > 0;
  // un seguro: por su cuenta, cada versión se vuelve a abrir una sola vez. Así nunca se queda dando vueltas
  const soloUnaVez = () => { try { if (sessionStorage.getItem('punto-recarga') === VERSION_APP) return false; sessionStorage.setItem('punto-recarga', VERSION_APP); return true; } catch (e) { return false; } };
  // las páginas guardadas en el celular, de la más vieja a la más nueva, y si son de esta misma versión
  const paginasGuardadas = async () => { const L = []; for (const k of await caches.keys()) { const caja = await caches.open(k), hoja = await caja.match('./index.html'); if (hoja) L.push({ caja, hoja, mia: (await hoja.clone().text()).includes(VERSION_APP) }); } return L; };
  function aplicarNueva() {
    if (porRecargar) return recargar(); if (!hayNueva) return; const w = hayNueva; pedida = Date.now();
    try { w.postMessage('actualizar'); } catch (e) { /* ya se aplicó */ }
    setTimeout(() => { if (w.state === 'installed' && !ocupado()) usarNueva().catch(() => {}); }, 2500);
  }
  async function usarNueva() {
    const L = await paginasGuardadas(), nueva = L.filter(x => !x.mia).pop(), mias = L.filter(x => x.mia); if (!nueva || !mias.length || ocupado() || !soloUnaVez()) return;
    for (const x of mias) for (const u of ['./', './index.html']) await x.caja.put(u, nueva.hoja.clone());
    recargar();
  }
  // ya manda la nueva. Si la acabas de pedir, se abre de una vez; si llegó por su cuenta mientras escribes, espera a que salgas de la app
  async function yaEntro() {
    try { if ((await paginasGuardadas()).every(x => x.mia)) return; } catch (e) { /* sin memoria: se abre de nuevo, como siempre */ }
    if (Date.now() - pedida > 3000 && ocupado()) porRecargar = true; else recargar();
  }
  async function revisarVersion() {
    if (!habia || recargado || porRecargar) return;
    try {
      const r = await navigator.serviceWorker.getRegistration(), w = r && r.active; if (!w || r.waiting) return;
      if (w.state !== 'activated') return w.addEventListener('statechange', revisarVersion, { once: true });
      const L = await paginasGuardadas(); if (!L.length || L.some(x => x.mia)) return;
      if (ocupado()) porRecargar = true; else if (soloUnaVez()) recargar();
    } catch (e) { /* sin memoria: se queda como está */ }
  }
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
    datosListos = true; arrancar(); darPlan(); revisarRecados(); setTimeout(limpiarFotos, 9000); setTimeout(copiaDiaria, 1500); setTimeout(respaldoSolo, 6000); // ya con los datos definitivos; en reposo para no estorbar el arranque
  });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // se escucha desde el principio: si se registraba después, la versión nueva entraba antes y la página seguía siendo la vieja hasta abrirla otra vez.
    // solo se recarga cuando cambia una versión que ya estaba (la primera instalación no recarga la página)
    habia = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (habia) yaEntro(); });
    // revisión inmediata y barata: si una versión nueva ya se descargó la vez pasada, se aplica antes de que toques algo
    navigator.serviceWorker.getRegistration().then(r => { if (r && r.waiting && navigator.serviceWorker.controller && !editando()) { hayNueva = r.waiting; aplicarNueva(); } }).catch(() => {});
    const r = () => (window.requestIdleCallback || setTimeout)(() => { registrarSW(); revisarVersion(); setTimeout(prepararSuelo, 1500); }, { timeout: 4000 });
    if (document.readyState === 'complete') r(); else addEventListener('load', r, { once: true });
    // al salir de la app (pantalla de inicio, otra app): si hay versión nueva y no estás editando, se instala en segundo plano
    document.addEventListener('visibilitychange', () => { if (document.hidden && (hayNueva || porRecargar) && !editando()) aplicarNueva(); });
  }
  // el planeta empieza a girar cuando la app ya está puesta: abrir no lo espera
  { const r = () => (window.requestIdleCallback || setTimeout)(() => { setTimeout(prenderTierra, 120); setTimeout(oirLadeo, 700); setTimeout(() => document.documentElement.classList.add('en-paz'), 1100); }, { timeout: 2500 }); if (document.readyState === 'complete') r(); else addEventListener('load', r, { once: true }); }
  window.PUNTO = { get datos() { return D; }, entender, limpiarFotos }; // para revisar desde la consola
