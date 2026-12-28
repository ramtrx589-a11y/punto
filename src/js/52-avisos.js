  // ---------- AVISOS EN EL CELULAR ----------
  // Un resumen de lo que viene, sin servidor: el service worker (sw.js) lo arma con tus datos cuando Chrome lo despierta.
  // La hora la decide Chrome, así que esto no sirve de alarma: para una hora exacta está Google Calendar.
  const TAG_AVISOS = 'punto-avisos', CADA = 12 * 3600e3;
  const regListo = () => ('serviceWorker' in navigator ? Promise.race([navigator.serviceWorker.ready, new Promise(ok => setTimeout(() => ok(null), 3000))]).catch(() => null) : Promise.resolve(null));
  async function programarAvisos(si) {
    const reg = await regListo(); if (!reg || !reg.periodicSync) return false;
    try { if (si) await reg.periodicSync.register(TAG_AVISOS, { minInterval: CADA }); else await reg.periodicSync.unregister(TAG_AVISOS); return true; } catch (e) { return false; } // Chrome lo niega si no está instalada
  }
  const ultimoAviso = () => new Promise(ok => {
    try { const r = indexedDB.open('punto-avisos', 1); r.onupgradeneeded = () => r.result.createObjectStore('estado'); r.onerror = r.onblocked = () => ok(null);
      r.onsuccess = () => { const b = r.result, q = b.transaction('estado').objectStore('estado').get('ultimo'); q.onsuccess = () => { ok(q.result || null); b.close(); }; q.onerror = () => { ok(null); b.close(); }; }; } catch (e) { ok(null); }
  });
  const permisoAvisos = () => ('Notification' in window ? Notification.permission : 'no');
  function tarjetaAvisos() {
    const p = D.ajustes.avisos, sw = (id, t, s) => `<div class="ajuste"><div>${t}${s ? `<small>${s}</small>` : ''}</div><button class="interruptor" data-aviso="${id}" role="switch" aria-checked="${p[id]}" aria-label="${t}"></button></div>`;
    return `<section class="tarjeta" id="avisos"><h2>Avisos en el celular</h2>
      <div class="ajuste"><div>Avisarme lo que viene<small id="av-estado" role="status">${p.activo ? 'Revisando…' : 'Un resumen como «Mañana: examen de Química»'}</small></div><button class="interruptor" id="av-activo" role="switch" aria-checked="${p.activo}" aria-label="Avisarme lo que viene"></button></div>
      ${p.activo ? `${sw('examenes', 'Exámenes')}${sw('tareas', 'Tareas y pendientes')}${sw('dinero', 'Pagos, cobros y gastos fijos', 'Nunca se muestran cantidades')}${sw('cumples', 'Cumpleaños')}
        ${sw('detalle', 'Mostrar de qué se trata', p.detalle ? 'Se puede leer con la pantalla bloqueada' : 'Solo dice cuántas cosas tienes')}
        <div class="acciones" style="margin-top:12px"><button class="btn sec" id="av-probar">Ver un aviso de prueba</button></div>` : ''}
      <p class="tenue" style="font-size:14px;margin:10px 0 0">Chrome elige la hora y no manda más de uno cada 12 horas. Si necesitas una hora exacta, abre la tarea y agrégala a Google Calendar.</p></section>`;
  }
  async function pintarAvisos() {
    const p = D.ajustes.avisos, poner = t => { const e = $('#av-estado'); if (e) e.textContent = t; }; if (!p.activo) return;
    if (permisoAvisos() !== 'granted') return poner('Los avisos de Punto están bloqueados. Permítelos en los ajustes de notificaciones de tu celular.');
    const ok = await programarAvisos(true), u = await ultimoAviso();
    poner(ok ? `Activados. ${u ? `El último salió ${cuando(iso(new Date(u.t))).replace('era ayer', 'ayer')} a las ${horaDe(u.t)}.` : 'Todavía no ha salido ninguno.'}` : 'Falta un paso: instala Punto en tu pantalla de inicio desde Chrome y ábrelo desde su ícono. Sin eso Chrome no deja mandar avisos.');
  }
  function conectarAvisos() {
    const p = D.ajustes.avisos;
    $('#av-activo').onclick = async e => {
      const b = e.currentTarget; vibra(10);
      if (p.activo) { p.activo = false; guardar(); programarAvisos(false); refrescar(); return aviso('Avisos apagados.'); }
      if (permisoAvisos() === 'no' || !('serviceWorker' in navigator)) return error('Este navegador no puede mandar avisos. Abre Punto en Chrome.');
      b.disabled = true; let r = permisoAvisos(); if (r === 'default') r = await Notification.requestPermission().catch(() => 'denied'); b.disabled = false;
      if (r !== 'granted') return error('Sin tu permiso no puedo avisarte. Actívalo en los ajustes de notificaciones de tu celular.');
      p.activo = true; if (D.ajustes.pin) p.detalle = false; // con PIN, la pantalla bloqueada no debe contar tus cosas (lo puedes cambiar)
      guardar(); aviso('Avisos activados.'); if (seccion === 'ajustes') refrescar();
    };
    $$('[data-aviso]').forEach(b => b.onclick = () => { const k = b.dataset.aviso; p[k] = !p[k]; guardar(); vibra(6); b.setAttribute('aria-checked', String(p[k])); if (k === 'detalle') refrescar(); });
    const pr = $('#av-probar'); if (pr) pr.onclick = async () => {
      vibra(8); await guardando; const reg = await regListo(), w = reg && reg.active; if (!w) return error('El modo sin internet todavía se está instalando. Intenta en unos segundos.');
      const c = new MessageChannel(), t = setTimeout(() => error('No salió el aviso. Cierra Punto, ábrelo otra vez e intenta de nuevo.'), 6000);
      c.port1.onmessage = m => { clearTimeout(t); if (m.data === 'mostrado') aviso('Listo, mira tus notificaciones.'); else error(m.data === 'sin permiso' ? 'Los avisos de Punto están bloqueados en tu celular.' : 'No se pudo mostrar el aviso.'); };
      w.postMessage({ tipo: 'probar-aviso' }, [c.port2]);
    };
    pintarAvisos();
  }
