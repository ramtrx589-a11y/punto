  // ---------- PANELES DE HOY ----------
  // Cada panel tiene un nombre corto. El orden y los que escondes se guardan en Ajustes; uno nuevo sale en su lugar de fábrica.
  const PANELES = { cuadros: [['tareas', 'Tareas'], ['cumple', 'Cumpleaños'], ['dinero', 'Tu dinero'], ['meta', 'Meta de ahorro'], ['estudio', 'Estudio'], ['mes', 'Tu mes, una galaxia']],
    listas: [['semana', 'Próximos 7 días'], ['entregar', 'Para entregar'], ['cobros', 'Cobros y pagos'], ['fijos', 'Toca anotar'], ['presupuesto', 'Presupuesto y límites'], ['pendientes', 'Tus pendientes']] };
  function enOrden(ids) { const o = D.ajustes.paneles.orden, pos = id => { const i = o.indexOf(id); return i < 0 ? 100 + ids.indexOf(id) : i; }; return o.length ? ids.slice().sort((a, b) => pos(a) - pos(b)) : ids; }
  const visible = id => !D.ajustes.paneles.ocultos.includes(id);
  // cuadros: los de media pantalla van en parejas; si uno se queda solo, ocupa todo el ancho y no deja un hueco
  function armarCuadros(defs) {
    const l = enOrden(PANELES.cuadros.map(x => x[0])).filter(id => defs[id] && visible(id)).map(id => ({ ...defs[id] })); let suelto = null;
    for (const x of l) { if (x.medio) { if (suelto) suelto = null; else suelto = x; } else if (suelto) { suelto.ancho = true; suelto = null; } } if (suelto) suelto.ancho = true;
    return l.map(x => x.html(x.ancho ? 'ancho' : '')).join('');
  }
  const armarListas = defs => enOrden(PANELES.listas.map(x => x[0])).filter(id => defs[id] && visible(id)).map(id => defs[id]).join('');

  // próximos 7 días: todo lo que tiene fecha, junto. Se toca un día y la lista cambia hacia ese lado.
  let agDia = null;
  const NOMBRE_DIA = f => { const n = difDias(hoyIso(), f); return n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : larga(deIso(f)); };
  const filaAgenda = x => `<li class="ag-${x.tipo}"><i aria-hidden="true"></i><span>${esc(x.t)}${x.nota ? `<small>${esc(x.nota)}</small>` : ''}</span>${x.monto ? `<b>${pesos(x.monto)}</b>` : ''}</li>`;
  const listaAgenda = (f, cosas) => `<p class="ag-t">${NOMBRE_DIA(f)}</p>${cosas.length ? `<ul>${cosas.map(filaAgenda).join('')}</ul>` : '<p class="vacio">Nada anotado para este día.</p>'}`;
  function panelSemana() {
    const h = hoyIso(), dias = Array.from({ length: 7 }, (_, i) => AGENDA.mas(h, i)), cosas = dias.map(f => AGENDA.delDia(D, f)), total = cosas.reduce((s, x) => s + x.length, 0); if (!total) return '';
    if (!dias.includes(agDia)) agDia = dias[Math.max(0, cosas.findIndex(x => x.length))]; const k = dias.indexOf(agDia);
    return `<section class="tarjeta agenda" id="agenda"><h2>Próximos 7 días <span>${total} ${total === 1 ? 'cosa' : 'cosas'}</span></h2>
      <div class="ag-dias" role="tablist" aria-label="Elige un día" style="--i:${k}"><span class="ag-marca" aria-hidden="true"></span>${dias.map((f, i) => `<button role="tab" id="ag-d${i}" aria-controls="ag-lista" aria-selected="${i === k}" tabindex="${i === k ? 0 : -1}" data-dia="${f}"><small>${i ? DIAS_C[deIso(f).getDay()] : 'hoy'}</small><b>${deIso(f).getDate()}</b><span class="sr-only">, ${cosas[i].length} ${cosas[i].length === 1 ? 'cosa' : 'cosas'}</span><span class="ag-pts" aria-hidden="true">${cosas[i].slice(0, 4).map(x => `<i class="${x.tipo === 'examen' ? 'ex' : ''}"></i>`).join('')}</span></button>`).join('')}</div>
      <div class="ag-lista" id="ag-lista" role="tabpanel" aria-labelledby="ag-d${k}">${listaAgenda(agDia, cosas[k])}</div></section>`;
  }
  function conectarSemana() {
    const s = $('#agenda'); if (!s) return; const bs = $$('[data-dia]', s), lista = $('#ag-lista', s);
    const elegir = b => {
      if (b.dataset.dia === agDia) return; const de = bs.findIndex(x => x.dataset.dia === agDia), a = bs.indexOf(b), lado = a > de ? 1 : -1; agDia = b.dataset.dia; vibra(5);
      bs.forEach(x => { const on = x === b; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; }); $('.ag-dias', s).style.setProperty('--i', a);
      lista.innerHTML = listaAgenda(agDia, AGENDA.delDia(D, agDia)); lista.setAttribute('aria-labelledby', b.id);
      if (!menosMov) lista.animate([{ opacity: 0, transform: `translateX(${22 * lado}px)`, clipPath: lado > 0 ? 'inset(0 0 0 30%)' : 'inset(0 30% 0 0)' }, { opacity: 1, transform: 'none', clipPath: 'inset(0)' }], { duration: 260, easing: 'cubic-bezier(.2,.9,.2,1)' });
    };
    $('.ag-dias', s).onclick = e => { const b = e.target.closest('[data-dia]'); if (b) elegir(b); };
    $('.ag-dias', s).onkeydown = e => { const i = bs.indexOf(document.activeElement), n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: 6 }[e.key]; if (i < 0 || n == null || !bs[n]) return; e.preventDefault(); bs[n].focus(); elegir(bs[n]); };
  }

  // acomodar: subir, bajar o esconder; cada cambio se guarda y la lista se desliza a su nuevo lugar
  function hojaPaneles() {
    const filas = g => { const ids = enOrden(PANELES[g].map(x => x[0])), nombre = new Map(PANELES[g]);
      return ids.map((id, i) => `<li data-id="${id}" class="${visible(id) ? '' : 'oculto'}"><button class="interruptor" data-ver="${id}" role="switch" aria-checked="${visible(id)}" aria-label="Mostrar ${nombre.get(id)}"></button><span>${nombre.get(id)}</span>
        <button class="icono-btn" data-mueve="-1" ${i ? '' : 'disabled'} aria-label="Subir ${nombre.get(id)}">${ICO.arriba}</button><button class="icono-btn" data-mueve="1" ${i < ids.length - 1 ? '' : 'disabled'} aria-label="Bajar ${nombre.get(id)}">${ICO.abajo}</button></li>`).join(''); };
    abrirHoja(`<h3>Acomodar Hoy</h3><p class="tenue">Sube lo que más usas y esconde lo que no. Un panel sin nada que mostrar no sale aunque esté prendido.</p>
      <h4 class="sub-r">Cuadros</h4><ul class="paneles" data-g="cuadros">${filas('cuadros')}</ul><h4 class="sub-r">Listas</h4><ul class="paneles" data-g="listas">${filas('listas')}</ul>
      <div class="acciones"><button class="btn" data-cerrar>Listo</button><button class="btn sec" id="pa-fabrica">Como venía</button></div>`, c => {
      const redibujar = ul => { const antes = new Map($$('li', ul).map(li => [li.dataset.id, li.getBoundingClientRect().top])); ul.innerHTML = filas(ul.dataset.g); if (menosMov) return;
        $$('li', ul).forEach(li => { const dy = antes.get(li.dataset.id) - li.getBoundingClientRect().top; if (Math.abs(dy) > 1) li.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.9,.2,1)' }); }); };
      const guardarPaneles = () => { guardar(); vibra(6); if (seccion === 'hoy') refrescar(); };
      $$('.paneles', c).forEach(ul => ul.onclick = e => {
        const b = e.target.closest('button'), li = b && b.closest('li'); if (!li) return; const p = D.ajustes.paneles, id = li.dataset.id;
        if (b.dataset.ver) { p.ocultos = visible(id) ? [...p.ocultos, id] : p.ocultos.filter(x => x !== id); b.setAttribute('aria-checked', String(visible(id))); li.classList.toggle('oculto', !visible(id)); return guardarPaneles(); }
        const ids = $$('li', ul).map(x => x.dataset.id), i = ids.indexOf(id), j = i + Number(b.dataset.mueve); if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]];
        p.orden = ul.dataset.g === 'cuadros' ? [...ids, ...enOrden(PANELES.listas.map(x => x[0]))] : [...enOrden(PANELES.cuadros.map(x => x[0])), ...ids];
        redibujar(ul); guardarPaneles(); // el foco se queda en la misma flecha del mismo panel (o en la otra, si ya llegó a la orilla)
        const l = $(`li[data-id="${id}"]`, ul), f = $(`[data-mueve="${b.dataset.mueve}"]`, l); (f.disabled ? $(`[data-mueve="${-b.dataset.mueve}"]`, l) : f).focus({ preventScroll: true });
      });
      $('#pa-fabrica', c).onclick = () => { D.ajustes.paneles = { orden: [], ocultos: [] }; $$('.paneles', c).forEach(redibujar); guardarPaneles(); };
    });
  }
