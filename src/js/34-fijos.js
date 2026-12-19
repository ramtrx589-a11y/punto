  // ---------- GASTOS FIJOS (lo que pagas o recibes cada mes) ----------
  // No se anotan solos: el día que toca aparecen en Hoy y en Dinero para anotarlos con un toque (o saltarlos ese mes).
  const mesActual = () => hoyIso().slice(0, 7);
  const diaQueToca = f => { const h = hoyD(); return Math.min(f.dia, new Date(h.getFullYear(), h.getMonth() + 1, 0).getDate()); };
  const fijosPorAnotar = () => D.fijos.filter(f => f.ultimo !== mesActual() && hoyD().getDate() >= diaQueToca(f));
  const filaFijo = (f, enHoy) => {
    const toca = f.ultimo !== mesActual() && hoyD().getDate() >= diaQueToca(f), signo = f.tipo === 'salida' ? '−' : '+';
    return `<div class="fijo ${toca ? 'toca' : ''}"><button class="fijo-info" data-fijo-ed="${f.id}"><b>${esc(f.nombre)}</b>
      <small>${toca ? `<span class="rojo">Toca anotarlo</span>` : f.ultimo === mesActual() ? 'Ya anotado este mes' : `El día ${f.dia} de cada mes`}${f.cuenta ? ` · ${esc(nombreCuenta(f.cuenta))}` : ''}</small></button>
      <span class="m ${f.tipo === 'salida' ? 'sal' : ''}">${signo}${pesos(f.monto)}</span>
      ${toca ? `<div class="fijo-acc"><button class="btn-chico" data-anotar="${f.id}">Anotar</button>${enHoy ? '' : `<button class="btn-chico" data-saltar="${f.id}">Saltar este mes</button>`}</div>` : ''}</div>`;
  };
  function tarjetaFijos() {
    const lista = D.fijos.slice().sort((a, b) => a.dia - b.dia || cmp(a.nombre, b.nombre)), n = fijosPorAnotar().length;
    return `<section class="tarjeta" id="fijos"><h2>Gastos fijos <button id="fijo-nuevo">Agregar</button></h2>
      ${lista.length ? lista.map(f => filaFijo(f, false)).join('') : '<p class="vacio">Agrega lo que pagas o recibes cada mes (recarga del celular, beca, suscripciones) y anótalo con un toque el día que toca.</p>'}
      ${n ? `<p class="tenue" style="margin:10px 0 0;font-size:14px">${n === 1 ? 'Hay uno' : `Hay ${n}`} por anotar este mes.</p>` : ''}</section>`;
  }
  function anotarFijo(f, el) {
    const cuenta = D.cuentas.some(c => c.id === f.cuenta) ? f.cuenta : D.cuentas[0].id, antes = f.ultimo;
    const cats = D.categorias[f.tipo] || [], categoria = f.categoria || cats[cats.length - 1] || 'Otros';
    const m = { id: uid(), tipo: f.tipo, monto: f.monto, cuenta, categoria, nota: f.nombre, fecha: hoyIso(), creado: Date.now() };
    D.movs.push(m); f.ultimo = mesActual(); guardar(); vibra(12); if (el) chispas(el);
    aviso(`${f.nombre} anotado.`, { texto: 'Deshacer', accion: () => { const i = D.movs.indexOf(m); if (i >= 0) D.movs.splice(i, 1); f.ultimo = antes; guardar(); refrescar(); } });
    setTimeout(refrescar, 260);
  }
  function conectarFijos(root = vista) {
    $$('[data-anotar]', root).forEach(b => b.onclick = () => { const f = D.fijos.find(x => x.id === b.dataset.anotar); if (f) anotarFijo(f, b); });
    $$('[data-saltar]', root).forEach(b => b.onclick = () => { const f = D.fijos.find(x => x.id === b.dataset.saltar); if (!f) return; const antes = f.ultimo; f.ultimo = mesActual(); guardar(); vibra(6); refrescar();
      aviso(`${f.nombre}: saltado este mes.`, { texto: 'Deshacer', accion: () => { f.ultimo = antes; guardar(); refrescar(); } }); });
    $$('[data-fijo-ed]', root).forEach(b => b.onclick = () => { const f = D.fijos.find(x => x.id === b.dataset.fijoEd); if (f) hojaFijo(f); });
    const n = $('#fijo-nuevo', root); if (n) n.onclick = () => hojaFijo(null);
  }
  function hojaFijo(f) {
    const editando = !!f; let tipo = f ? f.tipo : 'salida', cat = f ? f.categoria : null, cta = f ? f.cuenta : D.cuentas[0] && D.cuentas[0].id;
    const cats = () => `<div class="pastillas" id="fj-cat">${(D.categorias[tipo] || []).map(c => `<button class="pastilla ${c === cat ? 'sel' : ''}" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div>`;
    abrirHoja(`<h3>${editando ? esc(f.nombre) : 'Nuevo gasto fijo'}</h3>
      <div class="alterna segmento" id="fj-tipo"><button data-v="salida" class="${tipo === 'salida' ? 'sel' : ''}">Lo pago</button><button data-v="entrada" class="${tipo === 'entrada' ? 'sel' : ''}">Me llega</button></div>
      <span class="etq">Qué es</span><input class="campo" id="fj-nombre" maxlength="40" value="${esc(f ? f.nombre : '')}" placeholder="Ej. Recarga del celular" autocomplete="off">
      <span class="etq">Cuánto</span><input class="campo monto" id="fj-monto" inputmode="decimal" placeholder="$0" value="${f ? f.monto : ''}" aria-label="Cuánto" autocomplete="off">
      <span class="etq">Día del mes</span><input class="campo" id="fj-dia" inputmode="numeric" maxlength="2" value="${f ? f.dia : hoyD().getDate()}" aria-label="Día del mes">
      <span class="etq" id="fj-cat-etq">${tipo === 'salida' ? 'En qué' : 'De dónde'}</span><div id="fj-cats">${cats()}</div>
      <span class="etq">Cuenta</span><div class="pastillas" id="fj-cta">${D.cuentas.map(c => `<button class="pastilla ${c.id === cta ? 'sel' : ''}" data-v="${c.id}">${esc(c.nombre)}</button>`).join('')}</div>
      <div class="acciones"><button class="btn" id="fj-ok">${editando ? 'Guardar' : 'Agregar'}</button>${editando ? '<button class="btn peligro" id="fj-borrar">Borrar</button>' : ''}</div>`, c => {
      const conectarCats = () => pastillas($('#fj-cat', c), v => { cat = v; });
      conectarCats(); pastillas($('#fj-cta', c), v => { cta = v; });
      $('#fj-tipo', c).onclick = e => { const b = e.target.closest('[data-v]'); if (!b || b.dataset.v === tipo) return; vibra(5); tipo = b.dataset.v; cat = null;
        $$('#fj-tipo button', c).forEach(x => x.classList.toggle('sel', x === b)); $('#fj-cat-etq', c).textContent = tipo === 'salida' ? 'En qué' : 'De dónde'; $('#fj-cats', c).innerHTML = cats(); conectarCats(); };
      $('#fj-ok', c).onclick = e => {
        const nombre = $('#fj-nombre', c).value.trim(), monto = leerMonto($('#fj-monto', c).value), dia = Number($('#fj-dia', c).value);
        if (!nombre) return error('Escribe qué es.'); if (!(monto > 0)) return error('Escribe cuánto es.');
        if (!(Number.isInteger(dia) && dia >= 1 && dia <= 31)) return error('El día va del 1 al 31.');
        if (!cat) return error(tipo === 'salida' ? 'Elige en qué se gasta.' : 'Elige de dónde viene.');
        const datos = { nombre, tipo, monto, dia, categoria: cat, cuenta: cta };
        if (editando) Object.assign(f, datos); else D.fijos.push({ id: uid(), ultimo: null, ...datos });
        guardar(); vibra(12); chispas(e.target); cerrarHoja(); aviso(editando ? 'Guardado.' : `Listo: te lo recuerdo el día ${dia} de cada mes.`);
        setTimeout(() => (seccion === 'dinero' ? refrescar() : ir('dinero')), 340);
      };
      if (editando) $('#fj-borrar', c).onclick = () => {
        const i = D.fijos.indexOf(f); if (i < 0) return; D.fijos.splice(i, 1); guardar(); cerrarHoja(); refrescar();
        aviso('Gasto fijo borrado.', { texto: 'Deshacer', accion: () => { D.fijos.splice(Math.min(i, D.fijos.length), 0, f); guardar(); refrescar(); } });
      };
    });
  }
