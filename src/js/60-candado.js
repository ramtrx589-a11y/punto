  // ---------- candado ----------
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const deB64 = s => Uint8Array.from(atob(s), ch => ch.charCodeAt(0));
  async function hashPin(pin, sal) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
    return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: deB64(sal), iterations: 150000, hash: 'SHA-256' }, k, 256));
  }
  function tecladoPin(titulo, alTerminar, { cancelable = false, huella = false } = {}) {
    const c = $('#candado'); let pin = '', ocupado = false;
    pintarCielo();
    c.innerHTML = `<div class="can-cielo" aria-hidden="true"><i class="cielo-estrellas"></i><div class="esc-lienzo">${astros()}</div><svg class="lomas" viewBox="0 0 400 74" preserveAspectRatio="none">${HORIZONTE}</svg></div><h2>${esc(titulo)}</h2><div class="pin-puntos" aria-hidden="true">${'<i></i>'.repeat(4)}</div>
      <div class="teclado">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}<button class="sin" data-h ${huella ? '' : 'style="visibility:hidden"'} aria-label="Usar huella">◉</button><button data-n="0">0</button><button class="sin" data-b aria-label="Borrar">⌫</button></div>
      ${cancelable ? '<button class="btn-chico" data-x>Cancelar</button>' : ''}`;
    c.hidden = false; digitosPin = 0;
    const pinta = () => { digitosPin = pin.length; $$('.pin-puntos i', c).forEach((i, k) => i.classList.toggle('on', k < pin.length)); };
    c.onclick = async e => {
      const b = e.target.closest('button'); if (!b || ocupado) return;
      if (b.dataset.x !== undefined) { c.hidden = true; c.innerHTML = ''; return; }
      if (b.dataset.h !== undefined) { if (await usarHuella()) desbloquear(); return; }
      vibra(5);
      if (b.dataset.b !== undefined) pin = pin.slice(0, -1); else if (pin.length < 4) pin += b.dataset.n;
      pinta();
      if (pin.length === 4) {
        ocupado = true; const ok = await alTerminar(pin); ocupado = false;
        if (!ok) { vibra([30, 50, 30]); const p = $('.pin-puntos', c); p.classList.add('mal'); setTimeout(() => { p.classList.remove('mal'); pin = ''; pinta(); }, 420); }
      }
    };
  }
  function ponerPin() {
    tecladoPin('Nuevo PIN', p1 => { tecladoPin('Repite el PIN', async p2 => {
      if (p1 !== p2) { error('No coinciden. Empieza otra vez.'); setTimeout(ponerPin, 500); return true; }
      const sal = b64(crypto.getRandomValues(new Uint8Array(16)));
      D.ajustes.pin = { sal, hash: await hashPin(p2, sal) }; guardar(); $('#candado').hidden = true; aviso('PIN puesto.'); refrescar(); return true;
    }, { cancelable: true }); return true; }, { cancelable: true });
  }
  let bloqueada = false, digitosPin = 0; // dígitos escritos en el candado (para no interrumpir a media clave)
  function bloquear(pedirHuella = true) {
    if (!D.ajustes.pin) return; bloqueada = true; if (visorAbierto) cerrarVisor(); cerrarAnio(); if (!eligiendoFoto) cerrarHoja(); // si saliste a tomar una foto, lo que escribías te espera debajo del candado
    tecladoPin('Escribe tu PIN', async p => { if (await hashPin(p, D.ajustes.pin.sal) === D.ajustes.pin.hash) { desbloquear(); return true; } return false; }, { huella: !!D.ajustes.huella });
    if (D.ajustes.huella && pedirHuella) usarHuella().then(ok => ok && bloqueada && desbloquear());
  }
  function desbloquear() { if (!bloqueada) return; bloqueada = false; vibra(10); const c = $('#candado'); c.hidden = true; c.innerHTML = ''; c.classList.remove('ya');
    if (hayNueva) setTimeout(() => aviso('Hay una versión nueva de Punto.', { texto: 'Actualizar', accion: aplicarNueva }), 600); ir(seccion || 'hoy'); historial(); revisarAtajo(); revisarEspera(); }
  async function activarHuella() {
    if (NATIVO) { if (!NATIVO.hayHuella()) return aviso('Primero registra tu huella en los ajustes de tu celular.'); if ((await pedirAndroid('huella', () => NATIVO.huella())) !== 'si') return aviso('No se activó la huella.'); D.ajustes.huella = { id: 'android' }; guardar(); aviso('Listo, ya puedes desbloquear con tu huella.'); return refrescar(); }
    try {
      if (!window.PublicKeyCredential || !(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())) return aviso('Este celular no permite usar la huella aquí.');
      const cred = await navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'Punto' }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'punto', displayName: 'Punto' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000 } });
      D.ajustes.huella = { id: b64(cred.rawId) }; guardar(); aviso('Listo, ya puedes desbloquear con tu huella.'); refrescar();
    } catch (e) { aviso('No se activó la huella.'); }
  }
  async function usarHuella() {
    if (NATIVO) return !!D.ajustes.huella && NATIVO.hayHuella() && (await pedirAndroid('huella', () => NATIVO.huella())) === 'si';
    if (!D.ajustes.huella || !navigator.credentials) return false;
    try {
      await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: deB64(D.ajustes.huella.id) }], userVerification: 'required', timeout: 60000 } });
      return true;
    } catch (e) { return false; }
  }
  let salio = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      salio = Date.now();
      // con "en cuanto sales" se bloquea antes de irse, así la vista de apps recientes no muestra nada
      if (D.ajustes.pin && !bloqueada && !D.ajustes.bloqueoMin && arrancada) bloquear(false);
      return;
    }
    if (D.ajustes.pin && !bloqueada && salio && Date.now() - salio >= D.ajustes.bloqueoMin * 60000) bloquear();
    else if (bloqueada && D.ajustes.huella && salio) usarHuella().then(ok => ok && bloqueada && desbloquear());
    else if (!bloqueada && !hojaAbierta && seccion && hoyIso() !== diaVisto) refrescar(); // pasó la medianoche
    if (regSW) regSW.update().catch(() => {});
  });
