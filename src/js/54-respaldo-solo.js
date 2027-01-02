  // ---------- RESPALDO AUTOMÁTICO ----------
  // Solo en la app de Android (desde la 1.2). Cada semana deja un archivo en Descargas, en la carpeta Punto, sin preguntar nada, y se queda con los
  // últimos 4. Solo borra los que él mismo hizo: los que guardas tú no los toca. El archivo es igual al de "Guardar respaldo" y se carga igual.
  // Cubre que se borre la app o sus datos. Si pierdes el celular se va con él; por eso Hoy te pide, cada mes, sacar uno.
  const SOLO = { dias: 7, cuantos: 4, vence: 14, fuera: 30, fotos: 3e7 }, SOLO_VISTO = 'punto-respaldo-solo'; // vence: si lleva tantos días sin lograrlo, ya no cuenta
  const puedeSolo = () => !!(NATIVO && NATIVO.archivoSolo), quiereSolo = () => puedeSolo() && D.ajustes.respaldoSolo !== false;
  // El día del último, según el archivo que de verdad está en Descargas. Preguntarle a Android tarda, así que Hoy usa lo que se apuntó la vez pasada.
  let ultimoSolo = null, haciendoSolo = false; try { ultimoSolo = fechaOk(localStorage.getItem(SOLO_VISTO)); } catch (e) { /* sin almacenamiento */ }
  function apuntarSolo(f) { ultimoSolo = fechaOk(f); try { if (ultimoSolo) localStorage.setItem(SOLO_VISTO, ultimoSolo); else localStorage.removeItem(SOLO_VISTO); } catch (e) { /* sin almacenamiento */ } }
  const haceDias = f => (f ? Math.abs(difDias(f, hoyIso())) : Infinity); // abs: si alguien movió la fecha del celular al futuro, no se queda esperando
  const soloVigente = () => quiereSolo() && haceDias(ultimoSolo) <= SOLO.vence;
  async function respaldoSolo() {
    if (haciendoSolo || !datosListos || !quiereSolo() || !hayAlgo(D)) return false; haciendoSolo = true; // una app vacía no se respalda: no debe empujar hacia afuera a los archivos buenos
    try {
      apuntarSolo(NATIVO.ultimoSolo()); if (haceDias(ultimoSolo) < SOLO.dias) return false;
      // el candado no va en el archivo: al cargarlo se queda el que tengas puesto. Las fotos van, mientras no pesen demasiado
      const dia = hoyIso(), datos = { ...D, ajustes: { ...D.ajustes, pin: null, huella: null, temporizador: null } }, ids = [...new Set(idsFotos(D))];
      if (ids.length && (await leerFotos(ids)).reduce((n, f) => n + f.grande.size + f.chica.size, 0) < SOLO.fotos) datos.fotos = await fotosParaRespaldo();
      await enTurno(() => pasarArchivo(`punto-automatico-${dia}.json`, new Blob([JSON.stringify(datos)], { type: 'application/json' }), () => NATIVO.archivoSolo(SOLO.cuantos)));
      apuntarSolo(dia); const e = $('#solo-cuando'); if (e) e.textContent = cuandoSolo(); return true;
    } catch (e) { return false; } finally { haciendoSolo = false; } // si no se pudo, lo intenta la próxima vez que abras Punto
  }
  const cuandoSolo = () => (D.ajustes.respaldoSolo === false ? 'Apagado' : `Un archivo cada semana en Descargas, en la carpeta Punto. ${ultimoSolo ? `Último: ${cuando(ultimoSolo)}` : 'Todavía no hay ninguno'}`);
  const filaSolo = () => (puedeSolo() ? `<div class="ajuste"><div>Respaldo automático<small id="solo-cuando">${cuandoSolo()}</small></div><button class="interruptor" id="solo" role="switch" aria-checked="${D.ajustes.respaldoSolo !== false}" aria-label="Respaldo automático"></button></div>` : '');
  function conectarSolo() {
    const b = $('#solo'); if (!b) return;
    b.onclick = () => { const si = D.ajustes.respaldoSolo === false; if (si) delete D.ajustes.respaldoSolo; else D.ajustes.respaldoSolo = false; guardar(); vibra(10); b.setAttribute('aria-checked', String(si)); $('#solo-cuando').textContent = cuandoSolo(); if (si) respaldoSolo(); };
  }
  // la tarjeta de Hoy: cada 7 días si tus datos solo están dentro de la app; si el automático va al corriente, cada mes y para que saques uno del celular
  function tarjetaRespaldo() {
    const solo = soloVigente(), u = D.ajustes.ultimoRespaldo; if (u && difDias(u, hoyIso()) < (solo ? SOLO.fuera : SOLO.dias)) return '';
    const fue = u ? `El último fue ${cuando(u)}.` : 'Todavía no haces ninguno.';
    return `<section class="tarjeta recordatorio"><p>${solo ? `<b>Saca un respaldo del celular.</b> Los automáticos se guardan aquí mismo: si pierdes el celular, se van con él. Mándate uno a Drive o a WhatsApp. ${fue}` : `<b>Haz un respaldo.</b> Tus datos solo viven en este celular. ${fue}`}</p><button class="btn sec" id="respaldar">Guardar respaldo</button></section>`;
  }
