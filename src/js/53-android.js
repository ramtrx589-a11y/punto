  // ---------- PUNTO COMO APP DE ANDROID ----------
  // La app de Android (carpeta android/) abre esta misma página y le presta lo que un navegador no puede: el widget, las alarmas a una hora
  // exacta, la huella y guardar archivos. Todo pasa por "PuntoAndroid". En Chrome no existe, así que nada de este archivo se activa.
  const NATIVO = window.PuntoAndroid || null;
  const abrirFuera = url => { if (NATIVO) NATIVO.abrir(url); else window.open(url, '_blank', 'noopener'); };

  // ---------- lo que saben el widget y las alarmas ----------
  // Renglones con sus partes separadas por tabulador. Nunca lleva cantidades de dinero.
  //   V versión · O minutos antes de clase, 1 si dice de qué se trata · C clase · D qué hay ese día · A alarma con su hora (al final: de quién es y qué dice su botón)
  //   R lo que queda de un renglón A o D si ya contestaste "Ya la entregué" en un aviso y todavía no abres Punto. Una app vieja no conoce estos dos agregados y los brinca.
  const ALARMAS = { activo: false, clase: 10, manana: '07:00', noche: '20:00' }, DIAS_PLAN = 30;
  const alarmas = () => ({ ...ALARMAS, ...D.alarmas });
  const celda = x => String(x ?? '').replace(/\\/g, '/').replace(/[\t\r]/g, ' ').replace(/\n/g, '\\n').trim();
  const QUEDA = 3, BOTON = { tarea: 'Ya la entregué', examen: 'Ya lo hice', pendiente: 'Ya lo hice' }; // QUEDA: con cuántas cosas a la vez se preparan todas las combinaciones
  const diaAndroid = (d, f, dice) => { const c = AGENDA.delDia(d, f).filter(x => ['examen', 'tarea', 'pendiente', 'cumple'].includes(x.tipo)); return !c.length ? '' : dice ? `${c[0].corto}${c.length > 1 ? ` y ${c.length - 1} más` : ''}` : c.length === 1 ? 'tienes una cosa' : `tienes ${c.length} cosas`; };
  // las cosas que se pueden terminar desde un aviso: las que tienen una alarma por sonar o que sonó hace poco
  const conBoton = ahora => [...D.tareas.map(t => ['t', t]), ...D.pendientes.map(x => ['p', x])].filter(([, x]) => !x.hecha && x.alarma && ahora - new Date(x.alarma) < 2 * 864e5).map(([k, x]) => `${k}:${x.id}`);
  function grupos(l) { if (l.length > QUEDA) return [...l.map(x => [x]), l]; const r = []; for (let n = 1; n < 1 << l.length; n++) r.push(l.filter((_, i) => n >> i & 1)); return r; }
  function planAndroid(ahora = new Date()) {
    const al = alarmas(), dice = D.ajustes.avisos.detalle !== false, l = [['V', 1], ['O', al.activo ? al.clase : 0, dice ? 1 : 0]], hoy = iso(ahora), local = d => `${iso(d)}T${[d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':')}`;
    const quedan = grupos(conBoton(ahora)).map(g => [g.join(','), { ...D, tareas: D.tareas.map(t => (g.includes(`t:${t.id}`) ? { ...t, hecha: true } : t)), pendientes: D.pendientes.map(x => (g.includes(`p:${x.id}`) ? { ...x, hecha: true } : x)) }]);
    for (const c of D.horario) l.push(['C', c.dia, c.ini, c.fin, c.materia, c.salon]);
    for (let i = 0; i < DIAS_PLAN; i++) {
      const f = AGENDA.mas(hoy, i), t = diaAndroid(D, f, dice); if (!t) continue; l.push(['D', f, t]);
      for (const [g, d] of quedan) { const q = diaAndroid(d, f, dice); if (q !== t) l.push(['R', f, g, q]); }
    }
    if (al.activo) for (let i = 0; i < DIAS_PLAN; i++) for (const h of [al.manana, al.noche]) {
      if (!h) continue; const f = AGENDA.mas(hoy, i), d = new Date(`${f}T${h}:00`); if (d <= ahora) continue;
      const r = AGENDA.resumen(D, d); if (!r) continue; l.push(['A', local(d), 'resumen', r.titulo, r.cuerpo, 'hoy']);
      if (i < 7) for (const [g, x] of quedan) { const q = AGENDA.resumen(x, d) || { titulo: '', cuerpo: '' }; if (q.titulo !== r.titulo || q.cuerpo !== r.cuerpo) l.push(['R', local(d), g, q.titulo, q.cuerpo]); }
    }
    const suelta = (x, de, titulo, cuerpo, a) => { if (x.hecha || !x.alarma || new Date(x.alarma) <= ahora) return; l.push(['A', `${x.alarma}:00`, 'alarma', dice ? titulo : 'Tienes una alarma de Punto', dice ? cuerpo : 'Toca para verla.', a, `${de === 'pendiente' ? 'p' : 't'}:${x.id}`, BOTON[de]]); };
    D.tareas.forEach(t => suelta(t, t.tipo === 'examen' ? 'examen' : 'tarea', `${t.tipo === 'examen' ? 'Examen de ' : ''}${t.materia}`, `${t.texto}\nPara ${cuando(t.fecha).toLowerCase()}`, 'tareas')); D.pendientes.forEach(x => suelta(x, 'pendiente', x.texto, x.fecha ? `Para ${cuando(x.fecha).toLowerCase()}` : 'Pendiente', 'personal'));
    const tm = D.ajustes.temporizador; if (al.activo && tm && !tm.pausa && tm.fin > +ahora) l.push(['A', local(new Date(tm.fin)), 'estudio', tm.descanso ? 'Se acabó el descanso' : 'Terminaste tu rato de estudio', tm.descanso ? '¿Le seguimos?' : `${tm.min} min${tm.materia && dice ? ` de ${tm.materia}` : ''}`, 'hoy']);
    return l.map(r => r.map(celda).join('\t')).join('\n');
  }
  let tPlan = 0, planDado = '';
  function darPlan() { clearTimeout(tPlan); if (!NATIVO) return; const p = planAndroid(); NATIVO.privado(!!D.ajustes.pin); if (p === planDado) return; planDado = p; NATIVO.plan(p); }
  const planPronto = () => { if (!NATIVO) return; NATIVO.privado(!!D.ajustes.pin); clearTimeout(tPlan); tPlan = setTimeout(darPlan, 500); };

  // ---------- lo que contestaste en un aviso sin abrir Punto ----------
  // Android no toca tus datos: deja el recado y aquí se aplica, la próxima vez que Punto está abierto (aunque siga el candado; lo que cambió se dice ya que entras).
  //   hecha · de quién es · qué día      luego · de quién es · a qué hora te lo recuerda otra vez
  let datosListos = false;
  const deQuien = id => (id[1] !== ':' ? null : (id[0] === 't' ? D.tareas : id[0] === 'p' ? D.pendientes : []).find(x => x.id === id.slice(2)) || null);
  function revisarRecados() {
    if (!NATIVO || !NATIVO.recados || !datosListos || document.hidden) return; // si no lo estás viendo, se aplica cuando regreses: así alcanzas a leerlo y a deshacerlo
    const r = NATIVO.recados(); if (!r) return; const hechas = []; let cambio = false;
    for (const renglon of r.split('\n')) {
      const [que, id = '', v = ''] = renglon.split('\t'), x = deQuien(id); if (!x || x.hecha) continue;
      if (que === 'hecha') { x.hecha = true; x.hechaEn = fechaOk(v) || hoyIso(); hechas.push(x); cambio = true; }
      else if (que === 'luego' && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v) && new Date(v) > new Date()) { x.alarma = v; cambio = true; }
    }
    if (cambio) { guardar(); darPlan(); } NATIVO.recadosYa(r); if (!cambio) return; // primero se guarda y se pasa el plan; hasta entonces Android suelta el recado
    if (!arrancada || bloqueada) { if (hechas.length) enEspera.push(['contestaste', hechas]); return; }
    if (!editando()) refrescar(); if (hechas.length) ALLEGAR.contestaste(hechas);
  }
  function dijiste(l) {
    const x = l[0], n = l.length; aviso(n > 1 ? `Anoté ${n} cosas que terminaste desde los avisos.` : x.materia ? `${x.materia}: ${x.tipo === 'examen' ? 'anotado como hecho' : 'anotada como entregada'}.` : `“${x.texto.slice(0, 40)}${x.texto.length > 40 ? '…' : ''}”: hecho.`,
      { texto: 'Deshacer', accion: () => { l.forEach(t => { t.hecha = false; t.hechaEn = null; }); guardar(); refrescar(); } });
  }

  // ---------- archivos ----------
  const aBase64 = b => new Promise((ok, mal) => { const l = new FileReader(); l.onload = () => ok(l.result.slice(l.result.indexOf(',') + 1)); l.onerror = () => mal(l.error); l.readAsDataURL(b); });
  const TROZO = 393216; // un respaldo con fotos pesa mucho: se pasa por pedazos
  // guardar: además de compartirlo, deja una copia en Descargas (los respaldos)
  // Android arma un archivo a la vez: si el respaldo automático va a la mitad, el que pediste espera su turno
  let turnoArchivo = Promise.resolve();
  const archivoAndroid = (nombre, blob, guardar) => enTurno(() => pasarArchivo(nombre, blob, () => NATIVO.archivoListo(!!guardar)));
  const enTurno = f => { const p = turnoArchivo.then(f); turnoArchivo = p.catch(() => {}); return p; };
  async function pasarArchivo(nombre, blob, listo) {
    let mal = NATIVO.archivoNuevo(nombre, blob.type); for (let i = 0; !mal && i < blob.size; i += TROZO) mal = NATIVO.archivoParte(await aBase64(blob.slice(i, i + TROZO)));
    if (!mal) mal = listo(); if (mal) throw new Error(mal);
  }
  // un respaldo que le compartiste a Punto desde otra app
  function recibirArchivo() {
    const partes = []; let p = ''; while ((p = NATIVO.entradaParte())) partes.push(Uint8Array.from(atob(p), c => c.charCodeAt(0)));
    if (partes.length) leerRespaldo(new Blob(partes)); else error('No se pudo leer ese archivo.');
  }

  // ---------- respuestas de Android ----------
  const espera = {};
  const pedirAndroid = (que, f) => new Promise(ok => { if (espera[que]) espera[que](''); espera[que] = ok; f(); });
  const permisoAndroid = async () => NATIVO.permisoAvisos() || (await pedirAndroid('avisos', () => NATIVO.pedirAvisos())) === 'si';
  // lo que llega de fuera: tocar un aviso o el widget, un atajo del ícono, un texto o un archivo compartido. Si Punto está bloqueado, espera a que pongas el PIN.
  const enEspera = [], ALLEGAR = { ver: a => verAndroid(a), nuevo: q => nuevo(q), texto: t => recibirCompartido(t), archivo: () => recibirArchivo(), contestaste: l => dijiste(l) };
  if (NATIVO) window.PuntoNativo = (que, dato = '') => {
    if (espera[que]) { const f = espera[que]; delete espera[que]; return f(dato); }
    if (que === 'recados') return revisarRecados(); if (!ALLEGAR[que] || que === 'contestaste') return; if (arrancada && !bloqueada) ALLEGAR[que](dato); else enEspera.push([que, dato]);
  };
  function verAndroid(a) { if (['personal', 'horario'].includes(a)) { tLista = a; a = 'tareas'; } else if (a === 'tareas') tLista = 'prepa'; if (!VISTAS[a]) return; cerrarHoja(); if (enfoqueAbierto && a !== 'hoy') cerrarEnfoque(); ir(a, seccion !== a); }
  function revisarEspera() { const l = enEspera.splice(0); if (l.length) setTimeout(() => l.forEach(([q, d]) => ALLEGAR[q](d)), 300); }

  // ---------- Ajustes ----------
  const HORAS_AL = { manana: ['Lo de hoy, en la mañana', 'Tus entregas, exámenes y cumpleaños del día'], noche: ['Lo de mañana, en la noche', 'Para que te dé tiempo de prepararlo'] };
  function tarjetaAlarmas() {
    const p = D.ajustes.avisos, al = alarmas(), sw = (id, t, s) => `<div class="ajuste"><div>${t}${s ? `<small>${s}</small>` : ''}</div><button class="interruptor" data-aviso="${id}" role="switch" aria-checked="${p[id]}" aria-label="${t}"></button></div>`;
    return `<section class="tarjeta" id="avisos"><h2>Avisos y alarmas</h2>
      <div class="ajuste"><div>Avisarme a la hora exacta<small id="av-estado" role="status">${al.activo ? 'Activado' : 'Clases, entregas y cuando acaba tu rato de estudio'}</small></div><button class="interruptor" id="al-activo" role="switch" aria-checked="${al.activo}" aria-label="Avisarme a la hora exacta"></button></div>
      ${al.activo ? `<div class="ajuste ajuste-col"><div>Antes de cada clase<small>${D.horario.length ? 'Con el salón, para que llegues a tiempo' : 'Primero agrega tu horario en Tareas'}</small></div>
          <div class="alterna segmento" id="al-clase">${[[0, 'No'], [5, '5 min'], [10, '10 min'], [15, '15 min'], [30, '30 min']].map(([v, t]) => `<button data-v="${v}" class="${al.clase === v ? 'sel' : ''}" aria-pressed="${al.clase === v}">${t}</button>`).join('')}</div></div>
        ${Object.entries(HORAS_AL).map(([k, [t, s]]) => `<div class="ajuste"><div>${t}<small>${s}</small></div><button class="interruptor" data-hora="${k}" role="switch" aria-checked="${!!al[k]}" aria-label="${t}"></button></div>${al[k] ? `<input class="campo al-hora" type="time" data-cual="${k}" value="${al[k]}" aria-label="Hora: ${t}">` : ''}`).join('')}
        ${sw('examenes', 'Exámenes')}${sw('tareas', 'Tareas y pendientes')}${sw('dinero', 'Pagos, cobros y gastos fijos', 'Nunca se muestran cantidades')}${sw('cumples', 'Cumpleaños')}` : ''}
      ${sw('detalle', 'Decir de qué se trata', p.detalle ? 'Se puede leer en los avisos y en el widget' : 'Los avisos y el widget solo dicen cuántas cosas tienes')}
      ${al.activo ? '<div class="acciones" style="margin-top:12px"><button class="btn sec" id="al-probar">Ver un aviso de prueba</button></div>' : ''}
      <p class="tenue" style="font-size:14px;margin:10px 0 0">También puedes ponerle su propia alarma a una tarea o a un pendiente: abre sus opciones (⋯).${NATIVO.recados ? ' En ese aviso puedes marcarla como hecha o pedir que te la recuerde en 1 hora.' : ''}</p></section>
      <section class="tarjeta"><h2>Tu pantalla de inicio</h2><div class="ajuste"><div>Widget de Punto<small>La Tierra a esta hora, tu próxima clase y lo que sigue</small></div><button class="btn-chico" id="al-widget">Poner</button></div></section>`;
  }
  function cambiarAlarmas(k, v) { D.alarmas = { ...alarmas(), [k]: v }; guardar(); }
  function conectarAlarmas() {
    const p = D.ajustes.avisos;
    $('#al-activo').onclick = async e => {
      const b = e.currentTarget; vibra(10); if (alarmas().activo) { cambiarAlarmas('activo', false); refrescar(); return aviso('Avisos apagados.'); }
      b.disabled = true; const si = await permisoAndroid(); b.disabled = false; if (!si) return error('Sin tu permiso no puedo avisarte. Actívalo en Ajustes de tu celular, en Notificaciones de Punto.');
      if (D.ajustes.pin && !D.alarmas) p.detalle = false; // con PIN, la pantalla bloqueada no debe contar tus cosas (lo puedes cambiar)
      cambiarAlarmas('activo', true); aviso('Avisos activados.'); if (seccion === 'ajustes') refrescar();
    };
    const cl = $('#al-clase'); if (cl) cl.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; vibra(6); cambiarAlarmas('clase', Number(b.dataset.v)); refrescar(); };
    $$('[data-hora]').forEach(b => b.onclick = () => { const k = b.dataset.hora; vibra(6); cambiarAlarmas(k, alarmas()[k] ? null : ALARMAS[k]); refrescar(); });
    $$('.al-hora').forEach(i => i.onchange = () => { if (!i.value) { i.value = alarmas()[i.dataset.cual]; return; } cambiarAlarmas(i.dataset.cual, i.value); aviso(`Listo, a las ${horaCorta(i.value)}.`); });
    $$('[data-aviso]').forEach(b => b.onclick = () => { const k = b.dataset.aviso; p[k] = !p[k]; guardar(); vibra(6); b.setAttribute('aria-checked', String(p[k])); if (k === 'detalle') refrescar(); });
    if ($('#al-probar')) $('#al-probar').onclick = () => { vibra(8); darPlan(); if (NATIVO.probarAviso()) aviso('Listo, mira tus notificaciones.'); else error('Los avisos de Punto están bloqueados en tu celular.'); };
    $('#al-widget').onclick = () => { vibra(8); darPlan(); if (!NATIVO.ponerWidget()) aviso('Deja presionada tu pantalla de inicio, toca Widgets y busca Punto.'); };
  }

  // ---------- la alarma de una tarea o de un pendiente ----------
  const alarmaViva = x => !!(NATIVO && x.alarma && !x.hecha && new Date(x.alarma) > new Date());
  const txtAlarma = x => { if (!alarmaViva(x)) return ''; const [f, h] = x.alarma.split('T'); return `<span class="al-marca">Alarma ${f === x.fecha || f === hoyIso() ? '' : `${cuando(f).toLowerCase()} `}a las ${horaCorta(h)}</span>`; };
  function campoAlarma(x) {
    if (!NATIVO) return ''; const v = alarmaViva(x) ? x.alarma : '';
    return `<span class="etq" id="al-q">Alarma (opcional)</span><div class="pastillas desliza" id="al-rapidas"></div><div class="al-fila"><input class="campo" type="datetime-local" id="al-cuando" aria-labelledby="al-q" value="${v}"><button class="btn-chico" id="al-quitar" ${v ? '' : 'hidden'}>Quitar</button></div>`;
  }
  // devuelve cómo leer lo que se eligió; fecha() es la que está escrita en la hoja en ese momento
  function conectarAlarma(c, fecha) {
    if (!NATIVO) return; const i = $('#al-cuando', c), q = $('#al-quitar', c), r = $('#al-rapidas', c), ver = () => { q.hidden = !i.value; $$('button', r).forEach(b => { b.classList.toggle('sel', b.dataset.v === i.value); b.setAttribute('aria-pressed', b.dataset.v === i.value); }); };
    const pintar = () => {
      const f = fecha(), h = new Date(), una = new Date(+h + 36e5), l = [[`${iso(una)}T${String(una.getHours()).padStart(2, '0')}:${String(una.getMinutes()).padStart(2, '0')}`, 'En 1 hora']];
      if (f) l.push([`${AGENDA.mas(f, -1)}T18:00`, 'Un día antes, 18:00'], [`${f}T07:00`, 'Ese día, 7:00']); else l.push([`${hoyIso()}T20:00`, 'Hoy, 20:00'], [`${AGENDA.mas(hoyIso(), 1)}T09:00`, 'Mañana, 9:00']);
      r.innerHTML = l.filter(([v]) => new Date(v) > h).map(([v, t]) => `<button class="pastilla" data-v="${v}">${t}</button>`).join(''); ver();
    };
    r.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; vibra(5); i.value = b.dataset.v; ver(); }; i.oninput = ver; q.onclick = () => { i.value = ''; ver(); }; pintar(); return pintar;
  }
  // false: la hora ya pasó (y se queda la hoja abierta)
  function ponerAlarma(c, x) {
    if (!NATIVO) return true; const v = $('#al-cuando', c).value.slice(0, 16); if (v === (x.alarma || '')) return true;
    if (!v) { delete x.alarma; return true; } if (new Date(v) <= new Date()) { error('Esa hora ya pasó. Elige otra para la alarma.'); return false; }
    x.alarma = v; permisoAndroid().then(si => { if (!si) error('La alarma quedó anotada, pero no puede sonar: permite las notificaciones de Punto en Ajustes de tu celular.'); }); return true;
  }

  // ---------- la primera vez: traer lo que ya tienes en Chrome ----------
  const bienvenidaAndroid = () => (NATIVO && !D.t ? `<section class="tarjeta" id="bienvenida"><h2>Trae tus cosas</h2><p style="margin:0 0 6px">Esta app empieza en blanco. Para pasar lo que ya tienes en el Punto de Chrome:</p>
    <ol class="al-pasos"><li>Abre tu Punto de siempre, el de Chrome.</li><li>En Ajustes, toca Guardar respaldo. Si te pregunta, elige Con fotos.</li><li>Regresa aquí y elige ese archivo. Casi siempre queda en Descargas.</li></ol>
    ${puedeSolo() ? '<p style="margin:0 0 12px">¿Ya usabas esta app? Tu último respaldo automático está en Descargas, en la carpeta Punto.</p>' : ''}
    <div class="acciones"><label class="btn" style="text-align:center;cursor:pointer" tabindex="0">Elegir el respaldo<input type="file" id="bien-archivo" accept="application/json,.json" hidden></label></div>
    <p class="tenue" style="font-size:14px;margin:10px 0 0">Lo de Chrome no se borra. Si vas a empezar de cero, solo anota algo y esto desaparece.</p></section>` : '');

  if (NATIVO) {
    document.addEventListener('visibilitychange', () => { if (document.hidden) darPlan(); else { revisarRecados(); respaldoSolo(); } });
    NATIVO.franja(0, 0, 0); // la franja de la hora, arriba: negra, porque todos los cielos empiezan en negro
  }
