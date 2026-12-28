  // ---------- ANOTAR EN UNA LÍNEA ----------
  // Escribes o dictas «examen de química el viernes» o «gasté 45 en comida» y Punto llena los campos.
  // Son reglas que corren en el celular: no sale nada a internet. Nunca guarda solo: enseña lo que entendió y tú lo corriges.
  // "plano" quita acentos y mayúsculas SIN cambiar el largo del texto: así cada hallazgo se puede recortar del original.
  const plano = t => t.replace(/[^\x00-\x7f]/g, c => { const s = sinAcentos(c); return s.length === 1 ? s : '?'; }).toLowerCase();
  const enRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Las tablas y expresiones largas se arman hasta la primera vez que escribes: así no le cuestan nada a abrir la app.
  const unaVez = f => { let v; return () => v || (v = f()); };
  const palabrasNum = unaVez(() => Object.fromEntries(['cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve treinta'.split(' ').map((w, i) => [w, i]),
    [['un', 1], ['una', 1], ['veintiun', 21]], 'cuarenta cincuenta sesenta setenta ochenta noventa cien'.split(' ').map((w, i) => [w, 40 + i * 10]),
    'ciento doscientos trescientos cuatrocientos quinientos seiscientos setecientos ochocientos novecientos'.split(' ').map((w, i) => [w, 100 + i * 100])].flat()));
  const numPal = unaVez(() => { const UN_NUM = `(?:${Object.keys(palabrasNum()).sort((a, b) => b.length - a.length).join('|')})`; return `(?:${UN_NUM}(?:\\s+(?:y\\s+)?${UN_NUM})*(?:\\s+mil(?:\\s+(?:y\\s+)?${UN_NUM})*)?|mil(?:\\s+(?:y\\s+)?${UN_NUM})*)`; });
  const dePalabras = s => { const NUMEROS = palabrasNum(); let total = 0, parte = 0; for (const w of s.trim().split(/\s+/)) { if (w === 'mil') { total += (parte || 1) * 1000; parte = 0; } else if (w !== 'y') parte += NUMEROS[w] || 0; } return total + parte; };
  const CIFRA = '\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?', MONEDA = '(?:pesos?|varos?|baros?|mxn)';

  // --- fechas: «hoy», «el viernes», «el 15», «15 de enero», «en dos semanas», «hace 3 días»… ---
  // pasado = true para el dinero (el viernes que ya pasó); false para tareas (el viernes que viene)
  const MES_CORTO = MESES.map(m => m.slice(0, 3)), DIAS_P = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
  const PRE = '(?:\\b(?:para|desde|hasta|antes)\\s+)?(?:\\b(?:el|del|este|la)\\s+)?(?:\\b(?:dia|proximo)\\s+)?';
  const reFecha = unaVez(() => [
    ['mes', new RegExp(`${PRE}\\b(\\d{1,2}|primero|1ro|1o)\\s+(?:de\\s+)?(${MESES.join('|')}|sept|${MES_CORTO.join('|')})\\b(?:\\s+(?:del?\\s+)?(\\d{4})\\b)?`)],
    ['diag', new RegExp(`(${PRE})\\b(\\d{1,2})[/-](\\d{1,2})(?:[/-](\\d{4}|\\d{2}))?(?![\\d/-])`)],
    ['rel', /(?:\bpara\s+)?\b(pasado\s+manana|antes\s+de\s+ayer|antier|anteayer|ayer|hoy|(?<!\bla\s)manana)\b/],
    ['en', new RegExp(`\\b(en|dentro\\s+de|hace)\\s+(\\d{1,3}|${numPal()})\\s+(dia|semana|mes)(?:e?s)?\\b`)],
    ['dia', new RegExp(`${PRE}\\b(${DIAS_P.join('|')})\\b(?:\\s+(que\\s+(?:viene|entra)|proximo|siguiente|pasado|de\\s+(?:la\\s+)?(?:otra|proxima|siguiente)\\s+semana|de\\s+la\\s+semana\\s+que\\s+(?:viene|entra)))?`)],
    ['sem', /(?:\b(?:para|en)\s+)?(?:\b(?:la|el)\s+)?\b(?:(otra|proxima|siguiente)\s+semana|semana\s+que\s+(?:viene|entra)|(semana\s+pasada)|(fin\s+de\s+semana)|(fin(?:al(?:es)?)?\s+de(?:l)?\s+mes))\b/],
    ['num', /(?:\b(?:para|desde|hasta|antes)\s+)?\b(?:el\s+(?:dia\s+)?|dia\s+|(?<=\bantes\s)del\s+)(\d{1,2}|primero)\b(?!\s*(?:%|pesos|varos|mil\b|por\s+ciento|al\s+\d|y\s+(?:el\s+)?\d|[:/.,]\s*\d))/],
  ]);
  const DIA_N = x => (/^(primero|1ro|1o)$/.test(x) ? 1 : Number(x));
  function fechaEn(p, pasado) {
    const h = hoyD(), hoy = iso(h), sirve = f => f && (pasado ? f <= hoy : f >= hoy), bien = (a, m, d) => { const x = new Date(a, m, d); return x.getMonth() === ((m % 12) + 12) % 12 && x.getDate() === d ? iso(x) : null; };
    for (const [tipo, re] of reFecha()) {
      const m = p.match(re); if (!m) continue; let f = null, anio = null;
      if (tipo === 'mes') { const d = DIA_N(m[1]), k = MES_CORTO.indexOf(m[2].slice(0, 3)); anio = m[3] ? Number(m[3]) : null;
        if (anio) f = bien(anio, k, d); else for (const a of pasado ? [0, -1, -2, -3, -4] : [0, 1, 2, 3, 4]) if (sirve(f = bien(h.getFullYear() + a, k, d))) break; }
      else if (tipo === 'diag') { const d = Number(m[2]), k = Number(m[3]) - 1; if (!m[1] && m[2].length + m[3].length < 3) continue; // «1/2 litro» no es una fecha
        anio = m[4] ? Number(m[4]) + (m[4].length === 2 ? 2000 : 0) : null; if (k < 0 || k > 11) continue;
        if (anio) f = bien(anio, k, d); else for (const a of pasado ? [0, -1] : [0, 1]) if (sirve(f = bien(h.getFullYear() + a, k, d))) break; }
      else if (tipo === 'rel') f = iso(masDias(h, { hoy: 0, ayer: -1, manana: 1, antier: -2, anteayer: -2 }[m[1]] ?? (/^pasado/.test(m[1]) ? 2 : -2)));
      else if (tipo === 'en') { const n = (/^\d/.test(m[2]) ? Number(m[2]) : dePalabras(m[2])) * (m[1] === 'hace' ? -1 : 1); f = iso(m[3] === 'mes' ? new Date(h.getFullYear(), h.getMonth() + n, h.getDate()) : masDias(h, n * (m[3] === 'dia' ? 1 : 7))); }
      else if (tipo === 'dia') { const k = DIAS_P.indexOf(m[1]), dif = (k - h.getDay() + 7) % 7 || 7;
        f = m[2] && /semana/.test(m[2]) ? iso(masDias(h, 7 - ((h.getDay() + 6) % 7) + ((k + 6) % 7))) : iso(masDias(h, pasado || m[2] === 'pasado' ? dif - 7 || -7 : dif)); }
      else if (tipo === 'sem') f = iso(m[1] || !(m[2] || m[3] || m[4]) ? masDias(h, 7 - ((h.getDay() + 6) % 7)) : m[2] ? masDias(h, -7) : m[3] ? masDias(h, h.getDay() === 0 ? 0 : 6 - h.getDay()) : new Date(h.getFullYear(), h.getMonth() + 1, 0));
      else { const d = DIA_N(m[1]); if (d >= 1) for (const n of pasado ? [0, -1, -2] : [0, 1, 2]) if (sirve(f = bien(h.getFullYear(), h.getMonth() + n, d))) break; }
      if (!f && (tipo === 'mes' || tipo === 'diag')) return null; // «31 de febrero»: mejor preguntar que inventar
      if (sirve(f) || (f && anio)) return { i: m.index, j: m.index + m[0].length, f, anio, limite: /^\s*(?:para|antes)\b/.test(m[0]) };
    }
    return null;
  }

  // --- cantidad: «$45», «45 pesos», «2 mil», «cuarenta y cinco»; si hay varias, la que va con el verbo y no la que cuenta cosas ---
  function montoEn(p, suelto) {
    const uno = (m, v) => ({ i: m.index, j: m.index + m[0].length, v: Math.round(v * 100) / 100, claro: true });
    let m = p.match(new RegExp(`\\$\\s?(${CIFRA})(\\s*mil\\b)?(?:\\s*${MONEDA}\\b)?`)) || p.match(new RegExp(`(?<![\\d.,/:])(${CIFRA})(?:(\\s*mil\\b)(?:\\s*${MONEDA}\\b)?|\\s*${MONEDA}\\b)`));
    if (m) return uno(m, leerMonto(m[1]) * (m[2] ? 1000 : 1));
    if ((m = p.match(new RegExp(`\\b(${numPal()})\\s+(?:de\\s+)?${MONEDA}\\b`)))) return uno(m, dePalabras(m[1]));
    if (!suelto) return null;
    let mejor = null, pts = -99;
    for (const x of p.matchAll(new RegExp(`(?<![\\w.,/:-])(?:${CIFRA})(?![\\w/:%]|\\s*%)|\\b${numPal()}\\b`, 'g'))) {
      if (/^(un|uno|una|cero)$/.test(x[0])) continue;
      const antes = p.slice(0, x.index), sigue = p.slice(x.index + x[0].length);
      const s = (/(?:gaste|gasto|gastamos|pague|pagamos|costo|costaron|debo|deben?|preste|presto|prestaron|pagaron|pago|deposit\w+|dieron|dio|recibi|gane|cobre|cobraron|fueron|mandaron|regal\w+|cayeron)\s+(?:como\s+|casi\s+|unos\s+)?$/.test(antes) ? 3 : 0)
        + (/\b(?:en|por|a)\s+$/.test(antes) ? 2 : 0) + (/^\s*(?:$|[,.;]|(?:en|de|del|con|por|para|a|al|hoy|ayer|antier|el)\b)/.test(sigue) ? 1 : -2);
      if (s > pts) { pts = s; mejor = { i: x.index, j: x.index + x[0].length, v: /^\d/.test(x[0]) ? leerMonto(x[0]) : dePalabras(x[0]), claro: false }; }
    }
    return mejor && mejor.v > 0 ? mejor : null;
  }

  // --- materia: por su nombre, sus primeras letras («mate», «quimi») o la palabra larga que la distingue ---
  const GENERICAS = new Set(['educacion', 'taller', 'laboratorio', 'temas', 'introduccion', 'lengua', 'clase', 'formacion', 'desarrollo', 'vida', 'cultura', 'materia']);
  function materiaEn(p) {
    const pal = [...p.matchAll(/[a-z0-9]+/g)].map(m => ({ w: m[0], i: m.index, j: m.index + m[0].length })); let mejor = null;
    for (const nombre of D.ajustes.materias) {
      const suyas = plano(nombre).split(/[^a-z0-9]+/).filter(w => w.length > 2), va = [];
      for (const s of suyas) {
        const x = pal.find(({ w }) => { if (w in palabrasNum()) return false; const c = w.length > 4 && !s.startsWith(w) ? w.replace(/s$/, '') : w; return c === s || (c.length >= 4 && s.startsWith(c)) || (s.length >= 5 && w.startsWith(s)); });
        if (x) va.push({ ...x, s });
      }
      if (!va.length || (va.length < suyas.length && va.every(x => GENERICAS.has(x.s)))) continue;
      const pts = va.reduce((n, x) => n + x.w.length, 0) + (va.length === suyas.length ? 3 : 0);
      if (!mejor || pts > mejor.pts) mejor = { pts, nombre, i: Math.min(...va.map(x => x.i)), j: Math.max(...va.map(x => x.j)) };
    }
    return mejor;
  }

  // --- en qué se gastó o de dónde vino: el nombre de tu categoría, lo que ya anotaste antes con esa palabra, o palabras comunes ---
  const COMUNES = {
    comida: /\b(tacos?|tortas?|desayun\w*|cena|lonches?|refrescos?|aguas?|papas|papitas|pizzas?|hamburguesas?|sushi|cafe|elotes?|helados?|nieves?|dulces?|galletas?|botanas?|cooperativa|oxxo|tamales?|burritos?|quesadillas?|jugos?|frutas?|sabritas)\b/,
    escuela: /\b(copias?|libros?|libretas?|cuadernos?|lapiz|lapices|plumas?|plumones?|impresiones|imprimir|uniforme|inscripcion|papeleria|engargolad\w+|cartulinas?|calculadora)\b/,
    salidas: /\b(cine|boletos?|fiestas?|conciertos?|feria|plaza|boliche|partido)\b/, ropa: /\b(playeras?|tenis|pantalon\w*|sudaderas?|zapatos|gorras?|camisas?|calcetines|calcetas|chamarras?)\b/,
    celular: /\b(recargas?|saldo|datos|funda|cargador|audifonos|mica)\b/, bici: /\b(llantas?|camaras?|cadena|frenos?|pedal\w*|manubrio)\b/, regalos: /\b(regalos?|flores)\b/,
    transporte: /\b(camion|camiones|uber|didi|taxi|pasajes?|gasolina|metro)\b/, trabajo: /\b(chamba|sueldo|jale|quincena|trabaj\w+)\b/, beca: /\b(becas?|bienestar)\b/, 'paginas web': /\b(paginas?|sitio|web)\b/, regalo: /\b(regal\w+|navidad|cumple\w*)\b/,
  };
  function categoriaEn(p, tipo) {
    const cats = D.categorias[tipo] || [];
    for (const c of cats.slice().sort((a, b) => b.length - a.length)) {
      const n = plano(c); if (n === 'otros') continue;
      const m = p.match(new RegExp(`(?:\\b(?:en|de|del|por|para)\\s+)?(?:\\b(?:la|el|mi)\\s+)?\\b${enRegex(n.replace(/s$/, ''))}s?\\b`)); if (m) return { v: c, i: m.index, j: m.index + m[0].length };
    }
    const votos = new Map(), pal = (p.match(/[a-z]{4,}/g) || []).filter(w => !/^(para|gaste|pague|compre|pesos|ayer|antier|desde|unos|unas|como|este|esta|tarjeta|efectivo)$/.test(w));
    if (pal.length) for (const m of D.movs) if (m.tipo === tipo && m.nota && cats.includes(m.categoria)) { const n = plano(m.nota).split(/[^a-z]+/); if (pal.some(w => n.includes(w))) votos.set(m.categoria, (votos.get(m.categoria) || 0) + 1); }
    if (votos.size) return { v: [...votos].sort((a, b) => b[1] - a[1])[0][0] };
    for (const c of cats) { const re = COMUNES[plano(c)]; if (re && re.test(p)) return { v: c }; }
    return null;
  }
  function cuentaEn(p) {
    for (const c of D.cuentas) {
      const n = plano(c.nombre), m = p.match(new RegExp(`(?:\\b(?:con|en|de|del|desde|a|al)\\s+)?(?:\\b(?:la|el|mi)\\s+)?\\b${enRegex(n)}\\b`)); if (m) return { v: c.id, i: m.index, j: m.index + m[0].length };
      for (const w of n.split(/[^a-z0-9]+/)) if (w.length >= 5) { const x = p.match(new RegExp(`\\b(?:con|en|de|del|desde|a|al)\\s+(?:(?:la|el|mi|una)\\s+)?${enRegex(w)}\\b`)); if (x) return { v: c.id, i: x.index, j: x.index + x[0].length }; }
    }
    return null;
  }
  const NO_NOMBRE = /^(que|ayer|hoy|antier|para|por|del?|en|con|una?|unos|dinero|le|me|mi|la|el|lo|los|las|y|como|ya|no|a|al|pesos)$/;
  function personaEn(p, orig) {
    for (const n of nombresConocidos().sort((a, b) => b.length - a.length)) for (const w of [plano(n), ...plano(n).split(/\s+/).filter(x => x.length >= 4)]) {
      const m = p.match(new RegExp(`(?:\\ba\\s+(?:mi\\s+)?)?\\b${enRegex(w)}\\b`)); if (m) return { v: n, i: m.index, j: m.index + m[0].length };
    }
    for (const re of [/\ba\s+((?:mi\s+|la\s+|el\s+)?[a-z?]+)/, /\b([a-z?]+)\s+me\s+(?:deben?|presto|prestaron|fio)\b/, /\b(?:deben?|presto|preste|prestaron|debo|fio)\s+(?:a\s+)?([a-z?]+)/]) {
      const m = p.match(re); if (!m || NO_NOMBRE.test(m[1])) continue; const k = m.index + m[0].indexOf(m[1]);
      return { v: mayus(orig.slice(k, k + m[1].length)), i: re.source.startsWith('\\ba') ? m.index : k, j: k + m[1].length };
    }
    return null;
  }

  // --- qué es ---
  const ESCUELA = /\b(tareas?|entregar|entrega|ejercicios?|ensayo|reporte|resumen|investigacion|investigar|exposicion|exponer|proyecto|maqueta|cuestionario|practica|moodle|actividad\w*|apuntes|pags?|paginas?|mapa\s+(?:mental|conceptual)|monografia|guia|lectura|estudiar)\b/;
  const EXAMEN = /\b(examen(?:es)?|parcial(?:es)?|quiz|extraordinario|departamental)\b/, HACER = /^\s*(?:(?:tengo|hay|tenemos)\s+que\s+|recuerdame\s+|recordar\s+|acordarme\s+de\s+)?(?:comprar|pagar|ir|llevar|llamar|mandar|pedir|recoger|cobrar|felicitar|hacer|buscar)\b/;
  const VERBO = {
    meDeben: /\b(?:me\s+deben?|(?:(?:le|les)\s+)?preste|(?:le|les)\s+presto)\b/, debo: /\b(?:(?:le|les)\s+debo|debo(?!\s+\w+(?:ar|er|ir)\b)|me\s+(?:presto|prestaron|fio|fiaron)|pedi\s+prestad[oa]s?)\b/,
    entrada: /\b(?:me\s+(?:pagaron|pago|depositaron|deposito|dieron|dio|cayo|cayeron|llego|llegaron|regalaron|regalo|transfirieron|transfirio|mandaron|mando)|recibi|gane|cobre|vendi|entraron)\b/,
    gasto: /\b(?:(?<!\b(?:me|que)\s)pague|gaste|gastamos|pagamos|(?:me\s+)?compre|compramos|recargue)\b/, gasto2: /\b(?:gasto|(?:me\s+)?cost(?:o|aron)|me\s+cobraron|se\s+me\s+fueron|invite|puse)\b/,
    calif: /\b(?:me\s+)?(?:saque|sacamos|obtuve|califico|pusieron)\b|\bcalificacion\b/, cumple: /\b(?:es\s+)?(?:el\s+)?cumple(?:\s*anos)?(?:\s+de)?\b/,
  };
  function queEs(p) {
    const dinero = montoEn(p, false), numero = dinero || montoEn(p, true), escuela = ESCUELA.test(p) || EXAMEN.test(p);
    if (VERBO.cumple.test(p) && !HACER.test(p) && !/\b(regalo|fiesta|pastel)\b/.test(p)) return 'cumple';
    if (VERBO.calif.test(p) && !dinero && numero && numero.v <= D.ajustes.escala && (escuela || materiaEn(p))) return 'calif';
    if (VERBO.meDeben.test(p)) return 'meDeben'; if (VERBO.debo.test(p)) return 'debo';
    if (VERBO.entrada.test(p) && (dinero || (numero && !escuela))) return 'entrada';
    if (VERBO.gasto.test(p) || (VERBO.gasto2.test(p) && numero)) return 'salida';
    if (HACER.test(p) && !escuela && !materiaEn(p)) return 'pendiente';
    if (EXAMEN.test(p)) return 'examen'; if (escuela) return 'tarea';
    if (dinero || (numero && categoriaEn(p, 'salida') && !HACER.test(p))) return 'salida';
    return materiaEn(p) ? 'tarea' : 'pendiente';
  }
  // lo que sobra después de quitar fecha, materia, cantidad…: sin conectores colgando
  const COLA = /(?:\s+(?:de|del|en|por|para|con|a|al|y|el|la|los|las|mi|que|es|unos|unas))+$/, CABEZA = /^(?:(?:de|del|en|por|para|con|a|al|y|que|la|el|los|las|un|una|unos|unas|mi|mis|fue|fueron|es)\s+)+/;
  const ANTES_TAREA = /^(?:(?:tengo|tenemos|hay|habra|debo|debemos|(?:me|nos)\s+(?:dejaron|encargaron|dieron|dejo|encargo)|dejaron|encargaron|anota|anotar|apunta|recuerdame|recordar|acuerdame\s+de|acordarme\s+de|pendiente)\b[\s:,]*)+/;
  function sobrante(orig, usados, quitar = []) {
    const n = orig.split(''); usados.forEach(x => { if (x && x.i != null) for (let k = x.i; k < x.j; k++) n[k] = ' '; });
    let s = n.join('').replace(/\s+/g, ' ').replace(/\s+([,.;:])/g, '$1').trim(), antes;
    do { antes = s; s = s.replace(/^[\s,.;:–-]+|[\s,;:–-]+$/g, ''); for (const re of [...quitar, CABEZA]) { const m = plano(s).match(re); if (m && m[0].length < s.length) s = s.slice(m[0].length); } const c = plano(s).match(COLA); if (c) s = s.slice(0, c.index); } while (s !== antes);
    if (/^(?:de|del|en|por|para|con|a|al|y|el|la|que|es)$/i.test(s)) s = '';
    return s ? mayus(s) : '';
  }
  // Devuelve qué es y lo que se encontró. Lo que no venía en el texto no se inventa: se queda sin poner.
  function entender(texto, forzar) {
    const orig = String(texto || '').normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, 300), p = plano(orig), que = forzar || queEs(p), r = { que }, verbo = re => { const m = p.match(re); return m && { i: m.index, j: m.index + m[0].length }; };
    const tapar = xs => { const n = p.split(''); xs.forEach(x => { if (x && x.i != null) for (let k = x.i; k < x.j; k++) n[k] = ' '; }); return n.join(''); };
    if (que === 'tarea' || que === 'examen') {
      const f = fechaEn(p, false), libre = tapar([f]), m = materiaEn(libre); let mat = m;
      if (f) r.fecha = f.f; if (m) r.materia = m.nombre;
      else { const x = libre.match(/\b(?:examen|parcial|quiz|extraordinario|tarea|clase)\s+(?:final\s+)?de\s+(?:la\s+|el\s+)?(?:clase\s+de\s+)?([a-z?]{4,})/); // «examen de historia» y Historia no está en tus materias
        if (x && !ESCUELA.test(x[1]) && !/(?:ar|er|ir)$/.test(x[1])) { const i = x.index + x[0].length - x[1].length; mat = { i, j: i + x[1].length }; r.materia = mayus(orig.slice(mat.i, mat.j).toLowerCase()); r.nueva = true; } }
      if (mat) { const c = p.slice(0, mat.i).match(/(?:\b(?:de|para|en|sobre)\s+)?(?:\b(?:la|el)\s+)?(?:\b(?:clase|materia)\s+de\s+)?$/); mat = { i: mat.i - (c ? c[0].length : 0), j: mat.j }; }
      r.texto = sobrante(orig, [f, mat], [ANTES_TAREA, /^tareas?\b[\s:,]*(?:de\s+)?/]);
      if (!r.texto) r.texto = que === 'examen' ? 'Examen' : 'Tarea';
    } else if (que === 'pendiente') {
      const f = fechaEn(p, false); if (f) r.fecha = f.f; r.texto = sobrante(orig, [f], [ANTES_TAREA]);
    } else if (que === 'cumple') {
      const f = fechaEn(p, false); if (f) { r.dia = deIso(f.f).getDate(); r.mes = deIso(f.f).getMonth() + 1; if (f.anio && f.anio <= hoyD().getFullYear()) r.anio = f.anio; }
      r.quien = sobrante(orig, [f, verbo(VERBO.cumple)]).slice(0, 50);
    } else if (que === 'calif') {
      const f = fechaEn(p, true), m = materiaEn(tapar([f])), n = montoEn(tapar([f, m]), true); if (f) r.fecha = f.f; if (m) r.materia = m.nombre; if (n && n.v <= D.ajustes.escala) r.valor = n.v;
      const c = m && p.slice(0, m.i).match(/(?:\b(?:de|en)\s+)?(?:\b(?:la|el)\s+)?$/); r.nombre = sobrante(orig, [f, m && { i: m.i - (c ? c[0].length : 0), j: m.j }, n, verbo(VERBO.calif)]).slice(0, 40);
    } else {
      const deuda = que === 'meDeben' || que === 'debo', futura = deuda ? fechaEn(p, false) : null, f = futura && futura.limite ? null : fechaEn(p, true), libre0 = tapar([f, futura && futura.limite ? futura : null]), n = montoEn(libre0, true);
      if (f) r.fecha = f.f; if (n) r.monto = n.v; if (futura && futura.limite && futura.f) r.limite = futura.f;
      const libre = tapar([f, r.limite ? futura : null, n]), v = deuda ? verbo(VERBO[que]) : verbo(que === 'entrada' ? VERBO.entrada : VERBO.gasto) || verbo(VERBO.gasto2), cta = cuentaEn(libre); if (cta) r.cuenta = cta.v;
      const cat = deuda ? null : categoriaEn(tapar([f, n, cta]), que), quien = deuda ? personaEn(tapar([f, r.limite ? futura : null, n, cta]), orig) : null; if (cat) r.categoria = cat.v; if (quien) r.quien = quien.v.slice(0, 50);
      r.nota = sobrante(orig, [f, r.limite ? futura : null, n, v, cta, cat, quien]).slice(0, 120);
    }
    return r;
  }

  // --- la hoja del botón + ---
  const QUE = [['tarea', 'Tarea'], ['examen', 'Examen'], ['pendiente', 'Pendiente'], ['salida', 'Gasto'], ['entrada', 'Entrada'], ['meDeben', 'Me deben'], ['debo', 'Debo'], ['calif', 'Calificación'], ['cumple', 'Cumpleaños']];
  const CAMPOS = { // [campo, etiqueta, ¿obligatorio?]
    tarea: [['texto', 'Qué', 1], ['materia', 'Materia', 1], ['fecha', 'Para cuándo', 1], ['fotos', 'Fotos']], examen: [['texto', 'De qué', 1], ['materia', 'Materia', 1], ['fecha', 'Cuándo es', 1], ['fotos', 'Fotos']],
    pendiente: [['texto', 'Qué', 1], ['fecha', 'Para cuándo']], salida: [['monto', 'Cuánto', 1], ['categoria', 'En qué', 1], ['cuenta', 'De dónde', 1], ['nota', 'Nota'], ['fecha', 'Cuándo', 1]],
    entrada: [['monto', 'Cuánto', 1], ['categoria', 'Por qué', 1], ['cuenta', 'A dónde', 1], ['nota', 'Nota'], ['fecha', 'Cuándo', 1]],
    meDeben: [['quien', 'Quién', 1], ['monto', 'Cuánto', 1], ['cuenta', 'Salió de'], ['nota', 'Para qué'], ['fecha', 'Cuándo fue', 1], ['limite', 'Paga antes de']],
    debo: [['quien', 'A quién', 1], ['monto', 'Cuánto', 1], ['cuenta', 'Entró a'], ['nota', 'Para qué'], ['fecha', 'Cuándo fue', 1], ['limite', 'Pagar antes de']],
    calif: [['valor', 'Calificación', 1], ['materia', 'Materia', 1], ['nombre', 'De qué es'], ['fecha', 'Cuándo', 1]], cumple: [['quien', 'De quién', 1], ['dia', 'Día', 1], ['mes', 'Mes', 1]],
  };
  const PASADAS = ['salida', 'entrada', 'meDeben', 'debo', 'calif'];
  const proximaClase = m => { for (let i = 1; i <= 7; i++) { const d = masDias(hoyD(), i); if (clasesDel(diaSemana(d)).some(c => c.materia === m)) return iso(d); } return null; };
  // lo que el texto no dijo pero Punto puede proponer; se marca aparte para que se note que no lo dijiste tú
  function proponer(que, v) {
    const s = {};
    if ((que === 'tarea' || que === 'examen' || que === 'calif') && !v.materia) { const m = materiaSugerida(); if (m && D.ajustes.materias.includes(m)) s.materia = [m, 'La clase de ahorita']; }
    if (que === 'tarea' && !v.fecha) { const m = v.materia || (s.materia && s.materia[0]), f = m && proximaClase(m); if (f) s.fecha = [f, `Tu próxima clase de ${m}`]; }
    if (PASADAS.includes(que) && !v.fecha) s.fecha = [hoyIso(), 'Hoy'];
    if (['salida', 'entrada', 'meDeben', 'debo'].includes(que) && !v.cuenta && D.cuentas[0]) s.cuenta = [D.cuentas[0].id, ''];
    return s;
  }
  function hojaMas(texto0 = '') {
    let que = null, forzado = null, propio = {}, val = {}, nueva = null; const fotos = [];
    abrirHoja(`<h3>¿Qué anotas?</h3>
      <input class="campo una" id="una" maxlength="300" enterkeyhint="done" autocomplete="off" value="${esc(texto0)}" placeholder="Ej. examen de química el viernes" aria-label="Escríbelo como lo dirías" aria-describedby="una-tip">
      <p class="tenue una-tip" id="una-tip">Escríbelo como lo dirías, o díctalo con el micrófono de tu teclado.</p>
      <div id="una-zona"><div class="opciones-mas entra" id="una-op">
      <button data-n="salida"><span class="dot rojo">−$</span>Gasto</button><button data-n="entrada"><span class="dot">+$</span>Entrada</button>
      <button data-n="tarea"><span class="dot">✓</span>Tarea</button><button data-n="pendiente"><span class="dot">○</span>Pendiente</button>
      <button data-n="deuda"><span class="dot">⇄</span>Préstamo o deuda</button><button data-n="cumple"><span class="dot">*</span>Cumpleaños</button>
      <button data-n="calif"><span class="dot">10</span>Calificación</button><button data-n="estudiar"><span class="dot">25</span>Estudiar</button></div>
      <div id="una-ficha" hidden><div class="pastillas desliza" id="una-que" role="group" aria-label="Qué es">${QUE.map(([v, t]) => `<button class="pastilla" data-v="${v}" aria-pressed="false">${t}</button>`).join('')}</div>
        <div id="una-campos"></div><div class="acciones pegado"><button class="btn" id="una-ok">Anotar</button></div></div></div>`, c => {
      const inp = $('#una', c), op = $('#una-op', c), ficha = $('#una-ficha', c), zona = $('#una-zona', c), caja = $('#una-campos', c);
      op.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (!b) return; cerrarHoja(); setTimeout(() => nuevo(b.dataset.n), 340); });
      const opc = (l, sel, vacio) => `${vacio != null ? `<option value="">${vacio}</option>` : ''}${l.map(([v, t]) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(t)}</option>`).join('')}`;
      const control = k => { const id = `id="una-${k}" data-k="${k}"`;
        if (k === 'materia') return `<select class="campo selector" ${id}></select>`;
        if (k === 'categoria') return `<select class="campo selector" ${id}>${opc((D.categorias[que] || []).map(x => [x, x]), '', 'Elige')}</select>`;
        if (k === 'cuenta') return `<select class="campo selector" ${id}>${opc(D.cuentas.map(x => [x.id, x.nombre]), '', que === 'meDeben' || que === 'debo' ? 'No movió dinero' : null)}</select>`;
        if (k === 'mes') return `<select class="campo selector" ${id}>${opc(MESES.map((m, i) => [String(i + 1), m]), '', 'Elige')}</select>`;
        if (k === 'fecha' || k === 'limite') return `<input class="campo" type="date" ${id} ${k === 'limite' || !PASADAS.includes(que) ? `min="${hoyIso()}"` : `max="${hoyIso()}"`}>`;
        if (k === 'monto' || k === 'valor' || k === 'dia') return `<input class="campo" inputmode="${k === 'dia' ? 'numeric' : 'decimal'}" ${id} autocomplete="off" placeholder="${k === 'monto' ? '$0' : k === 'dia' ? '1 a 31' : `0 a ${D.ajustes.escala}`}">`;
        return `<input class="campo" ${id} maxlength="${{ quien: 50, nombre: 40, nota: 120, texto: que === 'pendiente' ? 200 : 300 }[k]}" autocomplete="off" placeholder="${CAMPOS[que].find(x => x[0] === k)[2] ? '' : 'Opcional'}">`; };
      // cada campo tiene su punto: prendido si salió de lo que escribiste, apagado si es una propuesta y rojo si falta
      const pintar = () => {
        const t = inp.value.trim(), hay = t.length >= 3; if (hay === ficha.hidden) { zona.style.minHeight = `${zona.offsetHeight}px`; ficha.hidden = !hay; op.hidden = hay; op.classList.remove('entra'); }
        if (!hay) { que = forzado = null; propio = {}; return; }
        const r = entender(t, forzado); nueva = r.nueva ? r.materia : null;
        if (r.que !== que) {
          const antes = que; que = r.que; delete propio.categoria; // las de gastos y las de entradas son distintas
          caja.innerHTML = CAMPOS[que].map(([k, et], i) => (k === 'fotos' ? `<div class="una-f" data-f="fotos" style="--k:${i}"><i aria-hidden="true"></i><span>${et}</span>${campoFotos(fotos)}</div>` : `<div class="una-f" data-f="${k}" style="--k:${i}"><i aria-hidden="true"></i><label for="una-${k}">${et}<small id="una-${k}-n"></small></label>${control(k)}</div>`)).join('');
          caja.className = antes ? 'cambia' : ''; if ($('.fotos', caja)) conectarFotos($('.fotos', caja), fotos);
          $$('#una-que .pastilla', c).forEach(b => { const on = b.dataset.v === que; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', String(on)); if (on) { const cinta = $('#una-que', c); cinta.scrollTo({ left: b.offsetLeft - cinta.offsetLeft - 60, behavior: menosMov || !antes ? 'auto' : 'smooth' }); } });
          $('#una-ok', c).textContent = `Anotar ${{ salida: 'gasto', entrada: 'entrada', meDeben: 'préstamo', debo: 'deuda' }[que] || QUE.find(x => x[0] === que)[1].toLowerCase()}`;
        }
        const sel = $('#una-materia', c); if (sel && sel.dataset.nueva !== (nueva || '')) { sel.dataset.nueva = nueva || ''; const l = D.ajustes.materias.map(m => [m, m]); if (nueva) l.push([nueva, `Nueva: ${nueva}`]); sel.innerHTML = opc(l, '', 'Elige'); }
        const dicho = { ...r, ...propio }, prop = proponer(que, dicho); val = {};
        for (const [k, , oblig] of CAMPOS[que]) {
          if (k === 'fotos') continue; const el = $(`#una-${k}`, c), fila = el.parentElement, tiene = dicho[k] != null && dicho[k] !== '', sug = !tiene && !(k in propio) && prop[k];
          const v = tiene ? dicho[k] : sug ? sug[0] : ''; val[k] = v; if (el !== document.activeElement && el.value !== String(v)) el.value = String(v);
          const estado = v !== '' && tiene ? 'dicho' : v !== '' ? 'propuesto' : oblig ? 'falta' : ''; if (fila.dataset.e !== estado) fila.dataset.e = estado;
          if (estado === 'falta') el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); el.setAttribute('aria-describedby', `una-${k}-n`);
          const dia = (k === 'fecha' || k === 'limite') && FECHA.test(v) ? larga(deIso(v)) : '';
          $(`#una-${k}-n`, c).textContent = estado === 'falta' ? 'Falta' : sug && sug[1] && sug[1] !== 'Hoy' ? `${sug[1]}: ${dia ? dia.toLowerCase() : v}` : dia || (k === 'materia' && nueva && v === nueva ? 'Se agrega a tus materias' : '');
        }
      };
      const campoQueFalta = () => { const x = CAMPOS[que].find(([k, , oblig]) => oblig && (val[k] == null || String(val[k]).trim() === '')); return x && $(`#una-${x[0]}`, c); };
      let tb = 0; inp.oninput = () => { clearTimeout(tb); tb = setTimeout(pintar, 70); };
      inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(tb); pintar(); if (que) (campoQueFalta() || $('#una-ok', c)).focus(); } }; // la palomita del teclado lo cierra para que revises; no guarda
      $('#una-que', c).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; vibra(5); forzado = b.dataset.v; pintar(); };
      const cambio = e => { const k = e.target.dataset.k; if (!k) return; propio[k] = k === 'monto' || k === 'valor' ? e.target.value.trim() : e.target.value; pintar(); };
      caja.oninput = cambio; caja.onchange = cambio;
      $('#una-ok', c).onclick = e => {
        clearTimeout(tb); pintar(); const el = campoQueFalta(); if (el) { el.focus(); return error(`Falta: ${CAMPOS[que].find(x => x[0] === el.dataset.k)[1].toLowerCase()}.`); }
        const mal = guardarLinea(que, val, { nueva, fotos }); if (mal) return error(mal); vibra(12); chispas(e.target);
      };
      if (texto0) pintar();
    });
  }
  // guarda con las mismas reglas que cada formulario; devuelve el error si algo no cuadra
  function guardarLinea(que, v, { nueva, fotos }) {
    const id = uid(), hoy = hoyIso(), t = x => String(v[x] ?? '').trim(), monto = leerMonto(t('monto')), fecha = t('fecha') || null; let dice = '', quitar, luego = null;
    const lista = { tarea: 'tareas', examen: 'tareas', pendiente: 'pendientes', salida: 'movs', entrada: 'movs', meDeben: 'deudas', debo: 'deudas', calif: 'calificaciones', cumple: 'personas' }[que];
    if (PASADAS.includes(que) && fecha > hoy) return 'La fecha no puede ser después de hoy.';
    if (['tarea', 'examen', 'pendiente'].includes(que) && fecha && fecha < hoy) return 'Esa fecha ya pasó.';
    if ('monto' in v && !(monto > 0)) return 'Escribe una cantidad, por ejemplo 150 o 85.50';
    if ((que === 'tarea' || que === 'examen' || que === 'calif') && nueva && v.materia === nueva && !D.ajustes.materias.includes(nueva)) D.ajustes.materias.push(nueva.slice(0, 40));
    if (lista === 'tareas') { D.tareas.push({ id, materia: v.materia, texto: t('texto'), tipo: que, fecha, hecha: false, creada: Date.now(), ...(fotos.length && { fotos: fotos.splice(0) }) }); dice = `${que === 'examen' ? 'Examen anotado' : 'Anotada'} para ${cuando(fecha)}.`; }
    else if (que === 'pendiente') { D.pendientes.push({ id, texto: t('texto'), fecha, hecha: false, hechaEn: null, creada: Date.now() }); dice = fecha ? `Anotado para ${cuando(fecha)}.` : 'Anotado.'; }
    else if (lista === 'movs') {
      D.movs.push({ id, tipo: que, monto, cuenta: v.cuenta, nota: t('nota'), fecha, creado: Date.now(), categoria: v.categoria }); olvidarCalculos();
      const s = saldo(v.cuenta), tp = que === 'salida' ? topeCon(v.categoria, fecha, 0) : null;
      dice = `Anotado. En ${nombreCuenta(v.cuenta)} quedan ${pesos(s)}.${tp && tp.pct >= .8 ? ` ${v.categoria}: ${textoQueda(tp)}.` : ''}`;
      if (s < 0) luego = `Ojo: ${nombreCuenta(v.cuenta)} quedó en negativo. Revisa el saldo inicial en Ajustes.`;
    } else if (lista === 'deudas') {
      const limite = t('limite') || null; if (limite && limite < fecha) return 'La fecha para pagar no puede ser antes del préstamo.';
      D.deudas.push({ id, tipo: que, creada: Date.now(), quien: t('quien'), monto, nota: t('nota'), fecha, limite });
      if (v.cuenta) D.movs.push({ id: uid(), tipo: que === 'meDeben' ? 'prestar' : 'prestamo', monto, cuenta: v.cuenta, deuda: id, nota: '', fecha, creado: Date.now() });
      dice = que === 'meDeben' ? `Anotado: ${t('quien')} te debe ${pesos(monto)}.` : `Anotado: le debes ${pesos(monto)} a ${t('quien')}.`;
    } else if (que === 'calif') {
      const valor = leerMonto(t('valor')); if (!(valor >= 0) || valor > D.ajustes.escala) return `Escribe una calificación del 0 al ${D.ajustes.escala}.`;
      D.calificaciones.push({ id, materia: v.materia, nombre: t('nombre'), valor, peso: null, fecha }); dice = `${v.materia}: promedio ${fmtCalif(promedioDe(D.calificaciones.filter(y => y.materia === v.materia)))}.`;
    } else {
      const dia = Number(t('dia')), mes = Number(v.mes), max = new Date(2024, mes, 0).getDate(); if (!(Number.isInteger(dia) && dia >= 1 && dia <= max)) return `${mayus(MESES[mes - 1])} tiene días del 1 al ${max}.`;
      D.personas.push({ id, nombre: t('quien'), dia, mes, anio: null, relacion: '', ideas: '' }); dice = `Anotado: ${t('quien')}, ${dia} de ${MESES[mes - 1]}.`;
    }
    guardar(); marcarRecien(id); cerrarHoja();
    quitar = () => { D[lista] = D[lista].filter(x => x.id !== id); if (lista === 'deudas') D.movs = D.movs.filter(m => m.deuda !== id); guardar(); refrescar(); };
    aviso(dice, { texto: 'Deshacer', accion: quitar }); if (luego) avisoLuego(luego, 6200); setTimeout(refrescar, 340);
    return null;
  }
