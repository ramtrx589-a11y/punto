  // ---------- AJUSTES ----------
  function vAjustes() {
    const a = D.ajustes;
    vista.innerHTML = `
      ${escena('lunas', { titulo: 'Ajustes', sub: 'Todo se guarda solo en este celular', botones: '<button class="btn-chico" id="volver">Listo</button>', astro: false, que: 'Recorrer las lunas de esta semana', ...lugarLunas(hoyD()) })}
      <section class="tarjeta"><h2>Candado</h2>
        <div class="ajuste"><div>PIN de 4 dígitos<small>${a.pin ? 'Activado: se pide al abrir la app' : 'Sin PIN: cualquiera que tome tu celular puede verla'}</small></div><button class="btn-chico" id="pin">${a.pin ? 'Quitar' : 'Poner'}</button></div>
        ${a.pin ? `<div class="ajuste"><div>Desbloquear con tu huella<small>${a.huella ? 'Activado' : 'Además del PIN'}</small></div><button class="btn-chico" id="huella">${a.huella ? 'Quitar' : 'Activar'}</button></div>
        <div class="ajuste"><div>Bloquear al salir<small>${a.bloqueoMin ? `Si dejas la app más de ${a.bloqueoMin} min` : 'En cuanto sales de la app'}</small></div><button class="btn-chico" id="min">Cambiar</button></div>` : ''}
        <p class="tenue" style="font-size:14px;margin:10px 0 0">El candado evita que otra persona abra la app en tu celular. No cifra los datos.</p>
      </section>
      <section class="tarjeta"><h2>Prepa</h2>
        <div class="ajuste"><div>Link de Moodle<small>${a.moodle ? esc(a.moodle) : 'Sin poner'}</small></div><button class="btn-chico" id="moodle-ed">${a.moodle ? 'Cambiar' : 'Poner'}</button></div>
        <div class="ajuste"><div>Materias<small>${a.materias.length} materias</small></div><button class="btn-chico" id="mat-ed">Editar</button></div>
        <div class="ajuste ajuste-col"><div>Calificaciones<small>Al cambiar la escala se convierten las que ya anotaste</small></div>
          <div class="alterna segmento" id="escala">${[[100, 'Del 0 al 100'], [10, 'Del 0 al 10']].map(([v, t]) => `<button data-v="${v}" class="${a.escala === v ? 'sel' : ''}" aria-pressed="${a.escala === v}">${t}</button>`).join('')}</div></div>
        <div class="ajuste ajuste-col"><div>Rato de estudio<small>Cuánto dura cada rato en el temporizador</small></div>
          <div class="alterna segmento" id="enf-min">${[[15, '15 min'], [25, '25 min'], [45, '45 min'], [60, '1 hora']].map(([v, t]) => `<button data-v="${v}" class="${a.enfoqueMin === v ? 'sel' : ''}" aria-pressed="${a.enfoqueMin === v}">${t}</button>`).join('')}</div></div>
        <div class="ajuste ajuste-col"><div>Descanso<small>Entre un rato de estudio y otro</small></div>
          <div class="alterna segmento" id="des-min">${[[5, '5 min'], [10, '10 min'], [15, '15 min']].map(([v, t]) => `<button data-v="${v}" class="${a.descansoMin === v ? 'sel' : ''}" aria-pressed="${a.descansoMin === v}">${t}</button>`).join('')}</div></div>
      </section>
      <section class="tarjeta"><h2>La app</h2>
        <div class="ajuste ajuste-col"><div>Tu nombre<small>Para saludarte en Hoy (opcional)</small></div><input class="campo" id="nombre" maxlength="30" value="${esc(a.nombre)}" placeholder="¿Cómo te digo?" autocomplete="given-name"></div>
        <div class="ajuste ajuste-col"><div>Tamaño del texto<small>Cambia el tamaño de toda la app</small></div>
          <div class="alterna segmento" id="letra">${[['chica', 'Chica'], ['normal', 'Normal'], ['grande', 'Grande']].map(([v, t]) => `<button data-v="${v}" class="${a.letra === v ? 'sel' : ''}" aria-pressed="${a.letra === v}">${t}</button>`).join('')}</div></div>
        <div class="ajuste"><div>Paneles de Hoy<small>Cambia el orden o esconde los que no uses</small></div><button class="btn-chico" id="aj-paneles">Acomodar</button></div>
        <div class="ajuste"><div>Ocultar cantidades<small>Tus saldos salen como $••• (también con el ojo en Hoy y Dinero)</small></div><button class="interruptor" id="oculto" role="switch" aria-checked="${a.oculto}" aria-label="Ocultar cantidades"></button></div>
        <div class="ajuste"><div>Vibración<small>Un toque suave al anotar, entregar y cambiar de sección</small></div><button class="interruptor" id="vibrar" role="switch" aria-checked="${a.vibrar !== false}" aria-label="Vibración"></button></div>
        ${filaLadeo()}
      </section>
      <section class="tarjeta"><h2>Cuentas de dinero</h2>
        ${D.cuentas.map(c => `<div class="ajuste"><div>${esc(c.nombre)}<small>Saldo con el que empezaste: ${pesos(c.inicial || 0)}</small></div><button class="btn-chico" data-cta="${c.id}">Editar</button></div>`).join('')}
        <p class="tenue" style="font-size:14px;margin:10px 0 0">Pon en cada cuenta lo que tienes hoy y desde ahí la app suma y resta.</p>
      </section>
      ${NATIVO ? tarjetaAlarmas() : tarjetaAvisos()}
      ${tarjetaCopias()}
      <section class="tarjeta" id="respaldo"><h2>Respaldo en archivo</h2>
        ${filaSolo()}
        <div class="ajuste"><div>Guardar respaldo<small>${a.ultimoRespaldo ? `Último: ${cuando(a.ultimoRespaldo)}` : 'Nunca'} · un archivo con todos tus datos${idsFotos(D).length ? ` y, si quieres, tus ${idsFotos(D).length === 1 ? 'fotos' : `${idsFotos(D).length} fotos`}` : ''}</small></div><button class="btn-chico" id="resp">Guardar</button></div>
        <div class="ajuste"><div>Exportar movimientos<small>Un archivo para Excel o Google Sheets</small></div><button class="btn-chico" id="csv">Exportar</button></div>
        <div class="ajuste"><div>Cargar un respaldo<small>Reemplaza lo que hay en la app</small></div><label class="btn-chico" style="cursor:pointer">Elegir archivo<input type="file" id="cargar" accept="application/json,.json" hidden></label></div>
      </section>
      <section class="tarjeta"><h2>Borrar</h2><button class="btn peligro" id="borrar-todo">Borrar todos los datos</button></section>
      <section class="tarjeta"><h2>Versión</h2>
        <div class="ajuste"><div>Punto ${NUMERO_APP} <span class="tenue">(${VERSION_APP})</span><small>${hayNueva ? 'Hay una versión nueva lista para instalarse' : 'Se actualiza sola al abrir o al salir de la app'}</small></div><button class="btn-chico" id="buscar-version">${hayNueva ? 'Actualizar' : 'Buscar'}</button></div></section>
      <p class="tenue" style="text-align:center;font-size:13px">Punto · versión ${NUMERO_APP}<br>Imágenes de la Tierra y la luna: NASA</p>`;
    $('#volver').onclick = () => ir('hoy');
    $('#buscar-version').onclick = async () => {
      if (hayNueva) return aplicarNueva();
      // el registro puede tardar unos segundos al abrir: se pide directo si todavía no está
      const reg = regSW || ('serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration().catch(() => null) : null);
      if (!reg) return aviso('Aquí no hay modo sin internet ni actualizaciones (abre Punto desde su ícono).');
      vibra(6); aviso('Buscando…');
      reg.update().then(() => { if (reg.waiting && navigator.serviceWorker.controller) avisarNueva(reg.waiting); else if (!reg.installing) aviso('Ya tienes la versión más reciente.'); else aviso('Descargando la versión nueva…'); })
        .catch(() => aviso('No se pudo revisar. ¿Hay internet?'));
    };
    $('#pin').onclick = () => { if (a.pin) { a.pin = null; a.huella = null; guardar(); aviso('PIN quitado.'); refrescar(); } else ponerPin(); };
    if ($('#huella')) $('#huella').onclick = () => { if (a.huella) { a.huella = null; guardar(); refrescar(); } else activarHuella(); };
    if ($('#min')) $('#min').onclick = () => { const op = [0, 1, 5, 15], i = (op.indexOf(a.bloqueoMin) + 1) % op.length; a.bloqueoMin = op[i]; guardar(); refrescar(); aviso(op[i] ? `Se bloquea tras ${op[i]} min fuera de la app.` : 'Se bloquea apenas salgas.'); };
    $('#letra').onclick = e => { const b = e.target.closest('[data-v]'); if (!b || b.dataset.v === a.letra) return; a.letra = b.dataset.v; guardar(); vibra(6); aplicarLetra(); refrescar(); };
    $('#oculto').onclick = e => { a.oculto = !a.oculto; guardar(); vibra(8); ultimos.clear(); e.currentTarget.setAttribute('aria-checked', String(a.oculto)); };
    conectarSolo(); conectarLadeo();
    $('#vibrar').onclick = e => { a.vibrar = a.vibrar === false; guardar(); e.currentTarget.setAttribute('aria-checked', String(a.vibrar)); vibra(14); };
    $('#moodle-ed').onclick = () => hojaMoodle(true);
    $('#mat-ed').onclick = () => hojaLista('Materias', a.materias, l => { a.materias = l; });
    $$('[data-cta]').forEach(b => b.onclick = () => { const c = D.cuentas.find(x => x.id === b.dataset.cta); if (c) hojaCuenta(c); });
    if (NATIVO) conectarAlarmas(); else conectarAvisos(); $('#aj-paneles').onclick = hojaPaneles; $('#ver-copias').onclick = hojaCopias; pintarCopias(); $('#resp').onclick = hojaRespaldo; $('#csv').onclick = exportarMovimientos;
    $('#nombre').onchange = e => { a.nombre = e.target.value.trim().slice(0, 30); guardar(); vibra(6); aviso(a.nombre ? `Listo, ${a.nombre}.` : 'Nombre quitado.'); };
    const elegir = (id, f) => { $(id).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; vibra(6); f(Number(b.dataset.v)); refrescar(); }; };
    elegir('#escala', v => { cambiarEscala(v); aviso(`Escala del 0 al ${v}.`); });
    elegir('#enf-min', v => { a.enfoqueMin = v; guardar(); });
    elegir('#des-min', v => { a.descansoMin = v; guardar(); });
    $('#cargar').onchange = cargarRespaldo;
    $('#borrar-todo').onclick = () => abrirHoja(`<h3>¿Borrar todo?</h3><p class="tenue">Se borran tus tareas con sus fotos, movimientos, metas y cumpleaños de este celular. Queda una copia en Ajustes, en Copias automáticas, por si te arrepientes. Si le vas a dar el celular a alguien, borra también las copias.</p>
      <div class="acciones"><button class="btn peligro" id="si">Sí, borrar todo</button><button class="btn peligro" id="si-copias">Borrar todo y también las copias</button><button class="btn sec" data-cerrar>Cancelar</button></div>`, c => {
      const vaciar = txt => { D = VACIO(); guardar(); cerrarHoja(); aviso(txt); tMateria = null; tTexto = ''; tFotos.length = 0; peTexto = ''; mesVer = null; aplicarLetra(); ir('hoy'); };
      $('#si', c).onclick = e => { e.target.disabled = true; conCopia('borrar', () => vaciar('Listo, la app quedó en blanco.')); };
      $('#si-copias', c).onclick = async e => { e.target.disabled = true; if (await enCopias(s => s.clear()) && await borrarFotos()) vaciar('Listo, se borró todo, también las copias.'); else { e.target.disabled = false; error('No se pudieron borrar las copias. Intenta otra vez.'); } };
    });
  }
  function hojaCuenta(c) {
    abrirHoja(`<h3>${esc(c.nombre)}</h3><span class="etq">Nombre</span><input class="campo" id="c-nombre" maxlength="30" value="${esc(c.nombre)}">
      <span class="etq">Con cuánto empezaste</span><input class="campo" id="c-ini" inputmode="decimal" value="${c.inicial || ''}" placeholder="$0">
      <p class="tenue" style="font-size:14px">Ahorita la app calcula ${pesos(saldo(c.id))} en esta cuenta.</p><div class="acciones"><button class="btn" id="c-ok">Guardar</button></div>`, k => {
      $('#c-ok', k).onclick = () => { const n = $('#c-nombre', k).value.trim(), v = $('#c-ini', k).value.trim() === '' ? 0 : leerMonto($('#c-ini', k).value);
        if (!n) return error('Ponle nombre.'); if (!(v >= 0)) return error('Revisa la cantidad.'); c.nombre = n; c.inicial = v; guardar(); vibra(10); cerrarHoja(); setTimeout(refrescar, 320); };
    });
  }

  // ---------- respaldo ----------
  async function respaldar(conFotos = false) {
    try {
      const fotos = conFotos ? await fotosParaRespaldo() : null;
      await compartirArchivo(`punto-respaldo-${hoyIso()}.json`, JSON.stringify(fotos ? { ...D, fotos } : D, null, 1), 'application/json', 'Respaldo de Punto');
      D.ajustes.ultimoRespaldo = hoyIso(); guardar(); aviso(NATIVO ? 'Respaldo listo. También quedó en Descargas, en la carpeta Punto.' : 'Respaldo listo. Guárdalo en Drive o mándatelo por WhatsApp.'); refrescar();
    } catch (e) { if (e.name !== 'AbortError') aviso('No se pudo guardar el respaldo.'); }
  }
  function cargarRespaldo(e) {
    const f = e.target.files[0]; if (f) leerRespaldo(f).finally(() => { e.target.value = ''; });
  }
  function leerRespaldo(f) {
    return f.text().then(t => {
      const v = JSON.parse(t);
      if (!v || v.v !== 1 || !Array.isArray(v.tareas) || !Array.isArray(v.movs)) throw new Error('formato');
      const { fotos, ...datos } = v, nFotos = fotos && typeof fotos === 'object' ? Object.keys(fotos).length : 0; // las fotos van a su propia base, no con los datos
      abrirHoja(`<h3>¿Cargar este respaldo?</h3><p class="tenue">Trae ${v.tareas.length} tareas, ${v.movs.length} movimientos, ${(v.deudas || []).length} deudas, ${(v.pendientes || []).length} pendientes y ${(v.personas || []).length} cumpleaños${nFotos ? `, con ${nFotos} ${nFotos === 1 ? 'foto' : 'fotos'}` : ''}. Lo que hay ahorita en la app se reemplaza; antes guardo una copia por si te arrepientes.</p>
        <div class="acciones"><button class="btn" id="si">Cargar</button><button class="btn sec" data-cerrar>Cancelar</button></div>`, c => {
        $('#si', c).onclick = e => { e.target.disabled = true; conCopia('cargar', async () => { const entraron = nFotos ? await traerFotos(fotos) : 0; reemplazarDatos(datos); cerrarHoja(); aviso(entraron < 0 ? 'Respaldo cargado, pero las fotos no cupieron en tu celular.' : 'Respaldo cargado.'); ir('hoy'); }); };
      });
    }).catch(() => error('Ese archivo no es un respaldo de Punto.'));
  }
