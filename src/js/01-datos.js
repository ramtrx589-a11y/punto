  // ---------- datos ----------
  const CLAVE = 'punto-datos';
  const VACIO = () => ({
    v: 1, t: 0,
    ajustes: { moodle: 'https://moodlesanjose.sems.udg.mx/', pin: null, huella: null, ultimoRespaldo: null, bloqueoMin: 1, vibrar: true, letra: 'normal', oculto: false,
      nombre: '', escala: 100, aprobatoria: 60, enfoqueMin: 25, descansoMin: 5, temporizador: null,
      avisos: { activo: false, examenes: true, tareas: true, dinero: true, cumples: true, detalle: true }, paneles: { orden: [], ocultos: [] },
      materias: ['Matemáticas', 'Ciencias', 'Química', 'Tutoría', 'Deportes', 'Tecno', 'Educación socioemocional', 'Español', 'Inglés'] },
    tareas: [], movs: [], metas: [], personas: [], deudas: [], pendientes: [], horario: [], calificaciones: [], fijos: [], estudio: [],
    presupuesto: { total: null }, limites: {}, finales: {}, moodle: { cursos: {}, vistos: [] },
    cuentas: [{ id: 'efectivo', nombre: 'Efectivo', inicial: 0 }, { id: 'bienestar', nombre: 'Tarjeta del Bienestar', inicial: 0 }, { id: 'mama', nombre: 'Con mi mamá', inicial: 0 }],
    categorias: { salida: ['Comida', 'Escuela', 'Salidas', 'Ropa', 'Celular', 'Bici', 'Regalos', 'Otros'], entrada: ['Beca', 'Trabajo', 'Páginas web', 'Regalo', 'Otros'] },
  });
  // completa lo que falte (datos de una versión anterior o un respaldo viejo)
  function normalizar(v) {
    const b = VACIO(), d = Object.assign(b, v, { ajustes: Object.assign(VACIO().ajustes, v.ajustes) });
    for (const k of ['tareas', 'movs', 'metas', 'personas', 'cuentas', 'deudas', 'pendientes', 'horario', 'calificaciones', 'fijos', 'estudio']) if (!Array.isArray(d[k])) d[k] = VACIO()[k];
    if (!d.cuentas.length) d.cuentas = VACIO().cuentas;
    d.categorias = Object.assign(VACIO().categorias, d.categorias);
    for (const k of ['salida', 'entrada']) if (!Array.isArray(d.categorias[k]) || !d.categorias[k].length) d.categorias[k] = VACIO().categorias[k];
    if (!d.ajustes.moodle) d.ajustes.moodle = VACIO().ajustes.moodle;
    if (!Array.isArray(d.ajustes.materias) || !d.ajustes.materias.length) d.ajustes.materias = VACIO().ajustes.materias;
    return limpiar(d);
  }
  // cada dato con su tipo y forma correctos: un respaldo dañado o editado a mano no puede romper la app ni meter HTML
  const FECHA = /^\d{4}-\d{2}-\d{2}$/, TIPOS = ['entrada', 'salida', 'traspaso', 'ahorro', 'retiro', 'prestar', 'prestamo', 'cobro', 'pago'];
  // prestar: le das dinero a alguien (te debe) · prestamo: alguien te da (le debes) · cobro: te paga · pago: le pagas
  const idOk = x => String(x ?? '').replace(/[^\w-]/g, '').slice(0, 40) || uid();
  const txt = (x, n) => (x == null ? '' : String(x)).slice(0, n);
  const num = x => (Number.isFinite(Number(x)) ? Number(x) : 0);
  const fechaOk = x => (typeof x === 'string' && FECHA.test(x) ? x : null);
  const MAX_FOTOS = 6; // por tarea
  function limpiar(d) {
    d.tareas = d.tareas.filter(t => t && fechaOk(t.fecha)).map(t => ({ ...t, id: idOk(t.id), materia: txt(t.materia, 60), texto: txt(t.texto, 300),
      tipo: t.tipo === 'examen' ? 'examen' : 'tarea', hecha: !!t.hecha, hechaEn: fechaOk(t.hechaEn), creada: num(t.creada), ...(t.moodle != null && { moodle: txt(t.moodle, 160) }),
      ...(t.fotos !== undefined && { fotos: (Array.isArray(t.fotos) ? t.fotos : []).filter(x => typeof x === 'string' && x).map(idOk).slice(0, MAX_FOTOS) }) }));
    d.movs = d.movs.filter(m => m && TIPOS.includes(m.tipo) && fechaOk(m.fecha) && num(m.monto) > 0).map(m => ({ ...m, id: idOk(m.id), monto: num(m.monto), cuenta: m.cuenta == null ? null : idOk(m.cuenta), ...(m.deuda != null && { deuda: idOk(m.deuda) }),
      ...(m.destino != null && { destino: idOk(m.destino) }), ...(m.meta != null && { meta: idOk(m.meta) }), ...(m.categoria != null && { categoria: txt(m.categoria, 40) }),
      nota: txt(m.nota, 120), creado: num(m.creado) }));
    d.metas = d.metas.filter(m => m && num(m.objetivo) > 0).map(m => ({ ...m, id: idOk(m.id), nombre: txt(m.nombre, 40) || 'Meta', objetivo: num(m.objetivo), fecha: fechaOk(m.fecha) }));
    const entero = (x, a, b) => Number.isInteger(Number(x)) && Number(x) >= a && Number(x) <= b;
    d.personas = d.personas.filter(p => p && entero(p.dia, 1, 31) && entero(p.mes, 1, 12)).map(p => ({ ...p, id: idOk(p.id), nombre: txt(p.nombre, 50) || 'Sin nombre',
      dia: Number(p.dia), mes: Number(p.mes), anio: entero(p.anio, 1900, 2200) ? Number(p.anio) : null, relacion: txt(p.relacion, 40), ideas: txt(p.ideas, 200) }));
    d.deudas = d.deudas.filter(x => x && num(x.monto) > 0 && (x.tipo === 'meDeben' || x.tipo === 'debo') && fechaOk(x.fecha)).map(x => ({ ...x, id: idOk(x.id), quien: txt(x.quien, 50) || 'Alguien',
      monto: num(x.monto), nota: txt(x.nota, 120), limite: fechaOk(x.limite), creada: num(x.creada) }));
    const deudasOk = new Set(d.deudas.map(x => x.id)); d.movs = d.movs.filter(m => !m.deuda || deudasOk.has(m.deuda));
    d.pendientes = d.pendientes.filter(x => x && txt(x.texto, 200).trim()).map(x => ({ ...x, id: idOk(x.id), texto: txt(x.texto, 200), fecha: fechaOk(x.fecha), hecha: !!x.hecha, hechaEn: fechaOk(x.hechaEn), creada: num(x.creada) }));
    d.cuentas = d.cuentas.filter(c => c && c.id != null).map(c => ({ ...c, id: idOk(c.id), nombre: txt(c.nombre, 30) || 'Cuenta', inicial: num(c.inicial) }));
    if (!d.cuentas.length) d.cuentas = VACIO().cuentas;
    const a = d.ajustes;
    a.materias = a.materias.map(x => txt(x, 40)).filter(Boolean); if (!a.materias.length) a.materias = VACIO().ajustes.materias;
    for (const k of ['salida', 'entrada']) { d.categorias[k] = d.categorias[k].map(x => txt(x, 30)).filter(Boolean); if (!d.categorias[k].length) d.categorias[k] = VACIO().categorias[k]; }
    if (typeof a.moodle !== 'string' || !/^https?:\/\//.test(a.moodle)) a.moodle = VACIO().ajustes.moodle;
    if (![0, 1, 5, 15].includes(a.bloqueoMin)) a.bloqueoMin = 1;
    a.ultimoRespaldo = fechaOk(a.ultimoRespaldo);
    if (!(a.pin && typeof a.pin.sal === 'string' && typeof a.pin.hash === 'string')) a.pin = null;
    if (!(a.pin && a.huella && typeof a.huella.id === 'string')) a.huella = null;
    a.vibrar = a.vibrar !== false; a.oculto = a.oculto === true;
    if (!['chica', 'normal', 'grande'].includes(a.letra)) a.letra = 'normal';
    // horario, calificaciones, gastos fijos, presupuesto y tiempo de estudio
    const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
    d.horario = d.horario.filter(c => c && entero(c.dia, 1, 7) && HORA.test(c.ini) && HORA.test(c.fin) && c.ini < c.fin)
      .map(c => ({ ...c, id: idOk(c.id), materia: txt(c.materia, 40) || 'Clase', dia: Number(c.dia), salon: txt(c.salon, 30) }));
    a.escala = Number(a.escala) === 10 ? 10 : 100;
    a.aprobatoria = num(a.aprobatoria) > 0 && num(a.aprobatoria) <= a.escala ? num(a.aprobatoria) : a.escala === 10 ? 6 : 60;
    d.calificaciones = d.calificaciones.filter(x => x && x.valor !== '' && x.valor != null && Number.isFinite(Number(x.valor)) && Number(x.valor) >= 0 && Number(x.valor) <= a.escala)
      .map(x => ({ ...x, id: idOk(x.id), materia: txt(x.materia, 40) || 'Materia', nombre: txt(x.nombre, 40), valor: Number(x.valor),
        peso: x.peso == null || x.peso === '' || !(Number(x.peso) > 0) ? null : Math.min(100, Number(x.peso)), fecha: fechaOk(x.fecha) }));
    d.fijos = d.fijos.filter(f => f && num(f.monto) > 0 && entero(f.dia, 1, 31) && (f.tipo === 'salida' || f.tipo === 'entrada'))
      .map(f => ({ ...f, id: idOk(f.id), nombre: txt(f.nombre, 40) || 'Fijo', monto: num(f.monto), categoria: f.categoria == null ? null : txt(f.categoria, 30),
        cuenta: f.cuenta == null ? null : idOk(f.cuenta), dia: Number(f.dia), ultimo: /^\d{4}-\d{2}$/.test(f.ultimo || '') ? f.ultimo : null }));
    d.estudio = d.estudio.filter(e => e && fechaOk(e.fecha) && num(e.min) > 0).map(e => ({ ...e, id: idOk(e.id), min: Math.min(600, num(e.min)), materia: e.materia == null ? null : txt(e.materia, 40) }));
    const pr = d.presupuesto && typeof d.presupuesto === 'object' ? d.presupuesto : {};
    d.presupuesto = { total: num(pr.total) > 0 ? num(pr.total) : null };
    a.nombre = txt(a.nombre, 30).trim(); if (a.anioVisto !== undefined) a.anioVisto = entero(a.anioVisto, 2000, 2200) ? Number(a.anioVisto) : null; // el resumen del año que quitaste de Hoy
    a.enfoqueMin = entero(a.enfoqueMin, 5, 120) ? Number(a.enfoqueMin) : 25; a.descansoMin = entero(a.descansoMin, 1, 60) ? Number(a.descansoMin) : 5;
    const tm = a.temporizador;
    a.temporizador = tm && num(tm.fin) > 0 && num(tm.min) > 0 ? { fin: num(tm.fin), min: num(tm.min), materia: tm.materia == null ? null : txt(tm.materia, 40), pausa: num(tm.pausa) > 0 ? num(tm.pausa) : null, descanso: tm.descanso === true } : null;
    // versión 6. Van en llaves nuevas de primer nivel: la versión 5 las conserva sin entenderlas (dentro de "presupuesto" las borraría)
    const objeto = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
    d.limites = Object.fromEntries(Object.entries(objeto(d.limites)).map(([c, v]) => [txt(c, 30), num(v)]).filter(([c, v]) => c && v > 0));
    d.finales = Object.fromEntries(Object.entries(objeto(d.finales)).filter(([m, f]) => m && f && typeof f === 'object')
      .map(([m, f]) => [txt(m, 40), { vale: entero(f.vale, 5, 95) ? Number(f.vale) : null, meta: num(f.meta) > 0 && num(f.meta) <= 1 ? num(f.meta) : null }]).filter(([, f]) => f.vale || f.meta));
    const mo = objeto(d.moodle);
    d.moodle = { cursos: Object.fromEntries(Object.entries(objeto(mo.cursos)).map(([c, m]) => [txt(c, 120), txt(m, 40)]).filter(([, m]) => m)), vistos: (Array.isArray(mo.vistos) ? mo.vistos : []).map(x => txt(x, 160)).filter(Boolean).slice(-600) };
    const av = objeto(a.avisos), pa = objeto(a.paneles), ids = l => (Array.isArray(l) ? [...new Set(l.map(x => txt(x, 20)).filter(x => /^[a-z]+$/.test(x)))] : []);
    a.avisos = { activo: av.activo === true, examenes: av.examenes !== false, tareas: av.tareas !== false, dinero: av.dinero !== false, cumples: av.cumples !== false, detalle: av.detalle !== false };
    a.paneles = { orden: ids(pa.orden), ocultos: ids(pa.ocultos) };
    // app de Android: van en una llave nueva y en cada tarea o pendiente; las versiones anteriores las conservan sin usarlas
    const CUANDO = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/;
    for (const x of [...d.tareas, ...d.pendientes]) if (x.alarma !== undefined && !(typeof x.alarma === 'string' && CUANDO.test(x.alarma))) delete x.alarma;
    if (d.alarmas !== undefined) { const al = objeto(d.alarmas), hora = v => (typeof v === 'string' && HORA.test(v) ? v : null); d.alarmas = { activo: al.activo === true, clase: [0, 5, 10, 15, 30].includes(al.clase) ? al.clase : 10, manana: hora(al.manana), noche: hora(al.noche) }; }
    d.v = 1; d.t = num(d.t);
    return d;
  }
  let D = null, desdeLocal = false;
  try { const s = localStorage.getItem(CLAVE); if (s) { D = normalizar(JSON.parse(s)); desdeLocal = true; } } catch (e) { D = null; }
  if (!D) D = VACIO();

  let bd = null;
  const bdLista = new Promise(ok => {
    try {
      const r = indexedDB.open('punto', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('datos');
      r.onsuccess = () => { bd = r.result; ok(bd); }; r.onerror = () => ok(null); r.onblocked = () => ok(null);
    } catch (e) { ok(null); }
  });
  const leerBD = () => bdLista.then(b => b && new Promise(ok => {
    try { const q = b.transaction('datos').objectStore('datos').get('todo'); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); } catch (e) { ok(null); }
  }));
  let guardando = Promise.resolve();
  function escribirBD(obj) {
    guardando = guardando.then(() => bdLista).then(b => new Promise(ok => {
      if (!b) return ok();
      try {
        const t = b.transaction('datos', 'readwrite'); t.objectStore('datos').put(obj, 'todo');
        t.oncomplete = ok; t.onerror = t.onabort = () => { aviso('No se guardó. Intenta otra vez.'); ok(); };
      } catch (e) { ok(); }
    }));
  }
  function espejo(txt) { try { localStorage.setItem(CLAVE, txt); } catch (e) { try { localStorage.removeItem(CLAVE); } catch (_) { /* sin espacio */ } } }
  function guardar() { olvidarCalculos(); D.t = Date.now(); const txt = JSON.stringify(D); espejo(txt); escribirBD(JSON.parse(txt)); planPronto(); }

  // saldos y metas se calculan de los movimientos
  // Saldos, lo apartado en cada meta y lo pagado de cada deuda salen de UNA sola pasada por los movimientos
  // (antes se recorrían todos por cada cuenta, meta y deuda). Se recalcula al guardar y en cada dibujo.
  let calc = null;
  const olvidarCalculos = () => { calc = null; };
  function calculos() {
    if (calc) return calc;
    const saldos = new Map(D.cuentas.map(c => [c.id, Number(c.inicial) || 0])), metas = new Map(), pagado = new Map();
    const suma = (mapa, k, v) => { if (k != null) mapa.set(k, (mapa.get(k) || 0) + v); };
    const cuenta = (k, v) => { if (saldos.has(k)) suma(saldos, k, v); };
    for (const m of D.movs) {
      switch (m.tipo) {
        case 'entrada': case 'retiro': case 'prestamo': case 'cobro': cuenta(m.cuenta, m.monto); break;
        case 'salida': case 'ahorro': case 'prestar': case 'pago': cuenta(m.cuenta, -m.monto); break;
        case 'traspaso': cuenta(m.cuenta, -m.monto); cuenta(m.destino, m.monto); break;
      }
      if (m.tipo === 'ahorro' || m.tipo === 'retiro') suma(metas, m.meta, m.tipo === 'ahorro' ? m.monto : -m.monto);
      if (m.tipo === 'cobro' || m.tipo === 'pago') suma(pagado, m.deuda, m.monto);
    }
    return (calc = { saldos, metas, pagado });
  }
  const saldo = cid => calculos().saldos.get(cid) || 0;
  const ahorrado = mid => calculos().metas.get(mid) || 0;
  const totalCuentas = () => D.cuentas.reduce((s, c) => s + saldo(c.id), 0);
  const totalMetas = () => D.metas.reduce((s, m) => s + ahorrado(m.id), 0);
  const nombreCuenta = id => (D.cuentas.find(c => c.id === id) || {}).nombre || 'Cuenta borrada';
  const nombreMeta = id => (D.metas.find(x => x.id === id) || {}).nombre;
  // deudas: lo que falta = monto − abonos
  const abonos = id => D.movs.filter(m => m.deuda === id && (m.tipo === 'cobro' || m.tipo === 'pago'));
  const falta = x => Math.round((x.monto - (calculos().pagado.get(x.id) || 0)) * 100) / 100;
  const deudasActivas = tipo => D.deudas.filter(x => (!tipo || x.tipo === tipo) && falta(x) > 0);
  const totalDeudas = tipo => deudasActivas(tipo).reduce((s, x) => s + falta(x), 0);

  // cumpleaños: cuántos días faltan y cuántos cumple
  function proximo(p) {
    const h = hoyD(); let f = new Date(h.getFullYear(), p.mes - 1, p.dia);
    if (p.mes === 2 && p.dia === 29 && f.getMonth() !== 1) f = new Date(h.getFullYear(), 1, 28); // año no bisiesto
    if (f < h) { f = new Date(h.getFullYear() + 1, p.mes - 1, p.dia); if (p.mes === 2 && p.dia === 29 && f.getMonth() !== 1) f = new Date(h.getFullYear() + 1, 1, 28); }
    return { dias: Math.round((f - h) / 864e5), fecha: f, cumple: p.anio ? f.getFullYear() - p.anio : null };
  }
  const proximos = () => D.personas.map(p => ({ p, ...proximo(p) })).sort((a, b) => a.dias - b.dias || cmp(a.p.nombre.toLowerCase(), b.p.nombre.toLowerCase()));
