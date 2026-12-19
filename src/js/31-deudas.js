  // ---------- DEUDAS ----------
  const filaDeuda = x => { const f = falta(x), pagado = x.monto - f, n = x.limite ? difDias(hoyIso(), x.limite) : null;
    return `<button class="deuda" data-deuda="${x.id}"><span><b>${esc(x.quien)}</b> <span class="tenue">${x.tipo === 'meDeben' ? 'te debe' : 'le debes'}</span>
      <small>${f <= 0 ? 'Saldada' : x.limite ? `<span class="${n < 0 ? 'rojo' : ''}">${n < 0 ? `Venció ${cuando(x.limite)}` : `Para ${cuando(x.limite)}`}</span>` : 'Sin fecha'}${x.nota ? ` · ${esc(x.nota)}` : ''}</small></span>
      <span class="m ${x.tipo === 'debo' && f > 0 ? 'sal' : ''}">${pesos(Math.max(0, f))}${pagado > 0 && f > 0 ? `<small>de ${pesos(x.monto)}</small>` : ''}</span>
      ${pagado > 0 && f > 0 ? `<span class="barrita"><i style="width:${(100 * pagado / x.monto).toFixed(1)}%"></i></span>` : ''}</button>`; };
  function tarjetaDeudas() {
    const act = deudasActivas().sort((a, b) => (a.limite && b.limite ? cmp(a.limite, b.limite) : a.limite ? -1 : b.limite ? 1 : 0) || b.creada - a.creada);
    const saldadas = D.deudas.filter(x => falta(x) <= 0), teDeben = totalDeudas('meDeben'), debes = totalDeudas('debo');
    return `<section class="tarjeta" id="deudas"><h2>Deudas <span>${act.length ? `${act.length} ${act.length === 1 ? 'abierta' : 'abiertas'}` : ''}</span></h2>
      ${D.deudas.length ? `<div class="resumen"><div><span>Te deben</span><b>${pesos(teDeben)}</b></div><div><span>Debes</span><b class="${debes ? 'rojo' : ''}">${pesos(debes)}</b></div></div>` : ''}
      ${act.length ? act.map(filaDeuda).join('') : `<p class="vacio">${D.deudas.length ? 'Nadie te debe y no le debes a nadie.' : 'Anota cuando le prestes dinero a alguien o alguien te preste. Puedes registrar pagos en partes.'}</p>`}
      <div class="dos-btn"><button class="btn-chico" data-nueva-deuda="meDeben">+ Me deben</button><button class="btn-chico" data-nueva-deuda="debo">+ Debo</button></div>
      ${saldadas.length ? `<details style="margin-top:12px"><summary class="tenue" style="cursor:pointer">Saldadas (${saldadas.length})</summary>${saldadas.slice(-20).reverse().map(filaDeuda).join('')}</details>` : ''}
    </section>`;
  }
  const nombresConocidos = () => [...new Set([...D.personas.map(p => p.nombre), ...D.deudas.map(x => x.quien)])].slice(0, 60);
  const cuentasOpcion = (id, sel) => `<div class="pastillas" id="${id}">${D.cuentas.map(c => `<button class="pastilla ${c.id === sel ? 'sel' : ''}" data-v="${c.id}">${esc(c.nombre)}</button>`).join('')}<button class="pastilla ${!sel ? 'sel' : ''}" data-v="">No movió dinero</button></div>`;
  const movInicial = x => D.movs.find(m => m.deuda === x.id && (m.tipo === 'prestar' || m.tipo === 'prestamo'));
  function hojaDeuda(x, tipo0) {
    const editando = !!x, tipo = x ? x.tipo : tipo0 || 'meDeben', ini = x ? movInicial(x) : null, abonado = x ? x.monto - falta(x) : 0;
    let tp = tipo, cta = x ? (ini ? ini.cuenta : null) : D.cuentas[0] && D.cuentas[0].id;
    const etqCuenta = () => (tp === 'meDeben' ? '¿De qué cuenta salió el dinero?' : '¿A qué cuenta entró el dinero?');
    abrirHoja(`<h3>${editando ? 'Editar deuda' : 'Préstamo o deuda'}</h3>
      ${editando ? '' : `<div class="alterna segmento" id="d-tipo"><button data-v="meDeben" class="${tp === 'meDeben' ? 'sel' : ''}">Me deben</button><button data-v="debo" class="${tp === 'debo' ? 'sel' : ''}">Debo</button></div>`}
      <span class="etq" id="d-quien-etq">${tp === 'meDeben' ? '¿Quién te debe?' : '¿A quién le debes?'}</span>
      <input class="campo" id="d-quien" list="d-nombres" maxlength="50" value="${esc(x ? x.quien : '')}" placeholder="Ej. Toño" autocomplete="off">
      <datalist id="d-nombres">${nombresConocidos().map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      <span class="etq">Cuánto</span><input class="campo monto" id="d-monto" inputmode="decimal" placeholder="$0" value="${x ? x.monto : ''}" aria-label="Cuánto" autocomplete="off">
      <span class="etq" id="d-cuenta-etq">${etqCuenta()}</span>${cuentasOpcion('d-cuenta', cta)}
      <span class="etq">Para qué (opcional)</span><input class="campo" id="d-nota" maxlength="120" value="${esc(x ? x.nota : '')}" placeholder="Ej. para el camión">
      <span class="etq">Cuándo fue</span><input class="campo" type="date" id="d-fecha" value="${x ? x.fecha : hoyIso()}" max="${hoyIso()}">
      <span class="etq">Pagar antes de (opcional)</span><input class="campo" type="date" id="d-limite" value="${x && x.limite ? x.limite : ''}">
      <div class="acciones"><button class="btn" id="d-ok">${editando ? 'Guardar cambios' : 'Anotar'}</button></div>`, c => {
      if ($('#d-tipo', c)) $('#d-tipo', c).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; vibra(5); tp = b.dataset.v; $$('#d-tipo button', c).forEach(y => y.classList.toggle('sel', y === b));
        $('#d-quien-etq', c).textContent = tp === 'meDeben' ? '¿Quién te debe?' : '¿A quién le debes?'; $('#d-cuenta-etq', c).textContent = etqCuenta(); };
      pastillas($('#d-cuenta', c), v => { cta = v || null; });
      if (!editando) setTimeout(() => { const i = $('#d-quien', c); if (i && hojaAbierta) i.focus(); }, 420);
      $('#d-ok', c).onclick = e => {
        const quien = $('#d-quien', c).value.trim(), monto = leerMonto($('#d-monto', c).value), fecha = $('#d-fecha', c).value || hoyIso(), limite = $('#d-limite', c).value || null;
        if (!quien) return error(tp === 'meDeben' ? 'Escribe quién te debe.' : 'Escribe a quién le debes.');
        if (!(monto > 0)) return error('Escribe la cantidad, por ejemplo 200');
        if (fecha > hoyIso()) return error('La fecha no puede ser después de hoy.');
        if (limite && limite < fecha) return error('La fecha para pagar no puede ser antes del préstamo.');
        if (editando && monto < abonado) return error(`Ya te ${tp === 'meDeben' ? 'pagaron' : 'cobraron'} ${pesos(abonado)}; la cantidad no puede ser menor.`);
        const d = x || { id: uid(), tipo: tp, creada: Date.now() };
        Object.assign(d, { quien, monto, nota: $('#d-nota', c).value.trim(), fecha, limite });
        if (!editando) D.deudas.push(d);
        // el movimiento del préstamo: sale o entra de la cuenta elegida
        const m = movInicial(d);
        if (cta) { if (m) Object.assign(m, { monto, cuenta: cta, fecha }); else D.movs.push({ id: uid(), tipo: d.tipo === 'meDeben' ? 'prestar' : 'prestamo', monto, cuenta: cta, deuda: d.id, nota: '', fecha, creado: Date.now() }); }
        else if (m) D.movs.splice(D.movs.indexOf(m), 1);
        guardar(); vibra(12); chispas(e.target); cerrarHoja();
        aviso(editando ? 'Cambios guardados.' : d.tipo === 'meDeben' ? `Anotado: ${quien} te debe ${pesos(monto)}.` : `Anotado: le debes ${pesos(monto)} a ${quien}.`);
        setTimeout(() => (seccion === 'dinero' ? refrescar() : ir('dinero')), 340);
      };
    });
  }
  function hojaVerDeuda(x) {
    const f = falta(x), pagos = abonos(x.id).sort((a, b) => cmp(b.fecha, a.fecha) || b.creado - a.creado), ini = movInicial(x), pagado = x.monto - f;
    abrirHoja(`<h3>${x.tipo === 'meDeben' ? `${esc(x.quien)} te debe` : `Le debes a ${esc(x.quien)}`}</h3>
      <p class="tenue" style="margin:0 0 10px">${cuando(x.fecha)}${ini ? ` · ${x.tipo === 'meDeben' ? 'salió de' : 'entró a'} ${esc(nombreCuenta(ini.cuenta))}` : ''}${x.nota ? ` · ${esc(x.nota)}` : ''}</p>
      <div class="dot deuda-falta ${f <= 0 ? '' : x.tipo === 'debo' ? 'rojo' : ''}">${f <= 0 ? 'Saldada' : pesos(f)}</div>
      <p class="tenue" style="margin:4px 0 0">${f <= 0 ? `Se pagaron los ${pesos(x.monto)}` : `Falta de ${pesos(x.monto)}${x.limite ? ` · para ${cuando(x.limite)}` : ''}`}</p>
      <div class="barrita" style="margin:14px 0 6px"><i style="width:${(100 * Math.min(1, pagado / x.monto)).toFixed(1)}%"></i></div>
      ${pagos.length ? `<span class="etq">Pagos</span><ul class="lista-edita">${pagos.map(m => `<li><span>${pesos(m.monto)} <span class="tenue">· ${cuando(m.fecha)}${m.cuenta ? ` · ${esc(nombreCuenta(m.cuenta))}` : ''}</span></span><button data-quita="${m.id}" aria-label="Quitar pago de ${pesos(m.monto)}">Quitar</button></li>`).join('')}</ul>` : ''}
      <div class="acciones">${f > 0 ? `<button class="btn" id="v-pago">${x.tipo === 'meDeben' ? 'Me pagó' : 'Le pagué'}</button>` : ''}${f > 0 && x.tipo === 'meDeben' ? '<button class="btn sec whats" id="v-whats">Recordarle por WhatsApp</button>' : ''}${f > 0 && x.limite ? '<button class="btn sec" id="v-cal">Agregar a Google Calendar</button>' : ''}<button class="btn sec" id="v-editar">Editar</button><button class="btn peligro" id="v-borrar">Borrar</button></div>`, c => {
      if ($('#v-whats', c)) $('#v-whats', c).onclick = () => abrirWhats(`Hola ${x.quien}, ¿me puedes pagar los ${pesosReal(f)} que te presté${x.nota ? ` (${x.nota})` : ''}? ¡Gracias!`);
      if ($('#v-cal', c)) $('#v-cal', c).onclick = () => abrirCalendario({ titulo: x.tipo === 'meDeben' ? `Cobrarle ${pesosReal(f)} a ${x.quien}` : `Pagarle ${pesosReal(f)} a ${x.quien}`, fecha: x.limite, detalles: x.nota || '' });
      if ($('#v-pago', c)) $('#v-pago', c).onclick = () => { cerrarHoja(); setTimeout(() => hojaAbono(x), 340); };
      $('#v-editar', c).onclick = () => { cerrarHoja(); setTimeout(() => hojaDeuda(x), 340); };
      $('#v-borrar', c).onclick = () => {
        const i = D.deudas.indexOf(x), suyos = D.movs.filter(m => m.deuda === x.id); if (i < 0) return;
        D.deudas.splice(i, 1); D.movs = D.movs.filter(m => m.deuda !== x.id); guardar(); cerrarHoja(); refrescar();
        aviso('Deuda borrada.', { texto: 'Deshacer', accion: () => { D.deudas.splice(Math.min(i, D.deudas.length), 0, x); D.movs.push(...suyos); guardar(); refrescar(); } });
      };
      $$('[data-quita]', c).forEach(b => b.onclick = () => { const k = D.movs.findIndex(m => m.id === b.dataset.quita); if (k < 0) return; const [m] = D.movs.splice(k, 1); guardar(); vibra(6); refrescar(); hojaVerDeuda(x);
        aviso('Pago quitado.', { texto: 'Deshacer', accion: () => { D.movs.push(m); guardar(); refrescar(); } }); });
    });
  }
  function hojaAbono(x) {
    const f = falta(x); let cta = (movInicial(x) || {}).cuenta || (D.cuentas[0] && D.cuentas[0].id);
    abrirHoja(`<h3>${x.tipo === 'meDeben' ? `${esc(x.quien)} te pagó` : `Le pagaste a ${esc(x.quien)}`}</h3><p class="tenue" style="margin:0">Falta ${pesos(f)}</p>
      <input class="campo monto" id="a-monto" inputmode="decimal" placeholder="$0" aria-label="Cuánto" autocomplete="off">
      <div class="pastillas" style="margin-top:12px"><button class="pastilla" id="a-todo">Todo: ${pesos(f)}</button></div>
      <span class="etq">${x.tipo === 'meDeben' ? '¿A qué cuenta entró?' : '¿De qué cuenta salió?'}</span>${cuentasOpcion('a-cuenta', cta)}
      <span class="etq">Fecha</span><input class="campo" type="date" id="a-fecha" value="${hoyIso()}" min="${x.fecha}" max="${hoyIso()}">
      <div class="acciones"><button class="btn" id="a-ok">Registrar pago</button></div>`, c => {
      pastillas($('#a-cuenta', c), v => { cta = v || null; });
      $('#a-todo', c).onclick = () => { $('#a-monto', c).value = String(f); vibra(5); };
      setTimeout(() => { const i = $('#a-monto', c); if (i && hojaAbierta) i.focus(); }, 420);
      $('#a-ok', c).onclick = e => {
        const monto = leerMonto($('#a-monto', c).value), fecha = $('#a-fecha', c).value || hoyIso();
        if (!(monto > 0)) return error('Escribe cuánto fue.');
        if (monto > f + 0.001) return error(`Solo falta ${pesos(f)}.`);
        if (fecha > hoyIso()) return error('La fecha no puede ser después de hoy.');
        D.movs.push({ id: uid(), tipo: x.tipo === 'meDeben' ? 'cobro' : 'pago', monto, cuenta: cta, deuda: x.id, nota: '', fecha, creado: Date.now() });
        guardar(); cerrarHoja();
        if (falta(x) <= 0) { vibra([10, 30, 16]); chispas(e.target, 20); aviso(x.tipo === 'meDeben' ? `¡${x.quien} ya te pagó todo!` : `¡Ya no le debes nada a ${x.quien}!`); }
        else { vibra(12); aviso(`Pago anotado. Falta ${pesos(falta(x))}.`); }
        setTimeout(() => (seccion === 'dinero' ? refrescar() : ir('dinero')), 340);
      };
    });
  }
