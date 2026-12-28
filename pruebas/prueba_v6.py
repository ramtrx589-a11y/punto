"""Pruebas de Punto v6: copias automáticas, «¿cuánto necesito sacar?», límites por categoría, entregas de Moodle, avisos,
paneles de Hoy y movimiento. Los números se comparan contra un cálculo hecho aquí, aparte de la app. Datos ficticios.
Uso: python pruebas/prueba_v6.py http://localhost:8077/ [http://localhost:8070/ con la versión 5, para probar que los datos abren en las dos]"""
import asyncio, functools, http.server, json, math, os, re, shutil, subprocess, sys, tempfile, threading
from playwright.async_api import async_playwright
U = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8077/'
U_V5 = sys.argv[2] if len(sys.argv) > 2 else None
AQUI = os.path.dirname(os.path.abspath(__file__))
DIA = '2026-12-20'
CONTRASTE = re.search(r'CONTRASTE = r"""(.*?)"""', open(os.path.join(AQUI, 'prueba_v2.py'), encoding='utf-8').read(), re.S).group(1)  # la misma medición que en v2
RES = []
def ok(nombre, cond, extra=''):
    RES.append((nombre, bool(cond))); print(('PASA ' if cond else 'FALLA') + ' · ' + nombre + (f' — {extra}'.replace('\n', ' ') if extra else ''), flush=True)
DEMO = subprocess.run(['node', os.path.join(AQUI, 'datos-demo.mjs'), DIA], capture_output=True, check=True).stdout.decode('utf-8')
COPIAS = """() => new Promise(ok => { const r = indexedDB.open('punto-copias'); r.onsuccess = () => { const b = r.result; if (!b.objectStoreNames.contains('copias')) { b.close(); return ok([]); }
  const q = b.transaction('copias').objectStore('copias').getAll(); q.onsuccess = () => { b.close(); ok(q.result.map(c => ({ id: c.id, motivo: c.motivo, dia: c.dia, tareas: c.datos.tareas.length, movs: c.datos.movs.length }))); }; }; r.onerror = () => ok(null); })"""
DESBORDE = "document.documentElement.scrollWidth - document.documentElement.clientWidth"

async def nuevo(b, datos=DEMO, url=U, fecha=f'{DIA}T13:30:00-06:00', **kw):
    o = dict(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='es-MX', timezone_id='America/Mexico_City', accept_downloads=True); o.update(kw)
    ctx = await b.new_context(**o)
    if datos: await ctx.add_init_script("if (!localStorage.getItem('__v6')) { localStorage.setItem('punto-datos', " + json.dumps(datos if isinstance(datos, str) else json.dumps(datos)) + "); localStorage.setItem('__v6', '1'); }")
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('ERR ' + str(e))); pg.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and errs.append('CON ' + m.text))
    if fecha: await pg.clock.set_fixed_time(fecha)
    await pg.goto(url); await pg.wait_for_timeout(1000)
    return ctx, pg, errs
def con(**cambios):
    d = json.loads(DEMO)
    for k, v in cambios.items(): d[k] = {**d[k], **v} if isinstance(v, dict) and isinstance(d.get(k), dict) else v
    return d
def pesos(n):
    c = round(abs(n) * 100); return ('-' if n < 0 else '') + '$' + f'{c // 100:,}' + (f'.{c % 100:02d}' if c % 100 else '')
def archivo(nombre, texto):
    r = os.path.join(tempfile.mkdtemp(prefix='punto-v6-'), nombre)
    with open(r, 'wb') as f: f.write(texto.encode('utf-8'))
    return r

async def copias(b):
    ctx, pg, errs = await nuevo(b); esp = pg.wait_for_timeout
    await esp(1500); c = await pg.evaluate(COPIAS)
    ok('copias: al abrir se guarda sola la del día', len(c) == 1 and c[0]['id'] == f'dia-{DIA}' and c[0]['movs'] == len(json.loads(DEMO)['movs']), str(c))
    await pg.reload(); await esp(2400)
    ok('copias: abrir otra vez el mismo día no la repite', len(await pg.evaluate(COPIAS)) == 1)
    ok('copias: la base de tus datos no cambió de versión (la v5 la puede abrir)', await pg.evaluate("new Promise(ok => { const r = indexedDB.open('punto'); r.onsuccess = () => { const v = r.result.version; r.result.close(); ok(v); }; })") == 1)
    antes = await pg.evaluate("JSON.stringify([PUNTO.datos.tareas, PUNTO.datos.movs, PUNTO.datos.deudas, PUNTO.datos.personas])")
    chico = con(tareas=json.loads(DEMO)['tareas'][:1], movs=[], deudas=[], personas=[])
    await pg.click('#a-ajustes'); await esp(600)
    await pg.set_input_files('#cargar', archivo('respaldo.json', json.dumps(chico))); await esp(600); await pg.click('#si'); await esp(900)
    ok('copias: cargar un respaldo guarda antes cómo estaba todo', any(x['motivo'] == 'cargar' and x['movs'] == len(json.loads(DEMO)['movs']) for x in await pg.evaluate(COPIAS)) and await pg.evaluate('PUNTO.datos.movs.length') == 0)
    await pg.click('#a-ajustes'); await esp(700)
    await pg.locator('#copias-txt').scroll_into_view_if_needed(); await pg.wait_for_timeout(200)
    ok('copias: la tira de Ajustes prende el día de hoy en rojo', await pg.locator('.copias-tira i.hoy.on').count() == 1 and '2 copias guardadas' in await pg.inner_text('#copias-txt'), await pg.inner_text('#copias-txt'))
    await pg.click('#ver-copias'); await esp(600); await pg.locator('.copia', has_text='Antes de cargar').click(); await esp(800)
    txt = await pg.inner_text('.antes-despues'); ok('copias: antes de regresar compara cómo estás y cómo quedarías', '1 tarea' in txt and 'movimientos' in txt, txt.replace('\n', ' '))
    await pg.click('#si'); await esp(900)
    ok('copias: regresar deja tareas, dinero, deudas y cumpleaños exactamente como estaban', await pg.evaluate("JSON.stringify([PUNTO.datos.tareas, PUNTO.datos.movs, PUNTO.datos.deudas, PUNTO.datos.personas])") == antes)
    await pg.click('#aviso button'); await esp(500)
    ok('copias: y se puede deshacer', await pg.evaluate('PUNTO.datos.movs.length') == 0)
    # borrar todo
    await pg.click('#a-ajustes'); await esp(500); await pg.click('#borrar-todo'); await esp(600); await pg.click('#si'); await esp(900)
    ok('copias: «Borrar todo» también guarda una antes', await pg.evaluate('PUNTO.datos.tareas.length') == 0 and any(x['motivo'] == 'borrar' for x in await pg.evaluate(COPIAS)))
    await pg.reload(); await esp(2400); n0 = len(await pg.evaluate(COPIAS))
    ok('copias: con la app vacía no se guardan copias en blanco', all(x['tareas'] + x['movs'] > 0 for x in await pg.evaluate(COPIAS)), str(n0))
    # límite: quedan 14 del día y 6 de antes, siempre las más nuevas
    await pg.evaluate("""() => new Promise(ok => { const r = indexedDB.open('punto-copias'); r.onsuccess = () => { const t = r.result.transaction('copias', 'readwrite'), s = t.objectStore('copias'); s.clear();
      for (let i = 1; i <= 20; i++) { const d = new Date(2026, 10, i), f = `2026-11-${String(i).padStart(2, '0')}`; s.put({ id: 'dia-' + f, t: d.getTime(), dia: f, motivo: 'diaria', datosT: 1, datos: PUNTO.datos }); s.put({ id: 'antes-' + i, t: d.getTime() + 1, dia: f, motivo: 'cargar', datosT: 1, datos: PUNTO.datos }); }
      t.oncomplete = () => { r.result.close(); ok(); }; }; })""")
    await pg.click('#a-ajustes'); await esp(500); await pg.set_input_files('#cargar', archivo('r.json', DEMO)); await esp(600); await pg.click('#si'); await esp(700)  # la app está vacía: no crea copia, pero ahora sí hay datos
    await pg.reload(); await esp(2400); await pg.click('#a-ajustes'); await esp(500); await pg.set_input_files('#cargar', archivo('r.json', DEMO)); await esp(600); await pg.click('#si'); await esp(900)
    c = await pg.evaluate(COPIAS); dia, otras = [x for x in c if x['motivo'] == 'diaria'], [x for x in c if x['motivo'] != 'diaria']
    ok('copias: no crecen sin fin (14 del día y 6 de antes) y se van las más viejas', len(dia) == 14 and len(otras) == 6 and f'dia-{DIA}' in [x['id'] for x in dia] and 'dia-2026-11-01' not in [x['id'] for x in dia] and 'antes-20' in [x['id'] for x in otras] and 'antes-1' not in [x['id'] for x in otras], f'{len(dia)} y {len(otras)}')
    await pg.click('#a-ajustes'); await esp(500); await pg.click('#borrar-todo'); await esp(600); await pg.click('#si-copias'); await esp(900)
    ok('copias: «Borrar todo y también las copias» no deja nada', len(await pg.evaluate(COPIAS)) == 0 and await pg.evaluate('PUNTO.datos.movs.length') == 0)
    ok('copias: sin errores', not errs, str(errs[:3])); await ctx.close()
    # si no se puede guardar la copia, no se borra a ciegas
    ctx, pg, errs = await nuevo(b); esp = pg.wait_for_timeout; await esp(1500)
    await pg.evaluate("(() => { IDBObjectStore.prototype.put = () => { throw new DOMException('lleno', 'QuotaExceededError'); }; })()")
    await pg.click('#a-ajustes'); await esp(500); await pg.click('#borrar-todo'); await esp(600); await pg.click('#si'); await esp(700)
    ok('copias: si el celular no deja guardar la copia, pregunta antes de seguir', 'No se pudo guardar la copia' in await pg.inner_text('#hoja') and await pg.evaluate('PUNTO.datos.movs.length') > 0)
    await ctx.close()
    # el candado que tienes puesto no se cambia al regresar
    d = con(ajustes={'pin': None}); ctx, pg, errs = await nuevo(b, d); esp = pg.wait_for_timeout; await esp(1500)
    await pg.evaluate("PUNTO.datos.ajustes.pin = { sal: 'x', hash: 'y' }"); await pg.click('#a-ajustes'); await esp(500); await pg.click('#ver-copias'); await esp(600); await pg.click('.copia >> nth=0'); await esp(700); await pg.click('#si'); await esp(800)
    ok('copias: regresar conserva tu PIN actual', await pg.evaluate("PUNTO.datos.ajustes.pin && PUNTO.datos.ajustes.pin.hash") == 'y'); await ctx.close()

