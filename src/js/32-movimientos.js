  // ---------- BUSCAR MOVIMIENTOS ----------
  const sinAcentos = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function hojaBuscar() {
    abrirHoja(`<h3>Buscar movimientos</h3><input class="campo" id="b-texto" type="search" placeholder="Ej. tacos, beca, Toño, 150" autocomplete="off" aria-label="Buscar">
      <p class="tenue" id="b-resumen" style="margin:12px 0 4px">Busca por categoría, nota, cuenta, persona o cantidad.</p><div id="b-lista"></div>`, c => {
      const idx = D.movs.map(m => ({ m, t: sinAcentos([tituloMov(m), m.nota, m.categoria, m.cuenta && nombreCuenta(m.cuenta), m.destino && nombreCuenta(m.destino), String(m.monto), pesosReal(m.monto), larga(deIso(m.fecha)), MESES[deIso(m.fecha).getMonth()]].filter(Boolean).join(' ')) }));
      let tb = 0;
      const buscar = () => {
        const q = sinAcentos($('#b-texto', c).value.trim()); if (!q) { $('#b-lista', c).innerHTML = ''; $('#b-resumen', c).textContent = 'Busca por categoría, nota, cuenta, persona o cantidad.'; return; }
        const palabras = q.split(/\s+/), res = idx.filter(r => palabras.every(w => r.t.includes(w))).map(r => r.m).sort((a, b) => cmp(b.fecha, a.fecha) || b.creado - a.creado);
        const gastado = res.filter(m => m.tipo === 'salida').reduce((s, m) => s + m.monto, 0);
        $('#b-resumen', c).textContent = res.length ? `${res.length} ${res.length === 1 ? 'movimiento' : 'movimientos'}${gastado ? ` · gastaste ${pesos(gastado)} en total` : ''}` : 'No encontré nada con eso.';
        $('#b-lista', c).innerHTML = res.slice(0, 80).map(filaMov).join('') + (res.length > 80 ? '<p class="tenue">Se muestran los 80 más recientes.</p>' : '');
      };
      $('#b-texto', c).oninput = () => { clearTimeout(tb); tb = setTimeout(buscar, 120); };
      $('#b-lista', c).onclick = e => { const b = e.target.closest('.mov'); if (!b) return; cerrarHoja(); setTimeout(() => abrirMovimiento(b.dataset.id), 340); };
      setTimeout(() => { const i = $('#b-texto', c); if (i && hojaAbierta) i.focus(); }, 420);
    });
  }
  function tituloMov(m) {
    const metaN = m.meta ? nombreMeta(m.meta) || 'una meta borrada' : '', quien = m.deuda ? (D.deudas.find(x => x.id === m.deuda) || {}).quien || 'alguien' : '';
    return m.tipo === 'traspaso' ? `${nombreCuenta(m.cuenta)} → ${nombreCuenta(m.destino)}` : m.tipo === 'ahorro' ? `Apartado para ${metaN}` : m.tipo === 'retiro' ? `Sacado de ${metaN}`
      : m.tipo === 'prestar' ? `Le prestaste a ${quien}` : m.tipo === 'prestamo' ? `${quien} te prestó` : m.tipo === 'cobro' ? `${quien} te pagó` : m.tipo === 'pago' ? `Le pagaste a ${quien}` : m.categoria || 'Sin categoría';
  }
  function filaMov(m) {
    const signo = ['entrada', 'retiro', 'prestamo', 'cobro'].includes(m.tipo) ? '+' : m.tipo === 'traspaso' ? '' : '−';
    return `<button class="mov${esRecien(m.id)}" data-id="${m.id}"><span>${esc(tituloMov(m))}${m.nota ? `<br><small>${esc(m.nota)}</small>` : ''}</span><span class="m ${m.tipo === 'salida' ? 'sal' : ''}">${signo}${pesos(m.monto)}</span>
      <small>${cuando(m.fecha)}${m.tipo === 'traspaso' ? '' : m.cuenta ? ` · ${esc(nombreCuenta(m.cuenta))}` : ' · no movió dinero'}</small></button>`;
  }
  function hojaMov(m0) {
    const editando = !!m0.id, m = Object.assign({ tipo: 'salida', monto: '', cuenta: D.cuentas[0] && D.cuentas[0].id, destino: D.cuentas[1] && D.cuentas[1].id, categoria: null, nota: '', fecha: hoyIso() }, m0);
    const T = { salida: 'Gasto', entrada: 'Entrada de dinero', traspaso: 'Pasar entre cuentas', ahorro: 'Apartar para tu meta', retiro: 'Sacar de tu meta' }[m.tipo];
    const cats = D.categorias[m.tipo] || [];
    const cuentasHtml = (id, sel) => `<div class="pastillas" id="${id}">${D.cuentas.map(c => `<button class="pastilla ${c.id === sel ? 'sel' : ''}" data-v="${c.id}">${esc(c.nombre)}</button>`).join('')}</div>`;
    const metaN = m.meta ? nombreMeta(m.meta) : '';
    abrirHoja(`<h3>${T}${metaN ? `: ${esc(metaN)}` : ''}</h3>
      <input class="campo monto ${m.tipo === 'salida' ? 'rojo' : ''}" id="v-monto" inputmode="decimal" placeholder="$0" value="${m.monto !== '' ? m.monto : ''}" aria-label="Cantidad" autocomplete="off">
      ${cats.length ? `<span class="etq">${m.tipo === 'salida' ? 'En qué' : 'De dónde'} <button class="btn-chico" id="ed-cats" style="float:right;padding:2px 12px;font-size:14px">Editar</button></span>
        <div class="pastillas" id="v-cat">${cats.map(c => `<button class="pastilla ${c === m.categoria ? 'sel' : ''}" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div>${m.tipo === 'salida' ? '<p class="tope" id="v-tope" role="status" hidden></p>' : ''}` : ''}
      <span class="etq">${m.tipo === 'entrada' || m.tipo === 'retiro' ? 'A qué cuenta' : m.tipo === 'traspaso' ? 'Sale de' : 'De qué cuenta'}</span>${cuentasHtml('v-cuenta', m.cuenta)}
      ${m.tipo === 'traspaso' ? `<span class="etq">Entra a</span>${cuentasHtml('v-destino', m.destino)}` : ''}
      <span class="etq">Nota (opcional)</span><input class="campo" id="v-nota" maxlength="120" value="${esc(m.nota)}" placeholder="${m.tipo === 'salida' ? 'Ej. tacos con los del salón' : 'Ej. beca de diciembre'}">
      <span class="etq">Fecha</span><input class="campo" type="date" id="v-fecha" value="${m.fecha}" max="${hoyIso()}">
      <div class="acciones"><button class="btn" id="v-ok">${editando ? 'Guardar cambios' : 'Anotar'}</button>${editando ? '<button class="btn peligro" id="v-borrar">Borrar</button>' : ''}</div>`, c => {
      let cat = m.categoria, cta = m.cuenta, dst = m.destino;
      // cuánto queda de la categoría con lo que estás escribiendo
      const tope = $('#v-tope', c), verTope = () => { if (!tope) return; const x = topeCon(cat, $('#v-fecha', c).value, leerMonto($('#v-monto', c).value), m0); tope.hidden = !x; if (x) { tope.innerHTML = `${medidor(x.pct)}<span>${esc(x.cat)}: ${textoQueda(x)} de ${pesos(x.tope)} este mes</span>`; tope.classList.toggle('pasado', x.queda < 0); } };
      if (tope) { verTope(); $('#v-monto', c).oninput = verTope; $('#v-fecha', c).onchange = verTope; }
      if ($('#v-cat', c)) pastillas($('#v-cat', c), v => { cat = v; verTope(); });
      pastillas($('#v-cuenta', c), v => { cta = v; });
      if ($('#v-destino', c)) pastillas($('#v-destino', c), v => { dst = v; });
      if ($('#ed-cats', c)) $('#ed-cats', c).onclick = () => { cerrarHoja(); setTimeout(() => hojaLista(m.tipo === 'salida' ? 'Categorías de gastos' : 'De dónde te llega dinero', D.categorias[m.tipo], l => { D.categorias[m.tipo] = l; }, () => hojaMov(m0)), 340); };
      if (!editando) setTimeout(() => { const i = $('#v-monto', c); if (i && hojaAbierta) i.focus(); }, 420);
      $('#v-ok', c).onclick = e => {
        const monto = leerMonto($('#v-monto', c).value), fecha = $('#v-fecha', c).value || hoyIso();
        if (!(monto > 0)) return error('Escribe una cantidad, por ejemplo 150 o 85.50');
        if (cats.length && !cat) return error(m.tipo === 'salida' ? 'Elige en qué lo gastaste.' : 'Elige de dónde viene.');
        if (m.tipo === 'traspaso' && cta === dst) return error('Elige dos cuentas distintas.');
        if (fecha > hoyIso()) return error('La fecha no puede ser después de hoy.');
        const yaEn = editando ? m0.monto : 0;
        if (m.tipo === 'retiro' && monto > ahorrado(m.meta) + yaEn) return error(`En esa meta solo tienes ${pesos(ahorrado(m.meta) + yaEn)}.`);
        if (m.tipo === 'ahorro' && editando && ahorrado(m.meta) - yaEn + monto < 0) return error('No alcanza: ya sacaste parte de ese dinero de la meta.');
        const nuevo = { id: m.id || uid(), tipo: m.tipo, monto, cuenta: cta, nota: $('#v-nota', c).value.trim(), fecha, creado: m.creado || Date.now() };
        if (cats.length) nuevo.categoria = cat; if (m.tipo === 'traspaso') nuevo.destino = dst; if (m.meta) nuevo.meta = m.meta;
        const i = D.movs.findIndex(x => x.id === m.id), meta = m.meta && D.metas.find(x => x.id === m.meta), antesMeta = meta ? ahorrado(meta.id) : 0;
        if (editando && i >= 0) D.movs[i] = nuevo; else { D.movs.push(nuevo); marcarRecien(nuevo.id); }
        guardar(); vibra(12); chispas(e.target); cerrarHoja();
        // llegar a la meta merece fiesta
        if (meta && m.tipo === 'ahorro' && antesMeta < meta.objetivo && ahorrado(meta.id) >= meta.objetivo) {
          setTimeout(() => { vibra([60, 60, 60, 60, 200]); for (let k = 0; k < 3; k++) setTimeout(() => chispas($('.barra .mas'), 28), k * 220); aviso(`¡Llegaste a tu meta: ${meta.nombre}!`); }, 420);
          return setTimeout(refrescar, 340);
        }
        const s = saldo(cta), tp = m.tipo === 'salida' ? topeCon(cat, fecha, 0) : null; aviso((editando ? 'Cambios guardados.' : `Anotado. En ${nombreCuenta(cta)} quedan ${pesos(s)}.`) + (tp && tp.pct >= .8 ? ` ${cat}: ${textoQueda(tp)}.` : ''));
        if (s < 0) avisoLuego(`Ojo: ${nombreCuenta(cta)} quedó en negativo. Revisa el saldo inicial en Ajustes.`, 2800);
        setTimeout(refrescar, 340);
      };
      if (editando) $('#v-borrar', c).onclick = () => {
        const i = D.movs.findIndex(x => x.id === m.id); if (i < 0) return cerrarHoja();
        const viejo = D.movs[i];
        if (viejo.tipo === 'ahorro' && nombreMeta(viejo.meta) && ahorrado(viejo.meta) - viejo.monto < 0) return error('Primero borra lo que sacaste de esa meta.');
        D.movs.splice(i, 1); guardar(); cerrarHoja(); refrescar();
        aviso('Movimiento borrado.', { texto: 'Deshacer', accion: () => { D.movs.splice(Math.min(i, D.movs.length), 0, viejo); guardar(); refrescar(); } });
      };
    });
  }
  function hojaMeta(m) {
    abrirHoja(`<h3>${m ? 'Editar meta' : 'Nueva meta'}</h3>
      <span class="etq">Para qué ahorras</span><input class="campo" id="g-nombre" maxlength="40" value="${esc(m ? m.nombre : '')}" placeholder="Ej. Camioneta">
      <span class="etq">Cuánto necesitas</span><input class="campo" id="g-obj" inputmode="decimal" value="${m ? m.objetivo : ''}" placeholder="$">
      <span class="etq">Para cuándo (opcional)</span><input class="campo" type="date" id="g-fecha" value="${m && m.fecha ? m.fecha : ''}" min="${hoyIso()}">
      <div class="acciones"><button class="btn" id="g-ok">${m ? 'Guardar' : 'Crear meta'}</button>${m ? '<button class="btn peligro" id="g-borrar">Borrar meta</button>' : ''}</div>`, c => {
      $('#g-ok', c).onclick = e => {
        const nombre = $('#g-nombre', c).value.trim(), obj = leerMonto($('#g-obj', c).value);
        if (!nombre) return error('Ponle nombre a la meta.'); if (!(obj > 0)) return error('Escribe cuánto necesitas.');
        if (m) Object.assign(m, { nombre, objetivo: obj, fecha: $('#g-fecha', c).value || null });
        else D.metas.push({ id: uid(), nombre, objetivo: obj, fecha: $('#g-fecha', c).value || null });
        guardar(); vibra(12); chispas(e.target); cerrarHoja(); setTimeout(refrescar, 320);
      };
      // los movimientos de la meta se quedan: así los saldos de las cuentas no cambian
      if (m) $('#g-borrar', c).onclick = () => {
        const a = ahorrado(m.id);
        if (a > 0) return error(`Primero saca los ${pesos(a)} que tiene apartados.`);
        D.metas = D.metas.filter(x => x !== m); guardar(); cerrarHoja(); aviso('Meta borrada.'); setTimeout(refrescar, 320);
      };
    });
  }
