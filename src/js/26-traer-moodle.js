  // ---------- TRAER ENTREGAS DE MOODLE ----------
  // Moodle exporta su calendario en un archivo .ics. Aquí se lee en el celular (no se manda a ningún lado), se enseña qué trae
  // y tú decides qué entra. Cada tarea guarda el identificador de Moodle para no repetirla la próxima vez.
  const PASADO_MAX = 4e6;
  function leerIcs(t) {
    if (!/BEGIN:VCALENDAR/i.test(t.slice(0, 2000))) throw new Error('formato');
    const ev = []; let e = null;
    for (const l of t.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n')) { // las líneas largas vienen partidas y siguen con un espacio
      if (/^BEGIN:VEVENT\s*$/i.test(l)) { e = {}; continue; }
      if (/^END:VEVENT\s*$/i.test(l)) { if (e) ev.push(e); e = null; continue; }
      if (!e) continue;
      const m = l.match(/^([A-Za-z-]+)((?:;[^:;=]+=(?:"[^"]*"|[^:;]*))*):(.*)$/); if (!m) continue;
      const k = m[1].toUpperCase(); if (!(k in e)) e[k] = m[3].replace(/\\([nN,;\\])/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c)).trim();
    }
    return ev;
  }
  // día de entrega en la hora del celular. Lo que vence a las 0:00 se entrega, en la práctica, la noche anterior.
  function diaIcs(s) {
    const m = String(s || '').match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/); if (!m) return null;
    const [a, me, d, h, mi] = [m[1], m[2], m[3], m[4] || 0, m[5] || 0].map(Number);
    let f = m[7] ? new Date(Date.UTC(a, me - 1, d, h, mi)) : new Date(a, me - 1, d, h, mi); if (Number.isNaN(f.getTime())) return null;
    if (m[4] == null) return { fecha: iso(f), hora: '' };
    if (!f.getHours() && !f.getMinutes()) return { fecha: iso(masDias(f, -1)), hora: 'antes de las 12 de la noche' };
    return { fecha: iso(f), hora: `a las ${f.getHours()}:${String(f.getMinutes()).padStart(2, '0')}` };
  }
  const RE_ABRE = /\b(opens?|abre|se abre|apertura|comienza|inicia|disponible desde)\b/i, RE_EXAMEN = /\b(ex[aá]men(es)?|quiz|cuestionario|parcial|test|evaluaci[oó]n|closes)\b/i;
  const limpiarTitulo = s => s.replace(/\s+(is due|closes|opens|should be completed|est[aá] (pendiente|en fecha de entrega)|vence|se vence|cierra|se cierra|abre|se abre)\.?$/i, '').replace(/^(vencimiento de|fecha de entrega de|cierra|vence)\s*:?\s+/i, '').trim() || s;
  // materia que más se parece al nombre corto del curso (MAT3-2026B → Matemáticas)
  function materiaParecida(curso) {
    if (D.moodle.cursos[curso] && D.ajustes.materias.includes(D.moodle.cursos[curso])) return D.moodle.cursos[curso];
    const c = sinAcentos(curso).replace(/[^a-z]+/g, ' ').trim().split(' ').filter(w => w.length >= 3); let mejor = null, pts = 0;
    for (const m of D.ajustes.materias) for (const p of sinAcentos(m).split(/\s+/)) for (const w of c) { let i = 0; while (i < w.length && i < p.length && w[i] === p[i]) i++; if (i >= 3 && i > pts && (i === w.length || i === p.length || i >= 5)) { pts = i; mejor = m; } }
    return mejor;
  }
  function revisarIcs(t) {
    const hoy = hoyIso(), porUid = new Map(D.tareas.filter(x => x.moodle).map(x => [x.moodle, x])), vistos = new Set(D.moodle.vistos), usados = new Set();
    const r = { filas: [], pasadas: 0, iguales: 0, total: 0 };
    for (const e of leerIcs(t)) {
      const d = diaIcs(e.DTSTART), titulo = (e.SUMMARY || '').replace(/\s+/g, ' ').trim(); if (!d || !titulo) continue;
      const curso = (e.CATEGORIES || '').slice(0, 120), uidM = (e.UID || `${titulo}|${curso}`).slice(0, 160); if (usados.has(uidM)) continue; usados.add(uidM); r.total++;
      const ya = porUid.get(uidM), texto = limpiarTitulo(titulo).slice(0, 300);
      if (ya) { if (!ya.hecha && ya.fecha !== d.fecha && d.fecha >= hoy) r.filas.push({ uidM, texto: ya.texto, curso, ...d, tipo: ya.tipo, cambia: ya, si: true, nota: `Cambió de fecha: era ${cuando(ya.fecha)}` }); else r.iguales++; continue; }
      if (d.fecha < hoy) { r.pasadas++; continue; }
      const abre = RE_ABRE.test(titulo), visto = vistos.has(uidM), parecida = D.tareas.some(x => x.fecha === d.fecha && sinAcentos(x.texto).trim() === sinAcentos(texto));
      r.filas.push({ uidM, texto, curso, ...d, tipo: RE_EXAMEN.test(titulo) ? 'examen' : 'tarea', si: !abre && !visto && !parecida, nota: parecida ? 'Ya la tienes anotada' : visto ? 'Ya la habías visto y no está en tus tareas' : abre ? 'Parece que solo avisa cuándo abre' : '' });
    }
    r.filas.sort((a, b) => cmp(a.curso, b.curso) || cmp(a.fecha, b.fecha)); return r;
  }
  const ligaExportar = () => { try { const u = new URL(D.ajustes.moodle); const base = u.pathname.replace(/\/(my|login|course|mod|user|calendar|index\.php)(\/.*)?$/, '/').replace(/[^/]*\.[^/]*$/, ''); return `${u.origin}${base.endsWith('/') ? base : `${base}/`}calendar/export.php`; } catch (e) { return null; } };
  function hojaTraer() {
    const liga = ligaExportar();
    abrirHoja(`<h3>Traer entregas de Moodle</h3><ol class="pasos">
        <li>Abre la página para exportar tu calendario. Si te pide entrar, entra con tu cuenta.${liga ? `<br><a class="btn-chico" id="tr-abrir" href="${esc(liga)}" target="_blank" rel="noopener">Abrir Moodle</a>` : ''}</li>
        <li>Elige <b>todos los eventos</b> y el periodo más largo que te deje, y toca <b>Exportar</b>. Se descarga un archivo.</li>
        <li>Regresa aquí y elige ese archivo. Antes de guardar te enseño qué trae.</li></ol>
      <div class="acciones"><label class="btn" style="text-align:center;cursor:pointer" tabindex="0" id="tr-label">Elegir archivo<input type="file" id="tr-archivo" hidden></label></div>
      <p class="tenue" style="font-size:14px;margin:12px 0 0">El archivo se lee en tu celular y no se manda a ningún lado. Punto no entra a tu cuenta de Moodle.</p>`, c => {
      $('#tr-label', c).onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#tr-archivo', c).click(); } };
      $('#tr-archivo', c).onchange = async e => {
        const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > PASADO_MAX) return error('Ese archivo es demasiado grande para ser un calendario.');
        let r; try { r = revisarIcs(await f.text()); } catch (x) { return error('Ese archivo no es un calendario de Moodle (.ics).'); }
        if (!r.filas.length) return error(!r.total ? 'El archivo no trae ninguna entrega.' : r.iguales ? 'Ya tienes todo lo que trae ese archivo.' : 'Todo lo que trae ese archivo ya pasó.');
        cerrarHoja(); setTimeout(() => hojaElegirMoodle(r), 340);
      };
    });
  }
  function hojaElegirMoodle(r) {
    const cursos = [...new Set(r.filas.map(f => f.curso))], NUEVA = '\u0000', corto = c => c.slice(0, 40), mapa = new Map(cursos.map(c => [c, materiaParecida(c) || (c && D.ajustes.materias.length ? NUEVA : D.ajustes.materias[0])]));
    abrirHoja(`<h3>Esto encontré</h3><p class="tenue" id="el-resumen" role="status"></p>
      ${cursos.map((c, k) => `<section class="curso"><label class="curso-t" for="el-m-${k}"><b>${esc(c || 'Sin curso')}</b><select class="campo selector" id="el-m-${k}" data-curso="${k}" aria-label="Materia de ${esc(c || 'los eventos sin curso')}">
          ${c ? `<option value="nueva" ${mapa.get(c) === NUEVA ? 'selected' : ''}>Nueva materia: ${esc(corto(c))}</option>` : ''}${D.ajustes.materias.map(m => `<option value="m:${esc(m)}" ${mapa.get(c) === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
        ${r.filas.map((f, i) => (f.curso !== c ? '' : `<div class="el-fila"><label><input type="checkbox" data-f="${i}" ${f.si ? 'checked' : ''}><i aria-hidden="true">${PALOMITA}</i><span>${esc(f.texto)}<small>${mayus(cuando(f.fecha))}${f.hora ? `, ${f.hora}` : ''}</small>${f.nota ? `<small class="${f.cambia ? 'rojo' : ''}">${esc(f.nota)}</small>` : ''}</span></label>
          ${f.cambia ? '' : `<button class="tipo-ev" data-tipo="${i}" aria-label="Tipo de ${esc(f.texto)}: ${f.tipo}. Tocar para cambiar">${f.tipo}</button>`}</div>`)).join('')}</section>`).join('')}
      <div class="acciones pegado"><button class="btn" id="el-ok"></button></div>`, c => {
      const contarSel = () => { const n = r.filas.filter(f => f.si).length; $('#el-ok', c).textContent = n ? `Traer ${n}` : 'No traer nada'; };
      $('#el-resumen', c).textContent = [`${r.filas.length} ${r.filas.length === 1 ? 'entrega' : 'entregas'} por revisar`, r.iguales && `${r.iguales} ya ${r.iguales === 1 ? 'la tenías' : 'las tenías'}`, r.pasadas && `${r.pasadas} ya ${r.pasadas === 1 ? 'pasó' : 'pasaron'}`].filter(Boolean).join(' · ');
      contarSel();
      c.onchange = e => { const x = e.target; if (x.dataset.f != null) { r.filas[x.dataset.f].si = x.checked; vibra(5); contarSel(); } else if (x.dataset.curso != null) mapa.set(cursos[x.dataset.curso], x.value === 'nueva' ? NUEVA : x.value.slice(2)); };
      $$('.tipo-ev', c).forEach(b => b.onclick = () => { const f = r.filas[b.dataset.tipo]; f.tipo = f.tipo === 'examen' ? 'tarea' : 'examen'; b.textContent = f.tipo; b.setAttribute('aria-label', `Tipo de ${f.texto}: ${f.tipo}. Tocar para cambiar`); vibra(5); });
      $('#el-ok', c).onclick = e => {
        const antes = { tareas: D.tareas.map(t => ({ ...t })), materias: D.ajustes.materias.slice(), moodle: JSON.parse(JSON.stringify(D.moodle)) }, elegidas = r.filas.filter(f => f.si); let nuevas = 0, cambios = 0;
        for (const f of elegidas) {
          if (f.cambia) { f.cambia.fecha = f.fecha; cambios++; continue; }
          let m = mapa.get(f.curso); if (m === NUEVA) { m = corto(f.curso); if (!D.ajustes.materias.includes(m)) D.ajustes.materias.push(m); }
          D.tareas.push({ id: uid(), materia: m, texto: f.texto, tipo: f.tipo, fecha: f.fecha, hecha: false, creada: Date.now() + nuevas, moodle: f.uidM }); nuevas++;
        }
        cursos.forEach(k => { if (k && elegidas.some(f => f.curso === k)) D.moodle.cursos[k] = mapa.get(k) === NUEVA ? corto(k) : mapa.get(k); });
        D.moodle.vistos = [...new Set([...D.moodle.vistos, ...r.filas.map(f => f.uidM)])].slice(-600);
        guardar(); vibra(12); if (elegidas.length) chispas(e.target, 20); cerrarHoja();
        const txt = [nuevas && `${nuevas} ${nuevas === 1 ? 'entrega nueva' : 'entregas nuevas'}`, cambios && `${cambios} con fecha nueva`].filter(Boolean).join(' y ');
        aviso(txt ? `Listo: ${txt}.` : 'No se trajo nada.', txt ? { texto: 'Deshacer', accion: () => { D.tareas = antes.tareas; D.ajustes.materias = antes.materias; D.moodle = antes.moodle; guardar(); refrescar(); } } : null);
        setTimeout(() => { tLista = 'prepa'; if (seccion === 'tareas') reacomodar(refrescar); else ir('tareas'); }, 340);
      };
    });
  }