def necesita(vals, meta, vale=None, pesos_=None):  # cálculo aparte: se despeja de la suma, no se usa el código de la app
    if pesos_: return (meta * 100 - sum(v * p for v, p in zip(vals, pesos_))) / (100 - sum(pesos_))
    if vale: return (meta - sum(vals) / len(vals) * (1 - vale / 100)) / (vale / 100)
    return meta * (len(vals) + 1) - sum(vals)
def arriba(x): return f'{math.ceil(x * 10 - 1e-6) / 10:g}'
async def calculadora(b):
    k = lambda m, v, p=None, i=0: {'id': f'k{m}{i}', 'materia': m, 'nombre': f'P{i}', 'valor': v, 'peso': p, 'fecha': '2026-12-01'}
    cal = [k('Química', 58, i=1), k('Química', 47, i=2), k('Inglés', 90, 30, 1), k('Inglés', 70, 30, 2), k('Español', 20, 80, 1), k('Tecno', 80, 60, 1), k('Tecno', 50, 40, 2), k('Ciencias', 95, i=1), k('Ciencias', 100, i=2)]
    ctx, pg, errs = await nuevo(b, con(calificaciones=cal)); esp = pg.wait_for_timeout
    async def abrir(m):
        if await pg.locator('#hoja.abierta').count(): await pg.click('.hoja-cerrar'); await esp(450)
        await pg.click(f'.materia-calif[data-m="{m}"]'); await esp(500)
    leer = lambda: pg.evaluate("[document.querySelector('#ne-num').textContent, document.querySelector('#ne-txt').textContent, document.querySelectorAll('#ne-regla i.on').length]")
    await pg.click('.barra [data-ir=tareas]'); await esp(600); await pg.click('#t-lista [data-v=calif]'); await esp(700)
    esperado = arriba(necesita([58, 47], 60)); ok('necesito: la lista avisa cuánto falta para pasar si vas abajo', f'para pasar necesitas {esperado}' in (await pg.inner_text('.materia-calif[data-m="Química"]')).lower(), esperado)
    ok('necesito: las materias que van bien no traen esa nota', await pg.locator('.materia-calif[data-m="Ciencias"] .pista').count() == 0)
    await abrir('Química'); r = await leer(); ok('necesito: sin porcentajes, la que sigue cuenta igual que las demás', r[0] == esperado, f'{r} · esperado {esperado}')
    ok('necesito: la regla de puntos prende lo que corresponde', r[2] == math.ceil(float(esperado) / 100 * 25 - 1e-6), str(r[2]))
    await pg.evaluate("(() => { const r = document.querySelector('#ne-vale'); r.value = 40; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); })()"); r = await leer()
    ok('necesito: diciendo que el final vale 40%', r[0] == arriba(necesita([58, 47], 60, 40)), f'{r[0]} · {arriba(necesita([58, 47], 60, 40))}')
    v = float(r[0]); ok('necesito: con esa calificación sí se llega a la meta (comprobado al revés)', (58 + 47) / 2 * .6 + v * .4 >= 60 - 1e-9 and (58 + 47) / 2 * .6 + (v - .1) * .4 < 60)
    await pg.click('#ne-meta [data-v="0.9"]'); r = await leer(); ok('necesito: una meta imposible se dice claro y hasta dónde llegas', 'No alcanza' in r[1] and '71.5' in r[1] and r[2] == 25, r[1])
    await abrir('Inglés'); r = await leer(); ok('necesito: con porcentajes usa lo que falta calificar (40%)', r[0] == arriba(necesita([90, 70], 60, None, [30, 30])) and '40%' in await pg.inner_text('.ne-nota'), str(r))
    await pg.click('#ne-meta [data-v="0.8"]'); r = await leer(); ok('necesito: y para terminar con 80', r[0] == arriba(necesita([90, 70], 80, None, [30, 30])), str(r))
    await abrir('Tecno'); r = await leer(); ok('necesito: con el 100% calificado ya no pide nada', 'Ya está calificado el 100%' in r[1] and 'sí alcanza' in r[1], r[1])
    await abrir('Ciencias'); r = await leer(); ok('necesito: si ya vas muy bien, dice lo que falta sin pasarse de la escala', r[0] == '0' and 'aunque saques 0' in r[1] if necesita([95, 100], 60) <= 0 else r[0] == arriba(necesita([95, 100], 60)), str(r))
    await pg.click('.hoja-cerrar'); await esp(450); await pg.reload(); await esp(1200); f = await pg.evaluate("PUNTO.datos.finales"); ok('necesito: recuerda tu meta y lo que vale el final', f.get('Química') == {'vale': 40, 'meta': .9} and f.get('Inglés', {}).get('meta') == .8 and 'Tecno' not in f, str(f))
    await pg.click('#a-ajustes'); await esp(500); await pg.click('#escala [data-v="10"]'); await esp(500); await pg.click('.barra [data-ir=tareas]'); await esp(500); await pg.click('#t-lista [data-v=calif]'); await esp(600); await abrir('Química'); r = await leer()
    ok('necesito: con escala del 0 al 10 la meta se convierte sola', 'No alcanza' in r[1] and '7.1' in r[1], str(r))
    ok('necesito: sin errores', not errs, str(errs[:3])); await ctx.close()

