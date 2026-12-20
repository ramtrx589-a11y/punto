  // ---------- BUSCAR EN TODO PUNTO ----------
  // Tareas, pendientes, movimientos, cumpleaños, clases y calificaciones en una sola búsqueda; al tocar un resultado se abre.
  function hojaBuscarTodo() {
    const grupos = [
      ['Tareas', D.tareas.map(t => ({ t: [t.materia, t.texto, t.tipo, cuando(t.fecha)], txt: `${t.materia}: ${t.texto}`, sub: `${t.hecha ? 'Entregada' : t.tipo === 'examen' ? 'Examen' : 'Tarea'} · ${cuando(t.fecha)}`, abrir: () => hojaTarea(t) }))],
      ['Pendientes', D.pendientes.map(x => ({ t: [x.texto], txt: x.texto, sub: x.hecha ? 'Hecho' : x.fecha ? cuando(x.fecha) : 'Sin fecha', abrir: () => hojaPend(x) }))],
      ['Movimientos', D.movs.map(m => ({ t: [tituloMov(m), m.nota, m.categoria, m.cuenta && nombreCuenta(m.cuenta), String(m.monto), pesosReal(m.monto), MESES[deIso(m.fecha).getMonth()]], txt: tituloMov(m), sub: `${pesos(m.monto)} · ${cuando(m.fecha)}`, abrir: () => abrirMovimiento(m.id), orden: m.fecha }))],
      ['Cumpleaños', D.personas.map(p => ({ t: [p.nombre, p.relacion, p.ideas, MESES[p.mes - 1]], txt: p.nombre, sub: `${p.dia} de ${MESES[p.mes - 1]}${p.relacion ? ` · ${p.relacion}` : ''}`, abrir: () => hojaPersona(p) }))],
      ['Clases', D.horario.map(c => ({ t: [c.materia, c.salon, DIAS_L[c.dia]], txt: c.materia, sub: `${DIAS_L[c.dia]} ${horaCorta(c.ini)}–${horaCorta(c.fin)}${c.salon ? ` · ${c.salon}` : ''}`, abrir: () => hojaClase(c) }))],
      ['Calificaciones', D.calificaciones.map(x => ({ t: [x.materia, x.nombre, String(x.valor)], txt: `${x.materia}${x.nombre ? `: ${x.nombre}` : ''}`, sub: `${fmtCalif(x.valor)}${x.fecha ? ` · ${cuando(x.fecha)}` : ''}`, abrir: () => hojaCalif(x) }))],
    ].map(([nombre, items]) => [nombre, items.map(i => ({ ...i, t: sinAcentos(i.t.filter(Boolean).join(' ')) }))]);
    abrirHoja(`<h3>Buscar en Punto</h3><input class="campo" id="bt-texto" type="search" placeholder="Tarea, gasto, persona, materia…" autocomplete="off" aria-label="Buscar en Punto">
      <p class="tenue" id="bt-resumen" role="status" style="margin:12px 0 4px">Busca en tareas, pendientes, dinero, cumpleaños, horario y calificaciones.</p><div id="bt-lista"></div>`, c => {
      let tb = 0, abiertos = [];
      const buscar = () => {
        const q = sinAcentos($('#bt-texto', c).value.trim()), lista = $('#bt-lista', c);
        if (!q) { lista.innerHTML = ''; $('#bt-resumen', c).textContent = 'Busca en tareas, pendientes, dinero, cumpleaños, horario y calificaciones.'; return; }
        const pal = q.split(/\s+/); abiertos = []; let total = 0;
        lista.innerHTML = grupos.map(([nombre, items]) => {
          const r = items.filter(i => pal.every(w => i.t.includes(w))).sort((a, b) => cmp(b.orden || '', a.orden || '')); total += r.length; if (!r.length) return '';
          return `<p class="grupo-t">${nombre} · ${r.length}</p>${r.slice(0, 6).map(i => { abiertos.push(i.abrir); return `<button class="res-b" data-i="${abiertos.length - 1}"><b>${esc(i.txt)}</b><small>${esc(i.sub)}</small></button>`; }).join('')}`;
        }).join('');
        $('#bt-resumen', c).textContent = total ? `${total} ${total === 1 ? 'resultado' : 'resultados'}` : 'No encontré nada con eso.';
      };
      $('#bt-texto', c).oninput = () => { clearTimeout(tb); tb = setTimeout(buscar, 120); };
      $('#bt-lista', c).onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; const f = abiertos[Number(b.dataset.i)]; cerrarHoja(); setTimeout(f, 340); };
      setTimeout(() => { const i = $('#bt-texto', c); if (i && hojaAbierta) i.focus(); }, 420);
    });
  }