async def limites(b):
    ctx, pg, errs = await nuevo(b); esp = pg.wait_for_timeout; movs = json.loads(DEMO)['movs']
    gasto = lambda c: sum(m['monto'] for m in movs if m['tipo'] == 'salida' and m['categoria'] == c and m['fecha'].startswith('2026-12'))
    cats = sorted({m['categoria'] for m in movs if m['tipo'] == 'salida' and m['fecha'].startswith('2026-12')}, key=lambda c: -gasto(c)); A, B = cats[0], cats[1]
    topeA, topeB = gasto(A) + 100, gasto(B) - 10
    await pg.click('.barra [data-ir=dinero]'); await esp(700); ok('límites: sin ninguno no hay panel vacío, solo el botón para ponerlos', await pg.locator('#limites').count() == 0 and await pg.locator('#lim-poner').count() == 1)
    await pg.click('#lim-poner'); await esp(700)
    await pg.fill(f'[data-cat="{A}"]', 'abc'); await pg.click('#lim-ok'); await esp(200); ok('límites: no acepta algo que no es cantidad', await pg.locator('#hoja.abierta').count() == 1 and await pg.evaluate('Object.keys(PUNTO.datos.limites).length') == 0)
    await pg.fill(f'[data-cat="{A}"]', str(topeA)); await pg.fill(f'[data-cat="{B}"]', str(topeB)); ok('límites: suma lo que llevas puesto', pesos(topeA + topeB) in await pg.inner_text('#lim-suma'), await pg.inner_text('#lim-suma'))
    await pg.click('#lim-ok'); await esp(1000); a, bt = await pg.inner_text(f'[data-lim="{A}"]'), await pg.inner_text(f'[data-lim="{B}"]')
    ok('límites: dice lo que te queda este mes (comparado con una suma aparte)', f'te quedan {pesos(100)}' in a and f'de {pesos(topeA)}' in a, a.replace('\n', ' '))
    ok('límites: y por cuánto te pasaste', f'te pasaste por {pesos(10)}' in bt and await pg.locator(f'[data-lim="{B}"].lleno').count() == 1, bt.replace('\n', ' '))
    n = await pg.locator(f'[data-lim="{A}"] .medidor .on').count(); ok('límites: el medidor prende un punto por cada 1/24', n == round(gasto(A) / topeA * 24), str(n))
    await pg.click('[data-mov=salida]'); await esp(600); await pg.fill('#v-monto', '60'); await pg.click(f'#v-cat [data-v="{A}"]'); t = await pg.inner_text('#v-tope')
    ok('límites: al anotar un gasto te dice cuánto te quedaría', f'te quedan {pesos(40)}' in t, t)
    await pg.fill('#v-monto', '130'); ok('límites: …y si con ese gasto te pasas', f'te pasaste por {pesos(30)}' in await pg.inner_text('#v-tope') and 'pasado' in await pg.get_attribute('#v-tope', 'class'))
    await pg.fill('#v-monto', '60'); await pg.click('#v-ok'); await esp(900); ok('límites: al guardar avisa que ya casi', f'{A}: te quedan {pesos(40)}' in await pg.inner_text('#aviso'), await pg.inner_text('#aviso'))
    ok('límites: el gasto nuevo entra resaltado en su lugar', await pg.locator('.mov.recien').count() == 1)
    await pg.click('.mov.recien'); await esp(700); ok('límites: al editar un gasto no lo cuenta dos veces', f'te quedan {pesos(40)}' in await pg.inner_text('#v-tope'), await pg.inner_text('#v-tope')); await pg.click('.hoja-cerrar'); await esp(500)
    await pg.click('.barra [data-ir=hoy]'); await esp(800); await pg.locator('.lim-hoy').scroll_into_view_if_needed(); await esp(200); h = await pg.inner_text('.lim-hoy'); ok('límites: en Hoy salen los que están por acabarse', A in h and B in h, h.replace('\n', ' '))
    # ritmo del mes
    await pg.click('.barra [data-ir=dinero]'); await esp(800); g = sum(m['monto'] for m in movs if m['tipo'] == 'salida' and m['fecha'].startswith('2026-12')) + 60
    ok('ritmo: calcula en cuánto terminas el mes si sigues igual', pesos(round(g / 20 * 31)) in await pg.inner_text('.presupuesto'), f'{pesos(round(g / 20 * 31))} · {(await pg.inner_text(".presupuesto")).split(chr(10))[-1]}')
    ok('ritmo: un punto por día del mes', await pg.locator('.ritmo circle').count() == 31 and await pg.locator('.ritmo .va').count() == 11)
    await pg.click('#ojo'); await esp(500); ok('límites: con las cantidades ocultas no se ve ninguna', '$' not in (await pg.inner_text('#vista')).replace('$•••', ''))
    ok('límites: sin errores', not errs, str(errs[:3])); await ctx.close()

def ics(eventos, fin='\r\n'):
    l = ['BEGIN:VCALENDAR', 'METHOD:PUBLISH', 'PRODID:-//Moodle Pty Ltd//NONSGML Moodle Version 2024100700//EN', 'VERSION:2.0']
    for uid, titulo, ini, curso in eventos:
        l += ['BEGIN:VEVENT', f'UID:{uid}@moodle.ejemplo.mx', f'SUMMARY:{titulo}', 'DESCRIPTION:Texto con \\, comas\\n y renglones', 'CLASS:PUBLIC', 'LAST-MODIFIED:20261201T000000Z', 'DTSTAMP:20261220T000000Z', f'DTSTART{ini}', f'DTEND{ini}'] + ([f'CATEGORIES:{curso}'] if curso else []) + ['END:VEVENT']
    l.append('END:VCALENDAR'); return fin.join(x if len(x) <= 74 else fin.join([x[:74]] + [' ' + x[i:i + 73] for i in range(74, len(x), 73)]) for x in l)
LARGO = 'Entrega de un proyecto con un nombre muy largo que Moodle parte en dos renglones porque pasa de setenta y cinco letras'
EV = [(1, 'Tarea 4: ecuaciones is due', ':20261224T055900Z', 'MAT3-2026B'), (2, 'Examen parcial closes', ':20261228T200000Z', 'MAT3-2026B'), (3, 'Examen parcial opens', ':20261227T140000Z', 'MAT3-2026B'),
      (4, LARGO + ' is due', ':20261226T060000Z', 'BIOLOGIA AVANZADA'), (5, 'Ensayo\\, segunda parte is due', ';VALUE=DATE:20261230', 'ESPAÑOL II'), (6, 'Vieja is due', ':20261201T055900Z', 'MAT3-2026B'),
      (7, '<img src=x onerror=window.__hack=1> is due', ':20270105T180000Z', '<b>x</b>'), (8, 'Junta general', ':20270106T180000Z', None)]
async def moodle(b):
    ctx, pg, errs = await nuevo(b); esp = pg.wait_for_timeout; n0 = len(json.loads(DEMO)['tareas'])
    async def abrir(texto, nombre='calendario.ics'):
        if await pg.locator('#hoja.abierta').count(): await pg.click('.hoja-cerrar'); await esp(450)
        await pg.click('#traer-moodle'); await esp(500); await pg.set_input_files('#tr-archivo', archivo(nombre, texto)); await esp(900)
    await pg.click('.barra [data-ir=tareas]'); await esp(700)
    await pg.click('#traer-moodle'); await esp(500); ok('Moodle: lleva a la página de exportar de tu Moodle', await pg.get_attribute('#tr-abrir', 'href') == 'https://moodlesanjose.sems.udg.mx/calendar/export.php'); await pg.click('.hoja-cerrar'); await esp(450)
    await abrir('hola, no soy un calendario', 'nota.txt'); ok('Moodle: un archivo que no es se rechaza sin tocar nada', 'no es un calendario' in await pg.inner_text('#aviso') and await pg.evaluate('PUNTO.datos.tareas.length') == n0)
    await abrir(ics(EV)); filas = await pg.locator('.el-fila').all_inner_texts(); todo = ' | '.join(f.replace('\n', ' ') for f in filas)
    ok('Moodle: enseña lo que trae antes de guardar', len(filas) == 7 and await pg.evaluate('PUNTO.datos.tareas.length') == n0 and '1 ya pasó' in await pg.inner_text('#el-resumen'), todo[:200])
    fila = lambda t: next((f for f in filas if t in f), '')
    ok('Moodle: la hora UTC se pasa a la de tu celular (23:59 del 23, no el 24)', 'Mié 23' in fila('ecuaciones') and 'a las 23:59' in fila('ecuaciones'), fila('ecuaciones'))
    ok('Moodle: lo que vence a las 0:00 se pone un día antes', 'Vie 25' in fila('proyecto con un nombre') and '12 de la noche' in fila('proyecto con un nombre'), fila('proyecto con un nombre'))
    ok('Moodle: une los renglones partidos y quita "is due"', LARGO in fila('proyecto con un nombre') and 'is due' not in todo)
    ok('Moodle: entiende las comas y las fechas sin hora', 'Ensayo, segunda parte' in todo and '30 dic' in fila('Ensayo'), fila('Ensayo'))
    marc = await pg.evaluate("[...document.querySelectorAll('.el-fila input')].map(i => [i.closest('.el-fila').innerText.split('\\n')[0], i.checked, (i.closest('.el-fila').querySelector('.tipo-ev') || {}).textContent])")
    ok('Moodle: reconoce el examen y no marca el aviso de "abre"', any(m[1] and m[2] == 'examen' for m in marc if 'Examen' in m[0]) and any(not m[1] for m in marc if 'Examen' in m[0]), str(marc[:4]))
    sel = await pg.evaluate("[...document.querySelectorAll('.selector')].map(s => s.selectedOptions[0].textContent)"); ok('Moodle: adivina la materia por el nombre del curso', 'Matemáticas' in sel and 'Español' in sel and any('Nueva materia: BIOLOGIA' in s for s in sel), str(sel))
    ok('Moodle: un nombre con código no se ejecuta', await pg.evaluate("!window.__hack && !document.querySelector('#hoja img')"))
    ok('Moodle: contraste y ancho correctos en esa hoja', not await pg.evaluate(CONTRASTE, '#hoja *') and await pg.evaluate("document.querySelector('.hoja-panel').scrollWidth <= document.querySelector('.hoja-panel').clientWidth"), str(await pg.evaluate(CONTRASTE, '#hoja *')))
    await pg.click('#el-ok'); await esp(1100); t = await pg.evaluate("PUNTO.datos.tareas.filter(t => t.moodle).map(t => [t.materia, t.texto, t.tipo, t.fecha])")
    ok('Moodle: crea las 6 entregas marcadas con su materia, tipo y fecha', len(t) == 6 and ['Matemáticas', 'Tarea 4: ecuaciones', 'tarea', '2026-12-23'] in t and ['Matemáticas', 'Examen parcial', 'examen', '2026-12-28'] in t and any(x[0] == 'BIOLOGIA AVANZADA' for x in t), str(t)[:260])
    ok('Moodle: no toca las tareas que ya tenías', await pg.evaluate('PUNTO.datos.tareas.length') == n0 + 6)
    await abrir(ics(EV)); ok('Moodle: traer el mismo archivo no repite nada', await pg.locator('.el-fila input:checked').count() == 0 and '6 ya las tenías' in await pg.inner_text('#el-resumen'), await pg.inner_text('#el-resumen'))
    ev2 = [(1, EV[0][1], ':20261227T055900Z', 'MAT3-2026B')] + EV[1:]; await abrir(ics(ev2, '\n')); f = await pg.inner_text('.el-fila:has(input:checked)')
    ok('Moodle: si el profe cambia la fecha, lo ofrece', 'Cambió de fecha' in f and 'ecuaciones' in f, f.replace('\n', ' ')); await pg.click('#el-ok'); await esp(1100)
    ok('Moodle: …y actualiza la tarea sin duplicarla', await pg.evaluate("PUNTO.datos.tareas.filter(t => t.texto.includes('ecuaciones')).map(t => t.fecha).join()") == '2026-12-26' and await pg.evaluate('PUNTO.datos.tareas.length') == n0 + 6)
    await pg.click('#aviso button'); await esp(400); ok('Moodle: se puede deshacer', await pg.evaluate("PUNTO.datos.tareas.find(t => t.texto.includes('ecuaciones')).fecha") == '2026-12-23')
    await pg.evaluate("(() => { const i = PUNTO.datos.tareas.findIndex(t => t.texto === 'Junta general'); PUNTO.datos.tareas.splice(i, 1); })()"); await abrir(ics(EV)); f = await pg.inner_text('.el-fila:has-text("Junta general")')
    ok('Moodle: una que borraste no vuelve sola', 'no está en tus tareas' in f and not await pg.locator('.el-fila:has-text("Junta general") input').is_checked(), f.replace('\n', ' '))
    ok('Moodle: sin errores', not errs, str(errs[:3])); await ctx.close()

async def avisos(b):
    # el texto del aviso, con fechas fijas
    ctx, pg, errs = await nuevo(b, None, fecha=None); mod = open(os.path.join(AQUI, '..', 'src', 'comun', 'agenda.js'), encoding='utf-8').read()
    res = lambda d, cuando: pg.evaluate("([m, d, c]) => (0, eval)('(() => {' + m + '; return AGENDA })()').resumen(d, new Date(c))", [mod, d, cuando])
    base = json.loads(DEMO); base['ajustes']['avisos'] = {'activo': True}
    r = await res(base, '2026-12-22T19:00:00'); ok('avisos: en la tarde habla de mañana', r['titulo'] == 'Mañana: examen de Química', str(r))
    r = await res(base, '2026-12-23T08:00:00'); ok('avisos: en la mañana habla de hoy', r['titulo'] == 'Hoy: examen de Química', str(r))
    r = await res(base, '2026-12-20T19:00:00'); ok('avisos: junta lo demás, lo de hoy que falta y el examen que viene', 'También:' in r['cuerpo'] and 'Para hoy te falta: entregar Inglés' in r['cuerpo'] and 'En 3 días: examen de Química' in r['cuerpo'], str(r))
    todos = [await res(base, f'2026-12-{d:02d}T{h}:00:00') for d in range(18, 32) for h in ('09', '20')]; ok('avisos: nunca llevan cantidades de dinero', not any(x and '$' in x['titulo'] + x['cuerpo'] for x in todos))
    d = json.loads(json.dumps(base)); d['ajustes']['avisos']['detalle'] = False; r = await res(d, '2026-12-20T19:00:00'); ok('avisos: sin detalle solo dice cuántas cosas', 'Química' not in str(r) and 'Matem' not in str(r) and 'cosas' in r['titulo'], str(r))
    d = json.loads(json.dumps(base)); d['ajustes']['avisos'].update(examenes=False, tareas=False, cumples=False, dinero=False); ok('avisos: sin nada que decir no molesta', await res(d, '2026-12-20T19:00:00') is None)
    d = json.loads(json.dumps(base)); d.update(tareas=[], pendientes=[], deudas=[], fijos=[], personas=[{'id': 'b', 'nombre': 'Bisiesta', 'dia': 29, 'mes': 2, 'anio': 2008}]); r = await res(d, '2027-02-28T08:00:00'); r2 = await res(d, '2028-02-28T08:00:00')
    ok('avisos: un 29 de febrero se avisa el 28 solo si el año no es bisiesto', r and 'Bisiesta' in r['titulo'] and r2 is None, f'{r} {r2}'); await ctx.close()
    # el camino completo: permiso, service worker, notificación
    hoy = subprocess.run(['node', os.path.join(AQUI, 'datos-demo.mjs')], capture_output=True, check=True).stdout.decode('utf-8')  # el service worker usa la fecha real
    ctx, pg, errs = await nuevo(b, hoy, fecha=None); esp = pg.wait_for_timeout; await ctx.grant_permissions(['notifications'], origin=U.rstrip('/')); await esp(2500)
    leer = lambda: pg.evaluate("navigator.serviceWorker.ready.then(r => r.getNotifications()).then(l => l.map(n => [n.title, n.body, n.tag]))")
    await pg.click('#a-ajustes'); await esp(600); ok('avisos: vienen apagados', await pg.get_attribute('#av-activo', 'aria-checked') == 'false' and await pg.locator('#av-probar').count() == 0)
    await pg.click('#av-activo'); await esp(1200); ok('avisos: se prenden con un toque y salen sus opciones', await pg.evaluate('PUNTO.datos.ajustes.avisos.activo') and await pg.locator('[data-aviso]').count() == 5)
    t = await pg.inner_text('#av-estado'); ok('avisos: dice la verdad si falta instalar la app', 'instala Punto' in t or 'Activados' in t, t)
    await pg.click('#av-probar'); await esp(1500); n = await leer(); ok('avisos: el de prueba sale de verdad como notificación', len(n) == 1 and n[0][2] == 'punto-resumen', f'{n} · {await pg.inner_text("#aviso")}')
    # despertar el service worker como lo hace Chrome, con la app cerrada de la vista
    cdp = await ctx.new_cdp_session(pg); regs = []; cdp.on('ServiceWorker.workerRegistrationUpdated', lambda e: regs.extend(e['registrations'])); await cdp.send('ServiceWorker.enable'); await esp(400)
    async def despertar(): await cdp.send('ServiceWorker.dispatchPeriodicSyncEvent', {'origin': U.rstrip('/'), 'registrationId': regs[-1]['registrationId'], 'tag': 'punto-avisos'}); await esp(1200)
    limpiar = lambda: pg.evaluate("navigator.serviceWorker.ready.then(r => r.getNotifications()).then(l => l.forEach(n => n.close()))")
    await limpiar(); await esp(300); await despertar(); ok('avisos: si tienes Punto abierto enfrente, no te avisa', len(await leer()) == 0)
    otra = await ctx.new_page(); await otra.goto('about:blank'); await otra.bring_to_front()
    sw = ctx.service_workers[0]; await sw.evaluate("() => { const o = self.clients.matchAll.bind(self.clients); self.clients.matchAll = a => o(a).then(l => l.map(c => ({ visibilityState: 'hidden', focus: () => c.focus() }))); }")
    await despertar(); n = await leer(); esperado = await pg.evaluate("([m, d]) => (0, eval)('(() => {' + m + '; return AGENDA })()').resumen(d, new Date())", [mod, await pg.evaluate('PUNTO.datos')])
    ok('avisos: Chrome despierta la app cerrada y sale el resumen correcto', len(n) == 1 and n[0][0] == esperado['titulo'] and n[0][1] == esperado['cuerpo'], f'{n} · {esperado}')
    await limpiar(); await esp(300); await despertar(); ok('avisos: no repite el mismo aviso el mismo día', len(await leer()) == 0)
    await pg.bring_to_front(); await pg.click('#av-activo'); await esp(700); await pg.evaluate("indexedDB.deleteDatabase('punto-avisos')"); await esp(300); await despertar(); ok('avisos: apagados no sale nada', len(await leer()) == 0 and not await pg.evaluate('PUNTO.datos.ajustes.avisos.activo'))
    ok('avisos: tus datos siguen iguales después de todo esto', await pg.evaluate('PUNTO.datos.movs.length') == len(json.loads(hoy)['movs']) and not errs, str(errs[:3])); await ctx.close()

async def paneles(b):
    ctx, pg, errs = await nuevo(b); esp = pg.wait_for_timeout; D = json.loads(DEMO)
    dias = [f'2026-12-{20 + i}' for i in range(7)]; cuenta = lambda f: (sum(t['fecha'] == f and not t['hecha'] for t in D['tareas']) + sum(x['fecha'] == f and not x['hecha'] for x in D['pendientes'])
        + sum((p['mes'], p['dia']) == (12, int(f[8:])) for p in D['personas']) + sum(x['limite'] == f for x in D['deudas']) + sum(x['dia'] == int(f[8:]) and x['ultimo'] != '2026-12' for x in D['fijos']))
    et = await pg.evaluate("[...document.querySelectorAll('.ag-dias button')].map(b => parseInt(b.querySelector('.sr-only').textContent.replace(', ', '')))"); ok('semana: cada día dice cuántas cosas hay (contadas aparte)', et == [cuenta(f) for f in dias], f'{et} · {[cuenta(f) for f in dias]}')
    await pg.click(f'[data-dia="2026-12-23"]'); await esp(60); mov = await pg.evaluate("document.querySelector('#ag-lista').getAnimations().length"); await esp(400); t = await pg.inner_text('#ag-lista')
    ok('semana: tocar un día enseña lo de ese día', 'Examen de Química' in t and await pg.get_attribute('[data-dia="2026-12-23"]', 'aria-selected') == 'true', t.replace('\n', ' ')); ok('semana: la lista entra con movimiento', mov == 1, str(mov))
    await pg.focus('[data-dia="2026-12-23"]'); await pg.keyboard.press('ArrowLeft'); await esp(350); ok('semana: también se maneja con flechas', await pg.evaluate("document.activeElement.dataset.dia") == '2026-12-22' and 'Diego te paga' in await pg.inner_text('#ag-lista') and '$250' in await pg.inner_text('#ag-lista'))
    fab = await pg.evaluate("[...document.querySelectorAll('.widget')].map(w => w.className.match(/w-(tareas|cumple|dinero-c|meta|estudio|mes)/)[1])"); ok('paneles: de fábrica salen en el orden de siempre', fab == ['tareas', 'cumple', 'dinero-c', 'meta', 'estudio', 'mes'], str(fab))
    await pg.click('#acomodar'); await esp(600); await pg.click('[data-ver=cumple]'); await esp(400)
    r = await pg.evaluate("(() => { const w = document.querySelector('.w-tareas'), g = document.querySelector('.widgets'); return [document.querySelectorAll('.w-cumple').length, w.classList.contains('ancho')]; })()"); ok('paneles: esconder uno no deja un hueco (su pareja se ensancha)', r == [0, True], str(r))
    await pg.click('li[data-id=mes] [data-mueve="-1"]'); await esp(50); an = await pg.evaluate("[...document.querySelectorAll('.paneles li')].filter(l => l.getAnimations().length).length"); await esp(400); foco = await pg.evaluate("document.activeElement.closest('li') && document.activeElement.closest('li').dataset.id")
    for _ in range(3): await pg.click('li[data-id=mes] [data-mueve="-1"]'); await esp(350)
    ok('paneles: al subir uno, los dos se deslizan a su lugar y el foco lo sigue', an == 2 and foco == 'mes', f'{an} {foco}')
    ok('paneles: contraste correcto en la hoja', not await pg.evaluate(CONTRASTE, '#hoja *'), str(await pg.evaluate(CONTRASTE, '#hoja *')))
    await pg.click('#hoja .btn[data-cerrar]'); await esp(500); ok('paneles: al cerrar, el foco regresa al botón', await pg.evaluate("document.activeElement.id") == 'acomodar')
    await pg.reload(); await esp(1300); o = await pg.evaluate("[...document.querySelectorAll('.widget')].map(w => w.className.match(/w-(tareas|cumple|dinero-c|meta|estudio|mes)/)[1])"); ok('paneles: el orden se queda guardado', o.index('mes') < o.index('dinero-c') and 'cumple' not in o, str(o))
    await pg.click('#acomodar'); await esp(600); await pg.click('[data-ver=mes]'); await pg.click('[data-ver=meta]'); await esp(400)
    r = await pg.evaluate("(() => { const w = [...document.querySelectorAll('.widget')].pop(); return [w.classList.contains('w-estudio'), w.classList.contains('ancho')]; })()"); ok('paneles: si el último se queda solo, también se ensancha', r == [True, True], str(r)); await pg.click('.hoja-cerrar'); await esp(450)
    await pg.click('#acomodar'); await esp(600); await pg.click('#pa-fabrica'); await esp(500); await pg.click('#hoja .btn[data-cerrar]'); await esp(500); o = await pg.evaluate("[...document.querySelectorAll('.widget')].map(w => w.className.match(/w-(tareas|cumple|dinero-c|meta|estudio|mes)/)[1])"); ok('paneles: «Como venía» regresa todo', o == fab)
    # movimiento: el cuadro que tocas se convierte en la tarjeta de su sección
    vt = await pg.evaluate("typeof document.startViewTransition === 'function'")
    async def durante(sel):
        await pg.evaluate("window.__g = new Set(); window.__t = setInterval(() => document.getAnimations().forEach(a => a.effect && a.effect.pseudoElement && window.__g.add(a.effect.pseudoElement)), 8)"); await pg.click(sel); await esp(700); return await pg.evaluate("(clearInterval(window.__t), [...window.__g])")
    g = await durante('.w-dinero-c'); ok('movimiento: el cuadro de dinero se transforma en la tarjeta de Dinero', not vt or '::view-transition-group(cuadro)' in g, str(g)[:200])
    g = await durante('.barra [data-ir=hoy]'); ok('movimiento: y al volver regresa a su cuadro', not vt or '::view-transition-group(cuadro)' in g, str(g)[:200])
    ok('movimiento: no deja marcas puestas', await pg.evaluate("[...document.querySelectorAll('#vista *')].every(e => !e.style.viewTransitionName)"))
    await pg.click('.barra [data-ir=tareas]'); await esp(700); s = [t for t in D['tareas'] if '2026-12-14' <= t['fecha'] <= '2026-12-20']; h = sum(t['hecha'] for t in s)
    ok('tareas: el anillo ya no gira, marca lo entregado de la semana', await pg.locator('.gira').count() == 0 and await pg.locator('.escena .es-t').count() == min(16, sum(not t['hecha'] for t in D['tareas'])) and f'{h} de {len(s)}' in await pg.inner_text('.avance-sem'), f'{h} de {len(s)}')
    await pg.click('#t-materias .pastilla >> nth=1'); await pg.fill('#t-texto', 'Renglón nuevo'); await pg.click('#t-anotar'); await esp(600); ok('movimiento: la tarea nueva se abre en su lugar', 'Renglón nuevo' in await pg.inner_text('.tarea.recien'))
    ok('paneles: sin errores', not errs, str(errs[:3])); await ctx.close()

async def pantallas(b): await pantallas_en(b, (360, 1280, 768))
async def pantallas2(b): await pantallas_en(b, (375, 412), True)
async def pantallas_en(b, anchos, reducido=False):
    d = con(limites={'Comida': 300, 'Escuela': 900, 'Salidas': 100}, calificaciones=json.loads(DEMO)['calificaciones'] + [{'id': 'kz', 'materia': 'Química', 'nombre': 'Segundo', 'valor': 30, 'peso': None, 'fecha': '2026-12-10'}])
    ctx, pg, errs = await nuevo(b, d); esp = pg.wait_for_timeout; malos, contraste, chicos = [], [], []
    async def revisar(nombre, sel):
        o = await pg.evaluate(DESBORDE); h = await pg.evaluate("(() => { const p = document.querySelector('#hoja.abierta .hoja-panel'); return p ? p.scrollWidth - p.clientWidth : 0; })()")
        if o > 0 or h > 0: malos.append(f'{nombre} {o}/{h}px')
        c = await pg.evaluate(CONTRASTE, sel); contraste.extend(f'{nombre}: {x}' for x in c)
        chicos.extend(await pg.evaluate("([s, n]) => [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.width < 24 || r.height < 24); }).map(e => n + ' ' + (e.id || e.className))", [f'{sel.split(" ")[0]} :is(button, a, select)', nombre]))
    et = ', '.join(map(str, anchos))
    for ancho in anchos:
        await pg.set_viewport_size({'width': ancho, 'height': 860})
        for s in ('hoy', 'tareas', 'dinero', 'gente'): await pg.click(f'.barra [data-ir={s}]'); await esp(450); await revisar(f'{s} {ancho}', '#vista *')
        await pg.click('.barra [data-ir=hoy]'); await esp(400); await pg.click('#acomodar'); await esp(550); await revisar(f'acomodar {ancho}', '#hoja *'); await pg.click('.hoja-cerrar'); await esp(420)
        await pg.click('#a-ajustes'); await esp(500); await revisar(f'ajustes {ancho}', '#vista *'); await pg.click('#ver-copias'); await esp(600); await revisar(f'copias {ancho}', '#hoja *'); await pg.click('.hoja-cerrar'); await esp(420)
        await pg.click('.barra [data-ir=dinero]'); await esp(400); await pg.click('#lim-ed'); await esp(550); await revisar(f'límites {ancho}', '#hoja *'); await pg.click('.hoja-cerrar'); await esp(420)
        await pg.click('.barra [data-ir=tareas]'); await esp(400); await pg.click('#t-lista [data-v=calif]'); await esp(500); await revisar(f'calif {ancho}', '#vista *'); await pg.click('.materia-calif[data-m="Química"]'); await esp(550); await revisar(f'necesito {ancho}', '#hoja *'); await pg.click('.hoja-cerrar'); await esp(420)
        await pg.click('#t-lista [data-v=prepa]'); await esp(450); await pg.click('#traer-moodle'); await esp(550); await revisar(f'moodle {ancho}', '#hoja *'); await pg.click('.hoja-cerrar'); await esp(420)
    ok(f'pantallas {et}: nada se sale (secciones y hojas nuevas)', not malos, str(malos[:6])); ok(f'pantallas {et}: todo el texto con contraste de 4.5 o más', not contraste, str(sorted(set(contraste))[:6])); ok(f'pantallas {et}: ningún botón mide menos de 24 px', not chicos, str(sorted(set(chicos))[:6]))
    ok(f'pantallas {et}: sin errores', not errs, str(errs[:3])); await ctx.close()
    if not reducido: return
    ctx, pg, errs = await nuevo(b, d, reduced_motion='reduce'); esp = pg.wait_for_timeout
    await pg.click('.w-dinero-c'); await pg.wait_for_timeout(40); a = await pg.evaluate("document.getAnimations().filter(x => x.playState === 'running' && x.effect.getTiming().duration > 1).length"); ok('movimiento reducido: tocar un cuadro cambia de sección sin animar', a == 0 and (await pg.inner_text('.cab h1')).strip() == 'Tu dinero', str(a))
    await pg.click('.barra [data-ir=hoy]'); await esp(300); await pg.click('[data-dia="2026-12-23"]'); ok('movimiento reducido: la semana cambia al instante', await pg.evaluate("document.querySelector('#ag-lista').getAnimations().length") == 0 and 'Química' in await pg.inner_text('#ag-lista'))
    await pg.click('.barra [data-ir=tareas]'); await esp(300); await pg.click('#t-lista [data-v=calif]'); await esp(300); await pg.click('.materia-calif[data-m="Química"]'); await esp(300); ok('movimiento reducido: la regla se ve completa', await pg.evaluate("getComputedStyle(document.querySelector('#ne-regla i.on'), '::after').opacity") == '1'); await ctx.close()

async def ida_y_vuelta(b):
    if not U_V5: return
    ctx, pg, errs = await nuevo(b, con(limites={'Comida': 600}, finales={'Química': {'vale': 40, 'meta': .9}}, moodle={'cursos': {'MAT3': 'Matemáticas'}, 'vistos': ['1@x']})); esp = pg.wait_for_timeout
    await pg.click('#acomodar'); await esp(500); await pg.click('[data-ver=cumple]'); await esp(300); await pg.click('.hoja-cerrar'); await esp(400); await pg.evaluate("PUNTO.datos.tareas[0].moodle = '1@x'"); await pg.click('#ojo'); await esp(300)
    d6 = await pg.evaluate("localStorage.getItem('punto-datos')"); await ctx.close()
    ctx5, pg5, errs5 = await nuevo(b, d6, url=U_V5); await pg5.click('.barra [data-ir=dinero]'); await pg5.wait_for_timeout(700); await pg5.click('#ojo'); await pg5.wait_for_timeout(500)  # la v5 guarda
    d5 = await pg5.evaluate("localStorage.getItem('punto-datos')"); await ctx5.close(); a, c = json.loads(d6), json.loads(d5)
    ok('v5: los datos de la v6 abren en la versión anterior sin perder nada', all(a[k] == c[k] for k in ('tareas', 'movs', 'metas', 'personas', 'deudas', 'pendientes', 'cuentas', 'calificaciones', 'horario', 'fijos', 'estudio')) and not errs5, str(errs5[:2]))
    ok('v5: y conserva lo nuevo aunque no lo entienda', all(a[k] == c.get(k) for k in ('limites', 'finales', 'moodle')) and a['ajustes']['paneles'] == c['ajustes'].get('paneles') and a['ajustes']['avisos'] == c['ajustes'].get('avisos'))
    ctx, pg, errs = await nuevo(b, d5); ok('v5: de regreso, la v6 abre lo que guardó la v5', await pg.evaluate("PUNTO.datos.limites.Comida") == 600 and await pg.evaluate("PUNTO.datos.finales['Química'].vale") == 40 and await pg.locator('.w-cumple').count() == 0 and not errs); await ctx.close()

# abrir la app: lo de arriba se ve desde el primer cuadro y lo de abajo llega enseguida, completo y funcionando
async def arranque(b):
    ESPIA = """(() => { const o = new MutationObserver(() => { const w = document.querySelector('#vista .widgets'); if (!w || window.__p) return; const v = document.querySelector('#vista');
      window.__p = { tarjetas: v.querySelectorAll('.tarjeta').length, numeros: [...v.querySelectorAll('.widget .dot')].map(x => x.textContent) };
      requestAnimationFrame(() => { window.__p.opacidad = [v, w, v.querySelector('.sol'), v.querySelector('.widget')].map(x => getComputedStyle(x).opacity); window.__p.animaciones = document.getAnimations().length; }); }); o.observe(document, { childList: true, subtree: true }); })()"""
    ctx = await b.new_context(viewport={'width': 412, 'height': 900}, locale='es-MX', timezone_id='America/Mexico_City', is_mobile=True, has_touch=True)
    await ctx.add_init_script("if (!localStorage.getItem('punto-datos')) localStorage.setItem('punto-datos', " + json.dumps(DEMO) + ")"); await ctx.add_init_script(ESPIA)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); await pg.clock.set_fixed_time(f'{DIA}T13:30:00-06:00'); await pg.goto(U); await pg.wait_for_timeout(1300)
    p = await pg.evaluate('window.__p'); t1 = await pg.evaluate("document.querySelector('#vista').textContent.replace(/\\s+/g, ' ').trim()"); nums = await pg.evaluate("[...document.querySelectorAll('.widget .dot')].map(x => x.textContent)")
    ok('arranque: primero se dibuja solo lo que cabe arriba', p['tarjetas'] == 0, str(p['tarjetas'])); ok('arranque: nada empieza transparente', set(p['opacidad']) == {'1'}, str(p['opacidad']))
    ok('arranque: los números salen completos, sin contar desde 0', p['numeros'] == nums, f"{p['numeros']} · {nums}"); ok('arranque: menos de 12 animaciones a la vez (antes unas 200)', p['animaciones'] < 12, str(p['animaciones']))
    await pg.click('#acomodar'); await pg.wait_for_timeout(500); ok('arranque: los botones de abajo funcionan', await pg.locator('#hoja.abierta').count() == 1); await pg.click('.hoja-cerrar'); await pg.wait_for_timeout(450)
    await pg.click('[data-dia] >> nth=2'); ok('arranque: también los próximos 7 días', await pg.locator('[data-dia] >> nth=2').get_attribute('aria-selected') == 'true')
    await pg.click('[data-dia] >> nth=0'); await pg.click('.barra [data-ir=dinero]'); await pg.wait_for_timeout(600); await pg.click('.barra [data-ir=hoy]'); await pg.wait_for_timeout(1500)
    t2 = await pg.evaluate("document.querySelector('#vista').textContent.replace(/\\s+/g, ' ').trim()"); ok('arranque: queda igual que al volver a Hoy, sin nada repetido ni perdido', t1 == t2 and len(t1) > 400, f'{len(t1)} y {len(t2)} letras')
    # salir de Hoy antes de que lleguen las tarjetas no las deja en otra sección
    await pg.evaluate("sessionStorage.setItem('x', '1')"); await pg.add_init_script("if (sessionStorage.getItem('x')) { const o = new MutationObserver(() => { if (document.querySelector('#vista .widgets')) { o.disconnect(); document.querySelector('.barra [data-ir=dinero]').click(); } }); o.observe(document, { childList: true, subtree: true }); }")
    await pg.reload(); await pg.wait_for_timeout(1300); ok('arranque: si cambias de sección al instante, no se mezclan', await pg.locator('#agenda, #acomodar').count() == 0 and await pg.locator('.barra [data-ir=dinero].activo').count() == 1); ok('arranque: sin errores', not errs, str(errs[:2])); await ctx.close()
    # la página guardada: ruta fija, sin internet y con los atajos del ícono
    ctx = await b.new_context(viewport={'width': 412, 'height': 900}, locale='es-MX'); pg = await ctx.new_page(); await pg.goto(U); await pg.wait_for_function('navigator.serviceWorker.controller !== null', timeout=15000); await pg.wait_for_timeout(500); await pg.goto(U)
    r = await pg.evaluate("(() => { const n = performance.getEntriesByType('navigation')[0]; return [n.workerFinalSourceType || n.workerFinalRouterSource || '', 'workerFinalSourceType' in n || 'workerFinalRouterSource' in n, n.transferSize]; })()")
    ok('arranque: Chrome lee la página guardada sin despertar el modo sin internet', r[0] == 'cache' or not r[1], str(r)); await ctx.set_offline(True)
    await pg.goto(U); await pg.wait_for_timeout(700); a = await pg.locator('#cielo').count(); await pg.goto(U + '?nuevo=salida'); await pg.wait_for_timeout(1000); ok('arranque: sin internet abre, y los atajos también', a == 1 and await pg.locator('#hoja.abierta').count() == 1); await ctx.close()

# publica una versión nueva en un servidor aparte y abre la app como en el celular: la primera vez la baja, la segunda ya debe ser la nueva
async def actualizar(b):
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sitio = tempfile.mkdtemp(prefix='punto-publica-')
    for a in ('index.html', 'sw.js', 'manifest.webmanifest'): shutil.copy(os.path.join(raiz, a), sitio)
    shutil.copytree(os.path.join(raiz, 'icons'), os.path.join(sitio, 'icons'))
    class Mudo(http.server.SimpleHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'  # conexiones que se quedan abiertas: con una por archivo, en Windows a veces se atora
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Mudo, directory=sitio)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://localhost:{srv.server_port}/'; ctx = await b.new_context(viewport={'width': 412, 'height': 900}, locale='es-MX'); pg = await ctx.new_page(); marca = "document.documentElement.dataset.marca || 'A'"
    await pg.goto(url); await pg.evaluate("d => localStorage.setItem('punto-datos', d)", DEMO if isinstance(DEMO, str) else json.dumps(DEMO)); await pg.wait_for_function('navigator.serviceWorker.controller !== null', timeout=15000); await pg.reload(); await pg.wait_for_timeout(1500)
    tareas = await pg.evaluate('JSON.stringify([PUNTO.datos.tareas, PUNTO.datos.movs, PUNTO.datos.calificaciones])')
    await pg.click('#a-ajustes'); await pg.wait_for_timeout(500); v = await pg.evaluate("document.querySelector('#vista').textContent.match(/\\(([0-9a-f]{7})\\)/)[1]")
    for a, cambios in (('index.html', (('<html', '<html data-marca="B"'), (v, 'bbbbbbb'))), ('sw.js', (("const VERSION = 'punto-", "const VERSION = 'punto-b"),))):
        t = open(os.path.join(sitio, a), encoding='utf-8').read()
        for viejo, nuevo_ in cambios: assert viejo in t, viejo; t = t.replace(viejo, nuevo_)
        open(os.path.join(sitio, a), 'w', encoding='utf-8').write(t)
    await pg.goto(url); bajo = False
    for _ in range(40):  # hasta que la nueva termine de bajar (wait_for_function no espera promesas)
        await pg.wait_for_timeout(300); bajo = await pg.evaluate('navigator.serviceWorker.getRegistration().then(r => !!r.waiting)')
        if bajo: break
    ok('actualizar: la versión nueva se baja sola', bajo)
    ok('actualizar: mientras la usas no se recarga sola', await pg.evaluate(marca) == 'A'); await pg.goto(url); m = 'A'
    for _ in range(12):
        await pg.wait_for_timeout(400)
        try: m = await pg.evaluate(marca)
        except Exception: continue  # se está recargando
        if m == 'B': break
    ok('actualizar: la siguiente vez que la abres ya es la nueva', m == 'B', m); await pg.wait_for_timeout(800)
    await pg.evaluate("window.__sigue = 1"); await pg.wait_for_timeout(2500); ok('actualizar: se recarga una vez y ya no da vueltas', await pg.evaluate('window.__sigue') == 1)
    ok('actualizar: con los mismos datos', tareas == await pg.evaluate('JSON.stringify([PUNTO.datos.tareas, PUNTO.datos.movs, PUNTO.datos.calificaciones])')); await ctx.close(); srv.shutdown(); shutil.rmtree(sitio, ignore_errors=True)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pruebas = [copias, calculadora, limites, moodle, avisos, paneles, pantallas, pantallas2, ida_y_vuelta, arranque, actualizar]; solo = os.environ.get('SOLO')
        async def segura(f):
            try: await f(b)
            except Exception as e: ok(f'{f.__name__}: la prueba llegó al final', False, repr(e)[:400])
        await asyncio.gather(*[segura(f) for f in pruebas if not solo or f.__name__ in solo.split(',')])  # cada una en su propio perfil: van a la vez
        await b.close()
    malos = [n for n, c in RES if not c]; print(f'\n{len(RES) - len(malos)} de {len(RES)} pasan' + (f' · fallan: {malos}' if malos else '')); sys.exit(1 if malos else 0)
if __name__ == '__main__': asyncio.run(main())
