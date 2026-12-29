"""Pruebas de Punto v7: anotar en una línea, fotos en las tareas y tu semana en puntos. Datos y nombres ficticios.
Las fechas, los puntos de la imagen y los tamaños se comparan contra un cálculo hecho aquí, aparte de la app.
Uso: python pruebas/prueba_v7.py http://localhost:8077/ [http://localhost:8060/ con la versión 6, para probar que los datos abren en las dos]
     SOLO=fotos,semana python pruebas/prueba_v7.py …   corre solo esos grupos"""
import asyncio, base64, datetime as dt, json, math, os, re, struct, subprocess, sys, tempfile, zlib
from playwright.async_api import async_playwright
U = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8077/'
U_V6 = sys.argv[2] if len(sys.argv) > 2 else None
AQUI = os.path.dirname(os.path.abspath(__file__))
DIA = '2026-12-23'; HOY = dt.date.fromisoformat(DIA)  # miércoles
CONTRASTE = re.search(r'CONTRASTE = r"""(.*?)"""', open(os.path.join(AQUI, 'prueba_v2.py'), encoding='utf-8').read(), re.S).group(1)
DESBORDE = "document.documentElement.scrollWidth - document.documentElement.clientWidth"
RES = []
def ok(nombre, cond, extra=''):
    RES.append((nombre, bool(cond))); print(('PASA ' if cond else 'FALLA') + ' · ' + nombre + (f' — {extra}'.replace('\n', ' ') if extra else ''), flush=True)
DEMO = subprocess.run(['node', os.path.join(AQUI, 'datos-demo.mjs'), DIA], capture_output=True, check=True).stdout.decode('utf-8')
def con(**k): return {**json.loads(DEMO), **k}
def mas(n): return (HOY + dt.timedelta(days=n)).isoformat()

def png(w, h, nombre='foto.png'):
    """Una foto de mentiras: degradado, mitad de arriba clara y mitad de abajo oscura (para saber si se volteó)."""
    filas = b''.join(b'\0' + (bytes([230, 230, 230]) if y < h / 2 else bytes([30, 30, 30])) * w for y in range(h))
    parte = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    r = os.path.join(tempfile.mkdtemp(prefix='punto-v7-'), nombre)
    with open(r, 'wb') as f: f.write(b'\x89PNG\r\n\x1a\n' + parte(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + parte(b'IDAT', zlib.compress(filas, 1)) + parte(b'IEND', b''))
    return r
def archivo(nombre, datos):
    r = os.path.join(tempfile.mkdtemp(prefix='punto-v7-'), nombre)
    with open(r, 'wb') as f: f.write(datos if isinstance(datos, bytes) else datos.encode('utf-8'))
    return r
async def nuevo(b, datos=DEMO, url=U, fecha=f'{DIA}T13:30:00-06:00', antes='', **kw):
    o = dict(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='es-MX', timezone_id='America/Mexico_City', accept_downloads=True); o.update(kw)
    ctx = await b.new_context(**o)
    if datos: await ctx.add_init_script("if (!localStorage.getItem('__v7')) { localStorage.setItem('punto-datos', " + json.dumps(datos if isinstance(datos, str) else json.dumps(datos)) + "); localStorage.setItem('__v7', '1'); }")
    if antes: await ctx.add_init_script(antes)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('ERR ' + str(e))); pg.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and errs.append('CON ' + m.text))
    if fecha: await pg.clock.set_fixed_time(fecha)
    await pg.goto(url); await pg.wait_for_timeout(1000)
    return ctx, pg, errs
FOTOS = """() => new Promise(ok => { const r = indexedDB.open('punto-fotos', 1); r.onupgradeneeded = () => r.result.createObjectStore('fotos', { keyPath: 'id' });
  r.onsuccess = () => { const b = r.result, q = b.transaction('fotos').objectStore('fotos').getAll(); q.onsuccess = async () => { b.close(); ok(await Promise.all(q.result.map(async f => { const m = await createImageBitmap(f.grande).catch(() => null), n = await createImageBitmap(f.chica).catch(() => null); if (!m || !n) return { id: f.id, dañada: true };
    const c = new OffscreenCanvas(m.width, m.height), x = c.getContext('2d'); x.drawImage(m, 0, 0); const p = (a, b) => x.getImageData(a, b, 1, 1).data[0];
    return { id: f.id, w: f.w, h: f.h, bw: m.width, bh: m.height, mw: n.width, mh: n.height, peso: f.grande.size, tipo: f.grande.type, exif: /Exif|GPS-SECRETO/.test(new TextDecoder('latin1').decode(await f.grande.arrayBuffer())),
      arriba: p(m.width >> 1, 5), abajo: p(m.width >> 1, m.height - 6), izq: p(5, m.height >> 1), der: p(m.width - 6, m.height >> 1) }; }))); }; }; })"""

# ---------- lo que entiende ----------
async def linea(b):
    ctx, pg, errs = await nuevo(b, con(cuentas=[{'id': 'efectivo', 'nombre': 'Efectivo', 'inicial': 500}, {'id': 'tar', 'nombre': 'Tarjeta azul', 'inicial': 0}]))
    casos = [  # frase, lo que tiene que salir. Hoy es miércoles 23 de diciembre de 2026
        ('examen de química el viernes', dict(que='examen', materia='Química', fecha=mas(2), texto='Examen')),
        ('gasté 45 en comida', dict(que='salida', monto=45, categoria='Comida', nota='')),
        ('GASTE 45 EN COMIDA', dict(que='salida', monto=45, categoria='Comida', nota='')),
        ('gasté cuarenta y cinco en comida', dict(que='salida', monto=45, categoria='Comida')),
        ('ejercicios pág. 45, del 1 al 20 de mate para mañana', dict(que='tarea', materia='Matemáticas', fecha=mas(1), texto='Ejercicios pág. 45, del 1 al 20')),
        ('entregar el ensayo de español el 15 de enero', dict(que='tarea', materia='Español', fecha='2027-01-15', texto='Entregar el ensayo')),
        ('segundo parcial de inglés el 8', dict(que='examen', materia='Inglés', fecha='2027-01-08', texto='Segundo parcial')),
        ('examen de química el miércoles', dict(que='examen', fecha=mas(7))),  # el mismo día de la semana es el que sigue, no hoy
        ('maqueta de tecno para el lunes de la otra semana', dict(que='tarea', materia='Tecno', fecha=mas(5))),
        ('leer capítulo 3 de español en dos semanas', dict(que='tarea', fecha=mas(14), texto='Leer capítulo 3')),
        ('exposición de ciencias en 10 días', dict(fecha=mas(10), materia='Ciencias')), ('proyecto de tecno 20/01', dict(fecha='2027-01-20', texto='Proyecto')),
        ('tengo examen de historia pasado mañana', dict(que='examen', materia='Historia', nueva=True, fecha=mas(2))),
        ('examen de química el 31 de febrero', dict(que='examen', fecha=None)), ('tarea de inglés', dict(que='tarea', materia='Inglés', fecha=None, texto='Tarea')),
        ('comprar cadena para la bici mañana', dict(que='pendiente', fecha=mas(1), texto='Comprar cadena para la bici')), ('recuérdame pagar la luz el viernes', dict(que='pendiente', fecha=mas(2), texto='Pagar la luz')),
        ('llamar a mi abuela', dict(que='pendiente', fecha=None)), ('debo entregar el reporte de química mañana', dict(que='tarea', materia='Química', texto='Entregar el reporte')),
        ('gasté 80 en el cine el sábado', dict(que='salida', monto=80, fecha=mas(-4), categoria='Salidas')),  # el dinero mira hacia atrás
        ('ayer pagué 120 de copias', dict(que='salida', monto=120, fecha=mas(-1), categoria='Escuela', nota='Copias')), ('compré 2 tortas en 90 pesos', dict(que='salida', monto=90, nota='2 tortas')),
        ('gasté en 2 tortas 45', dict(monto=45)), ('$1,250.50 tenis nuevos antier', dict(que='salida', monto=1250.5, fecha=mas(-2), categoria='Ropa')),
        ('gasté 60 en refrescos con la tarjeta', dict(cuenta='tar', categoria='Comida', nota='Refrescos')), ('me depositaron 1900 de la beca', dict(que='entrada', monto=1900, categoria='Beca')),
        ('me pagaron 2 mil por una página web', dict(que='entrada', monto=2000, categoria='Páginas web')), ('me dieron tarea de química del 1 al 10 para el jueves', dict(que='tarea', materia='Química', fecha=mas(1), monto=None)),
        ('le presté 200 a Diego para el camión', dict(que='meDeben', quien='Diego', monto=200, nota='Camión')), ('diego me debe 100', dict(que='meDeben', quien='Diego', monto=100)),
        ('le debo 50 a mi vecino para el viernes', dict(que='debo', quien='Mi vecino', monto=50, limite=mas(2))), ('me prestó Rita 300 ayer', dict(que='debo', quien='Rita', monto=300, fecha=mas(-1))),
        ('cumple de Rita el 5 de marzo', dict(que='cumple', quien='Rita', dia=5, mes=3)), ('comprar regalo para el cumple de Rita', dict(que='pendiente')), ('saqué 85 en el parcial de química', dict(que='calif', materia='Química', valor=85, nombre='Parcial')),
        ('', dict(que='pendiente', texto='')), ('<b>hola</b> & "x"', dict(que='pendiente')), ('😀😀 gasté 20 en dulces', dict(que='salida', monto=20)),
    ]
    r = await pg.evaluate("fs => fs.map(f => PUNTO.entender(f))", [c[0] for c in casos])
    for (frase, esp), x in zip(casos, r):
        mal = {k: (v, x.get(k)) for k, v in esp.items() if x.get(k) != v}; ok(f'línea: «{frase[:52]}»', not mal, str(mal) if mal else '')
    # la fecha de hoy no puede cambiar el sentido: se prueba cada día de la semana contra el calendario de aquí
    malos = []
    for k in range(7):
        h = HOY + dt.timedelta(days=k); await pg.clock.set_fixed_time(f'{h.isoformat()}T09:00:00-06:00')
        for i, d in enumerate(('lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo')):
            f, g = await pg.evaluate("d => [PUNTO.entender('examen de química el ' + d).fecha, PUNTO.entender('gasté 45 en comida el ' + d).fecha]", d)
            sig = next(h + dt.timedelta(days=n) for n in range(1, 8) if (h + dt.timedelta(days=n)).weekday() == i); ant = next(h - dt.timedelta(days=n) for n in range(1, 8) if (h - dt.timedelta(days=n)).weekday() == i)
            if (f, g) != (sig.isoformat(), ant.isoformat()): malos.append((h.isoformat(), d, f, g))
    ok('línea: los 7 días de la semana, dichos cualquier día, caen donde deben (98 fechas)', not malos, str(malos[:3]))
    await pg.clock.set_fixed_time(f'{DIA}T13:30:00-06:00')
    # aprende de lo que ya anotaste
    await pg.evaluate("PUNTO.datos.movs.push({ id: 'ap', tipo: 'salida', monto: 10, cuenta: 'efectivo', categoria: 'Salidas', nota: 'Maquinitas', fecha: '2026-12-01', creado: 1 })")
    ok('línea: una palabra que ya usaste antes trae su categoría', await pg.evaluate("PUNTO.entender('gasté 30 en maquinitas').categoria") == 'Salidas')
    ok('línea: sin errores', not errs, str(errs[:3])); await ctx.close()

# ---------- la hoja del + ----------
async def ficha(b):
    ctx, pg, errs = await nuevo(b); esp = pg.wait_for_timeout; dato = lambda x: pg.evaluate('PUNTO.datos.' + x)
    async def escribir(t):
        await pg.click('#btn-mas'); await esp(500); await pg.fill('#una', t); await esp(250)
    est = lambda k: pg.get_attribute(f'.una-f[data-f={k}]', 'data-e')
    await pg.click('#btn-mas'); await esp(500)
    ok('ficha: al abrir siguen los 8 botones y no salta el teclado', await pg.locator('#una-op button').count() == 8 and await pg.locator('#una-ficha').is_hidden() and await pg.evaluate("document.activeElement.id") != 'una')
    await pg.fill('#una', 'examen de química el viernes'); await esp(250)
    ok('ficha: al escribir aparecen los campos llenos', await pg.input_value('#una-materia') == 'Química' and await pg.input_value('#una-fecha') == mas(2) and await pg.input_value('#una-texto') == 'Examen' and await pg.locator('#una-op').is_hidden())
    ok('ficha: dice el día con letra para revisarlo', 'viernes 25 de diciembre' in (await pg.inner_text('#una-fecha-n')).lower(), await pg.inner_text('#una-fecha-n'))
    n = await dato('tareas.length'); ok('ficha: no guarda nada hasta que tú lo dices', n == len(json.loads(DEMO)['tareas']))
    await pg.click('#una-ok'); await esp(900); t = await dato('tareas.at(-1)')
    ok('ficha: guarda el examen', await dato('tareas.length') == n + 1 and t['tipo'] == 'examen' and t['materia'] == 'Química' and t['fecha'] == mas(2) and t['hecha'] is False and await pg.locator('#hoja.abierta').count() == 0, str(t))
    await pg.click('#aviso button'); await esp(400); ok('ficha: y se puede deshacer', await dato('tareas.length') == n)
    # gasto: mismo efecto que el formulario de siempre
    s0 = await pg.evaluate("PUNTO.datos.movs.length"); await escribir('gasté 45 en comida')
    ok('ficha: el gasto propone hoy y tu primera cuenta, marcados como propuesta', await est('monto') == 'dicho' and await est('fecha') == 'propuesto' and await est('cuenta') == 'propuesto' and await pg.input_value('#una-fecha') == DIA)
    await pg.press('#una', 'Enter'); await esp(300); ok('ficha: la palomita del teclado no guarda, te deja en el botón', await dato('movs.length') == s0 and await pg.evaluate('document.activeElement.id') == 'una-ok')
    await pg.keyboard.press('Enter'); await esp(900); m = await dato('movs.at(-1)')
    ok('ficha: guarda el gasto', await dato('movs.length') == s0 + 1 and (m['tipo'], m['monto'], m['categoria'], m['cuenta'], m['fecha']) == ('salida', 45, 'Comida', 'efectivo', DIA), str(m))
    # si falta algo no guarda y dice qué
    await escribir('gasté en comida'); ok('ficha: lo que falta sale en rojo y con su letrero', await est('monto') == 'falta' and 'Falta' in await pg.inner_text('#una-monto-n') and await pg.get_attribute('#una-monto', 'aria-invalid') == 'true')
    k = await dato('movs.length'); await pg.click('#una-ok'); await esp(300); ok('ficha: sin la cantidad no guarda y te lleva a ella', await dato('movs.length') == k and await pg.evaluate("document.activeElement.id") == 'una-monto' and 'Falta' in await pg.inner_text('#aviso'))
    await pg.fill('#una-monto', '30'); await pg.select_option('#una-categoria', 'Salidas'); await esp(150); await pg.fill('#una', 'gasté 99 en comida ayer'); await esp(250)
    ok('ficha: lo que corriges a mano manda sobre el texto y no se pierde al seguir escribiendo', await pg.input_value('#una-monto') == '30' and await pg.input_value('#una-categoria') == 'Salidas' and await pg.input_value('#una-fecha') == mas(-1))
    await pg.click('#una-que [data-v=entrada]'); await esp(300); ok('ficha: puedes cambiar qué es sin perder la cantidad, y la categoría se vuelve a elegir', await pg.input_value('#una-monto') == '30' and await pg.input_value('#una-categoria') == '' and await est('categoria') == 'falta' and await pg.locator('#una-que [data-v=entrada][aria-pressed=true]').count() == 1 and 'entrada' in await pg.inner_text('#una-ok') and 'Beca' in await pg.inner_text('#una-categoria'))
    await pg.fill('#una', ''); await esp(250); ok('ficha: si borras todo regresan los botones', await pg.locator('#una-op').is_visible() and await pg.locator('#una-ficha').is_hidden())
    await pg.click('.hoja-cerrar'); await esp(500)
    # materia que no tienes, próxima clase, deuda con su movimiento, cumpleaños, calificación
    await escribir('examen de historia el 8'); ok('ficha: una materia nueva se avisa antes de agregarla', 'Se agrega a tus materias' in await pg.inner_text('#una-materia-n') and 'Historia' not in await dato('ajustes.materias'))
    await pg.click('#una-ok'); await esp(700); ok('ficha: y al guardar queda en tus materias', 'Historia' in await dato('ajustes.materias') and await dato('tareas.at(-1).materia') == 'Historia')
    horario = json.loads(DEMO)['horario']; sig = next(mas(i) for i in range(1, 8) if any(c['materia'] == 'Química' and c['dia'] == (HOY + dt.timedelta(days=i)).isoweekday() for c in horario))
    await escribir('tarea de química'); ok('ficha: sin fecha propone tu próxima clase de esa materia', await pg.input_value('#una-fecha') == sig and await est('fecha') == 'propuesto' and 'próxima clase' in await pg.inner_text('#una-fecha-n'), f"{await pg.input_value('#una-fecha')} {sig}")
    await pg.click('.hoja-cerrar'); await esp(500)
    await escribir('examen de química'); ok('ficha: la fecha de un examen no se inventa', await est('fecha') == 'falta'); await pg.click('.hoja-cerrar'); await esp(500)
    await escribir('le presté 200 a Rita para el camión'); await pg.click('#una-ok'); await esp(700); d, m = await dato('deudas.at(-1)'), await dato('movs.at(-1)')
    ok('ficha: el préstamo guarda la deuda y mueve el dinero', d['quien'] == 'Rita' and d['tipo'] == 'meDeben' and d['monto'] == 200 and m['tipo'] == 'prestar' and m['deuda'] == d['id'] and m['cuenta'] == 'efectivo')
    await pg.click('#aviso button'); await esp(400); ok('ficha: deshacerlo quita las dos cosas', await dato('deudas.at(-1).quien') != 'Rita' and await dato("movs.filter(m => m.deuda === '" + d['id'] + "').length") == 0)
    await escribir('cumple de Rita el 5 de marzo'); await pg.click('#una-ok'); await esp(700); p = await dato('personas.at(-1)'); ok('ficha: guarda un cumpleaños', (p['nombre'], p['dia'], p['mes']) == ('Rita', 5, 3))
    await escribir('saqué 85 en el parcial de química'); await pg.click('#una-ok'); await esp(700); c = await dato('calificaciones.at(-1)'); ok('ficha: guarda una calificación', (c['materia'], c['valor'], c['nombre'], c['fecha']) == ('Química', 85, 'Parcial', DIA))
    await escribir('<img src=x onerror=window.__x=1> comprar pan'); await pg.click('#una-ok'); await esp(700); ok('ficha: lo que escribes nunca se vuelve código', await pg.evaluate('window.__x') is None and '<img' in await dato('pendientes.at(-1).texto'))
    await pg.reload(); await esp(1000); ok('ficha: todo sigue ahí al volver a abrir', await dato('personas.at(-1).nombre') == 'Rita' and await dato('calificaciones.at(-1).valor') == 85)
    # botón de atrás y compartir desde otra app
    await pg.click('#btn-mas'); await esp(500); await pg.fill('#una', 'gasté 45 en comida'); await esp(200); await pg.go_back(); await esp(600); ok('ficha: el botón de atrás la cierra', await pg.locator('#hoja.abierta').count() == 0)
    await pg.goto(U + '?texto=' + 'Examen de qu%C3%ADmica el viernes a las 9'); await esp(1500); txt = await pg.inner_text('#hoja')
    ok('compartir: enseña lo que entendió del mensaje', 'Examen' in txt and 'Química' in txt and 'Revisar' in txt and 'Tarea de la prepa' in txt, txt[:160])
    await pg.click('#c-linea'); await esp(1000); ok('compartir: y lo abre ya lleno', await pg.input_value('#una-materia') == 'Química' and await pg.input_value('#una-fecha') == mas(2) and 'a las 9' in await pg.input_value('#una-texto'))
    await pg.goto(U + '?texto=hola'); await esp(1500); ok('compartir: sin datos claros no estorba', await pg.locator('#c-linea').count() == 0 and await pg.locator('[data-c]').count() == 4)
    ok('ficha: sin errores', not errs, str(errs[:3])); await ctx.close()

# ---------- fotos ----------
async def fotos(b):
    ctx, pg, errs = await nuevo(b); esp = pg.wait_for_timeout; dato = lambda x: pg.evaluate('PUNTO.datos.' + x)
    ok('fotos: sin fotos, abrir Punto ni crea ni lee su base', 'punto-fotos' not in await pg.evaluate("indexedDB.databases().then(l => l.map(x => x.name))"))
    await pg.click('.barra [data-ir=tareas]'); await esp(600)
    ok('fotos: un botón abre la cámara y el otro tus fotos', await pg.get_attribute('.fotos input >> nth=0', 'capture') == 'environment' and await pg.get_attribute('.fotos input >> nth=1', 'capture') is None and await pg.get_attribute('.fotos input >> nth=1', 'multiple') is not None)
    # una foto grande, acostada por la cámara (orientación 6) y con ubicación
    jpg = base64.b64decode(await pg.evaluate("""() => { const c = document.createElement('canvas'); c.width = 3000; c.height = 2000; const x = c.getContext('2d'); x.fillStyle = '#e6e6e6'; x.fillRect(0, 0, 1500, 2000); x.fillStyle = '#1e1e1e'; x.fillRect(1500, 0, 1500, 2000); return c.toDataURL('image/jpeg', .9).split(',')[1]; }"""))
    tiff = b'MM\0*\0\0\0\x08\0\x01\x01\x12\0\x03\0\0\0\x01\0\x06\0\0\0\0\0\0' + b'GPS-SECRETO'; ex = b'Exif\0\0' + tiff; acostada = archivo('pizarron.jpg', jpg[:2] + b'\xff\xe1' + struct.pack('>H', len(ex) + 2) + ex + jpg[2:])
    await pg.set_input_files('.fotos input >> nth=0', acostada); await esp(1500); f = await pg.evaluate(FOTOS)
    ok('fotos: se achica a 1600 px y queda derecha', len(f) == 1 and (f[0]['bw'], f[0]['bh']) == (1067, 1600) and (f[0]['w'], f[0]['h']) == (1067, 1600) and f[0]['arriba'] > 200 and f[0]['abajo'] < 60, str({k: f[0][k] for k in ('bw', 'bh', 'arriba', 'abajo', 'izq', 'der')}) if f else 'nada')
    ok('fotos: ya no trae la ubicación de la cámara', f and not f[0]['exif'] and b'GPS-SECRETO' in open(acostada, 'rb').read()); ok('fotos: pesa mucho menos y su miniatura es de 240 px', f[0]['peso'] < len(jpg) and (f[0]['mw'], f[0]['mh']) == (240, 240), f"{len(jpg)} → {f[0]['peso']}")
    ok('fotos: se ve en el formulario antes de anotar', await pg.locator('.fotos .foto.ya img').count() == 1)
    n = await dato('tareas.length'); await pg.click('#t-materias [data-v="Química"]'); await pg.fill('#t-texto', 'Copiar lo del pizarrón'); await pg.click('#t-anotar'); await esp(1000); t = await dato('tareas.at(-1)')
    ok('fotos: la tarea guarda solo el nombre de la foto, no la foto', await dato('tareas.length') == n + 1 and t['fotos'] == [f[0]['id']] and len(await pg.evaluate("localStorage.getItem('punto-datos')")) < len(DEMO) + 3000, str(t.get('fotos')))
    ok('fotos: el formulario queda limpio para la siguiente', await pg.locator('.fotos .foto').count() == 0); fila = f'.tarea[data-id="{t["id"]}"]'
    ok('fotos: la miniatura sale en la lista', await pg.locator(f'{fila} .foto.ya img').count() == 1 and await pg.evaluate("s => document.querySelector(s).naturalWidth", f'{fila} .foto img') == 240)
    await pg.reload(); await esp(900); await pg.click('.barra [data-ir=tareas]'); await esp(900); ok('fotos: sigue ahí al volver a abrir', await pg.locator(f'{fila} .foto.ya img').count() == 1)
    # verla en grande
    await pg.click(f'{fila} .foto'); await esp(800); v = await pg.evaluate("(() => { const i = document.querySelector('#visor img'), r = i.getBoundingClientRect(); return { n: i.naturalHeight, ancho: r.width, alto: r.height, x: r.left, der: r.right, abajo: r.bottom, prop: r.width / r.height, foco: document.activeElement.dataset.v, inerte: document.querySelector('#vista').inert }; })()")
    ok('visor: enseña la foto completa, sin deformarla ni salirse', v['n'] == 1600 and abs(v['prop'] - 1067 / 1600) < .01 and v['x'] >= 0 and v['der'] <= 412 and v['abajo'] <= 915 and v['ancho'] > 380, str(v)); ok('visor: el foco entra y lo de atrás queda quieto', v['foco'] == 'cerrar' and v['inerte'])
    await pg.click('#visor img'); await esp(300); g = await pg.evaluate("document.querySelector('#visor img').getBoundingClientRect().width"); ok('visor: tocarla la acerca para leer el pizarrón', g > v['ancho'] * 2.3, f"{v['ancho']:.0f} → {g:.0f}"); await pg.click('#visor img'); await esp(300)
    async with pg.expect_download() as d: await pg.click('#visor [data-v=compartir]')
    ok('visor: se puede compartir', (await d.value).suggested_filename.startswith('punto-foto-') and open(await (await d.value).path(), 'rb').read(3) == b'\xff\xd8\xff')
    await pg.go_back(); await esp(600); ok('visor: el botón de atrás cierra la foto y te deja en Tareas', await pg.locator('#visor').count() == 0 and (await pg.inner_text('.cab h1')).strip() == 'Tareas prepa' and not await pg.evaluate("document.querySelector('#vista').inert"))
    # agregar desde las opciones, tope de 6 y archivo que no es foto
    await pg.click(f'{fila} .mas-op'); await esp(600); await pg.set_input_files('#hoja .fotos input >> nth=1', [png(800, 600, f'{i}.png') for i in range(7)]); await esp(2500)
    ok('fotos: caben 6 por tarea y avisa', len(await dato("tareas.find(t => t.id === '" + t['id'] + "').fotos")) == 6 and 'Caben 6' in await pg.inner_text('#aviso') and await pg.locator('#hoja .fotos-mas').is_hidden())
    ok('fotos: una foto chica no se agranda', any((x['bw'], x['bh']) == (800, 600) for x in await pg.evaluate(FOTOS))); await pg.click('.hoja-cerrar'); await esp(500)
    ok('fotos: en la lista salen 4 y cuántas faltan', await pg.locator(f'{fila} .foto').count() == 4 and '+2' in await pg.inner_text(f'{fila} .fotos-fila'))
    # varias en el visor: deslizar, Escape y borrar con Deshacer
    await pg.click(f'{fila} .foto >> nth=1'); await esp(800); ok('visor: abre en la que tocaste', (await pg.inner_text('#visor-n')) == '2 de 6', await pg.inner_text('#visor-n')); await pg.keyboard.press('ArrowRight'); await esp(900); ok('visor: se pasa a la siguiente', (await pg.inner_text('#visor-n')) == '3 de 6', await pg.inner_text('#visor-n'))
    antes = await dato("tareas.find(t => t.id === '" + t['id'] + "').fotos"); await pg.click('#visor [data-v=borrar]'); await esp(700); l = await dato("tareas.find(t => t.id === '" + t['id'] + "').fotos"); ok('visor: borrar quita solo esa', l == antes[:2] + antes[3:] and await pg.locator('#visor').count() == 0)
    await pg.click('#aviso button'); await esp(500); ok('visor: y Deshacer la regresa a su lugar', await dato("tareas.find(t => t.id === '" + t['id'] + "').fotos") == antes)
    await pg.click(f'{fila} .foto >> nth=0'); await esp(700); await pg.focus('.visor-pista'); a = await pg.evaluate("document.querySelector('#visor img').getBoundingClientRect().width"); await pg.keyboard.press('Enter'); await esp(300); g, y0 = await pg.evaluate("[document.querySelector('#visor img').getBoundingClientRect().width, document.querySelector('.zoom').scrollTop]")
    await pg.keyboard.press('ArrowDown'); await esp(200); ok('visor: con teclado también se acerca y se recorre', g > a * 2.3 and await pg.evaluate("document.querySelector('.zoom').scrollTop") == y0 + 90 and (await pg.inner_text('#visor-n')) == '1 de 6', f'{a:.0f} → {g:.0f}')
    await pg.keyboard.press('Escape'); await esp(500); ok('visor: Escape la cierra', await pg.locator('#visor').count() == 0)
    n = len(await pg.evaluate(FOTOS)); await pg.set_input_files('#vista .fotos input >> nth=1', archivo('no-es.jpg', 'esto no es una foto')); await esp(800); ok('fotos: un archivo que no es foto se rechaza sin guardar nada', 'No pude leer' in await pg.inner_text('#aviso') and len(await pg.evaluate(FOTOS)) == n and await pg.locator('#vista > .tarjeta .fotos .foto').count() == 0)
    # desde la línea
    await pg.click('#btn-mas'); await esp(500); await pg.fill('#una', 'maqueta de tecno mañana'); await esp(250); await pg.set_input_files('#una-campos .fotos input >> nth=0', png(1000, 700)); await esp(1200); await pg.fill('#una', 'maqueta de tecno para el lunes'); await esp(250)
    ok('fotos: también al anotar en una línea, y no se pierde si sigues escribiendo', await pg.locator('#una-campos .foto.ya').count() == 1); await pg.click('#una-ok'); await esp(800); ok('fotos: y queda en la tarea', len(await dato('tareas.at(-1).fotos')) == 1)
    # borrar la tarea y deshacer
    u = await dato('tareas.at(-1)'); await pg.click(f'.tarea[data-id="{u["id"]}"] .mas-op'); await esp(600); await pg.click('#e-borrar'); await esp(400); await pg.click('#aviso button'); await esp(800); ok('fotos: borrar la tarea y deshacer la deja con su foto', await dato("tareas.find(t => t.id === '" + u['id'] + "').fotos") == u['fotos'] and await pg.locator(f'.tarea[data-id="{u["id"]}"] .foto.ya').count() == 1)
    ok('fotos: sin errores', not errs, str(errs[:3])); await ctx.close()

# si el celular no deja guardar la foto, se dice y la tarea no queda apuntando a nada
async def fotos_sin_espacio(b):
    ctx, pg, errs = await nuevo(b, antes="const p = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (...a) { if (this.name === 'fotos') { this.transaction.abort(); throw new DOMException('lleno', 'QuotaExceededError'); } return p.apply(this, a); };"); esp = pg.wait_for_timeout
    await pg.click('.barra [data-ir=tareas]'); await esp(600); await pg.set_input_files('.fotos input >> nth=0', png(900, 700)); await esp(900)
    ok('fotos: si no caben, avisa y no deja nada a medias', 'No cupo' in await pg.inner_text('#aviso') and await pg.locator('.fotos .foto').count() == 0 and await pg.locator('.fotos-mas:not(.ocupado)').count() == 1, await pg.inner_text('#aviso')); await ctx.close()

# ---------- respaldo, copias y limpieza ----------
async def respaldo(b):
    ctx, pg, errs = await nuevo(b); esp = pg.wait_for_timeout; dato = lambda x: pg.evaluate('PUNTO.datos.' + x)
    await pg.click('#a-ajustes'); await esp(500)
    async with pg.expect_download() as d: await pg.click('#resp')
    v = json.load(open(await (await d.value).path(), encoding='utf-8')); ok('respaldo: sin fotos no pregunta nada y el archivo es el de siempre', 'fotos' not in v and len(v['tareas']) == len(json.loads(DEMO)['tareas']))
    await pg.click('.barra [data-ir=tareas]'); await esp(600); await pg.click('.tarea .mas-op >> nth=0'); await esp(500); await pg.set_input_files('#hoja .fotos input >> nth=1', [png(1200, 900), png(700, 500)]); await esp(1500); await pg.click('.hoja-cerrar'); await esp(500)
    t = await dato('tareas.find(t => t.fotos)'); await pg.click('.barra [data-ir=hoy]'); await esp(400); await pg.click('#a-ajustes'); await esp(500); await pg.click('#resp'); await esp(600)
    ok('respaldo: con fotos te deja elegir y dice cuánto pesa', 'Con fotos (' in await pg.inner_text('#r-con') and 'Sin fotos (' in await pg.inner_text('#r-sin') and '2 fotos' in await pg.inner_text('#hoja'), await pg.inner_text('#r-con'))
    async with pg.expect_download() as d: await pg.click('#r-sin')
    sin = open(await (await d.value).path(), encoding='utf-8').read(); await esp(700); ok('respaldo: «Sin fotos» no las mete', 'fotos' not in json.loads(sin)); await pg.click('#resp'); await esp(600)
    async with pg.expect_download() as d: await pg.click('#r-con')
    lleno = open(await (await d.value).path(), encoding='utf-8').read(); v = json.loads(lleno); await esp(700); ok('respaldo: «Con fotos» las lleva completas', sorted(v['fotos']) == sorted(t['fotos']) and all(x['grande'].startswith('data:image/jpeg;base64,') for x in v['fotos'].values())); await ctx.close()
    # otro celular, vacío
    ctx, pg, errs = await nuevo(b, None); esp = pg.wait_for_timeout; await pg.click('#a-ajustes'); await esp(500); await pg.set_input_files('#cargar', archivo('r.json', lleno)); await esp(700); ok('respaldo: al cargarlo dice cuántas fotos trae', 'con 2 fotos' in await pg.inner_text('#hoja'))
    await pg.click('#si'); await esp(1200); f = await pg.evaluate(FOTOS); ok('respaldo: en otro celular regresan las fotos', len(f) == 2 and sorted(x['bw'] for x in f) == [700, 1200]); ok('respaldo: y no se quedan metidas entre tus datos', await pg.evaluate("PUNTO.datos.fotos === undefined && !localStorage.getItem('punto-datos').includes('base64')"))
    await pg.click('.barra [data-ir=tareas]'); await esp(800); ok('respaldo: la tarea enseña sus fotos', await pg.locator(f'.tarea[data-id="{t["id"]}"] .foto.ya').count() == 2)
    await pg.click('.barra [data-ir=hoy]'); await esp(400); await pg.click('#a-ajustes'); await esp(500); await pg.click('#borrar-todo'); await esp(500); await pg.click('#si-copias'); await esp(900); ok('respaldo: «Borrar todo y las copias» también borra las fotos', len(await pg.evaluate(FOTOS)) == 0 and await pg.evaluate('PUNTO.datos.tareas.length') == 0)
    await pg.click('#a-ajustes'); await esp(500); await pg.set_input_files('#cargar', archivo('r.json', sin)); await esp(700); await pg.click('#si'); await esp(900); await pg.click('.barra [data-ir=tareas]'); await esp(800)
    await pg.click(f'.tarea[data-id="{t["id"]}"] .foto >> nth=0'); await esp(400); ok('respaldo: si se guardó sin fotos, la tarea lo dice en vez de fallar', 'no está en este celular' in await pg.inner_text('#aviso') and await pg.locator('#visor').count() == 0)
    # un respaldo editado a mano no mete nada raro
    v['fotos'] = {'"><img src=x>': {'grande': 'data:text/html;base64,PGI+', 'chica': 'x'}, 'bien': {'t': 1, 'w': 1, 'h': 1, 'grande': 'data:image/svg+xml;base64,PHN2Zz4=', 'chica': 'data:image/svg+xml;base64,PHN2Zz4='}}; v['tareas'][0]['fotos'] = ['"><script>window.__x=1</script>', 5, None]; v['tareas'][1]['fotos'] = 'no'
    await pg.click('.barra [data-ir=hoy]'); await esp(400); await pg.click('#a-ajustes'); await esp(500); await pg.set_input_files('#cargar', archivo('r.json', json.dumps(v))); await esp(700); await pg.click('#si'); await esp(900); await pg.click('.barra [data-ir=tareas]'); await esp(700)
    ok('respaldo: uno alterado no mete código ni archivos que no son fotos', len(await pg.evaluate(FOTOS)) == 0 and await pg.evaluate('window.__x') is None and await pg.evaluate("PUNTO.datos.tareas.every(t => !t.fotos || (Array.isArray(t.fotos) && t.fotos.every(x => /^[\\w-]+$/.test(x))))"))
    ok('respaldo: sin errores', not errs, str(errs[:3])); await ctx.close()

async def limpieza(b):
    ctx, pg, errs = await nuevo(b); esp = pg.wait_for_timeout
    await pg.click('.barra [data-ir=tareas]'); await esp(600); await pg.click('.tarea .mas-op >> nth=0'); await esp(500); await pg.set_input_files('#hoja .fotos input >> nth=1', [png(500, 400), png(501, 400), png(502, 400)]); await esp(1500); await pg.click('.hoja-cerrar'); await esp(500)
    ids = await pg.evaluate('PUNTO.datos.tareas.find(t => t.fotos).fotos')
    await pg.evaluate("ids => { const t = PUNTO.datos.tareas.find(t => t.fotos); t.fotos = [ids[0]]; }", ids)  # la 0 la usa la tarea, la 1 solo una copia y la 2 nadie
    await pg.evaluate("""id => new Promise(ok => { const r = indexedDB.open('punto-copias', 1); r.onsuccess = () => { const t = r.result.transaction('copias', 'readwrite'), d = JSON.parse(JSON.stringify(PUNTO.datos)); d.tareas = [{ ...d.tareas[0], fotos: [id] }]; t.objectStore('copias').put({ id: 'dia-2026-12-20', t: 1, dia: '2026-12-20', motivo: 'diaria', datosT: 1, datos: d }); t.oncomplete = () => { r.result.close(); ok(); }; }; })""", ids[1])
    quedan = lambda: pg.evaluate("() => new Promise(ok => { const r = indexedDB.open('punto-fotos', 1); r.onsuccess = () => { const q = r.result.transaction('fotos').objectStore('fotos').getAllKeys(); q.onsuccess = () => { r.result.close(); ok(q.result.sort()); }; }; })")
    n = await pg.evaluate('PUNTO.limpiarFotos()'); ok('limpieza: las fotos de hoy no se tocan (tal vez quieras deshacer)', n == 0 and await quedan() == sorted(ids))
    await pg.clock.set_fixed_time('2026-12-25T13:30:00-06:00'); n = await pg.evaluate('PUNTO.limpiarFotos()'); ok('limpieza: después se borra solo la que nadie usa', n == 1 and await quedan() == sorted(ids[:2]), str(n))
    await pg.evaluate("() => { const o = IDBDatabase.prototype.transaction; IDBDatabase.prototype.transaction = function (t, ...a) { if (String(t) === 'copias') throw new Error('no se pudo'); return o.call(this, t, ...a); }; PUNTO.datos.tareas.forEach(t => delete t.fotos); }")
    n = await pg.evaluate('PUNTO.limpiarFotos()'); ok('limpieza: si no puede leer las copias, no borra nada', n == 0 and await quedan() == sorted(ids[:2])); ok('limpieza: sin errores', not errs, str(errs[:3])); await ctx.close()

# con PIN: salir a la cámara bloquea la app, pero lo que escribías sigue ahí
async def candado(b):
    ctx, pg, errs = await nuevo(b); esp = pg.wait_for_timeout; await pg.click('#a-ajustes'); await esp(500)
    pin = await pg.evaluate("""async () => { const sal = btoa('0123456789abcdef'), k = await crypto.subtle.importKey('raw', new TextEncoder().encode('1234'), 'PBKDF2', false, ['deriveBits']), h = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: Uint8Array.from(atob(sal), c => c.charCodeAt(0)), iterations: 150000, hash: 'SHA-256' }, k, 256);
      return { sal, hash: btoa(String.fromCharCode(...new Uint8Array(h))) }; }"""); await pg.evaluate("p => { PUNTO.datos.ajustes.pin = p; PUNTO.datos.ajustes.bloqueoMin = 0; }", pin)
    fuera = lambda si: pg.evaluate("s => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => s }); document.dispatchEvent(new Event('visibilitychange')); }", si)
    async def abrir():
        for d in '1234': await pg.click(f'#candado [data-n="{d}"]')
        await esp(1200)
    await pg.click('#btn-mas'); await esp(500); await pg.fill('#una', 'maqueta de tecno mañana'); await esp(300)
    async with pg.expect_file_chooser() as fc: await pg.click('#una-campos .fotos label >> nth=0')
    await fuera(True); await esp(300); tapado = await pg.evaluate("(() => { const c = document.querySelector('#candado'), e = document.elementFromPoint(200, 700); return !c.hidden && c.contains(e); })()"); await fuera(False); await (await fc.value).set_files(png(900, 700)); await esp(1200)
    ok('candado: al volver de la cámara pide el PIN y tapa todo', tapado and await pg.locator('#candado').is_visible()); await abrir()
    ok('candado: y tu tarea sigue ahí, con la foto', await pg.locator('#candado').is_hidden() and await pg.input_value('#una') == 'maqueta de tecno mañana' and await pg.locator('#una-campos .foto.ya').count() == 1); await pg.click('#una-ok'); await esp(700); ok('candado: y se guarda', len(await pg.evaluate('PUNTO.datos.tareas.at(-1).fotos')) == 1)
    await pg.click('#btn-mas'); await esp(500); await pg.fill('#una', 'gasté 45 en comida'); await esp(4500); await fuera(True); await esp(200); await fuera(False); await esp(300); await abrir(); ok('candado: si sales a otra cosa, la hoja se cierra como siempre', await pg.locator('#hoja.abierta').count() == 0)
    await pg.click('.barra [data-ir=tareas]'); await esp(900); await pg.click('.fotos-fila .foto >> nth=0'); await esp(700); await fuera(True); await esp(400); ok('candado: una foto abierta no queda a la vista', await pg.locator('#visor').count() == 0 and await pg.locator('#candado').is_visible())
    ok('candado: sin errores', not errs, str(errs[:3])); await ctx.close()

# ---------- la imagen de la semana ----------
async def semana(b):
    lun = HOY - dt.timedelta(days=HOY.weekday()); f = lambda i: (lun + dt.timedelta(days=i)).isoformat(); T = lambda i, d, hecha=None: {'id': f't{i}', 'materia': 'Química', 'texto': 'Secreto', 'tipo': 'tarea', 'fecha': f(d), 'hecha': hecha is not None, 'hechaEn': f(hecha) if hecha is not None else None, 'creada': i}
    tareas = [T(1, 0, 0), T(2, 1, 1), T(3, 1, 2), T(4, 2, 2), T(5, 4), T(6, 6), T(7, -3, -4), T(8, -2, -2), T(9, 9)]; est = [(0, 25), (1, 60), (2, 15), (2, 1), (-1, 90)]
    datos = con(tareas=tareas, estudio=[{'id': f'e{i}', 'fecha': f(d), 'min': m, 'materia': 'Química'} for i, (d, m) in enumerate(est)]); datos['ajustes']['nombre'] = 'Rigoberta'
    ctx, pg, errs = await nuevo(b, datos, antes="window.__t = []; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { window.__t.push(t); return f.call(this, t, ...a); };"); esp = pg.wait_for_timeout
    await pg.click('.barra [data-ir=tareas]'); await esp(700); await pg.click('#ver-semana'); await esp(1000)
    # se leen los pixeles de la imagen y se comparan con lo que debería haber prendido
    LEE = """() => { const c = document.querySelector('#sem-img'), x = c.getContext('2d'), v = (a, b) => { const d = x.getImageData(Math.round(a), Math.round(b), 1, 1).data; return d[0] > 200 && d[1] > 200 ? 1 : d[0] > 180 ? 'r' : 0; };
      const p = x.getImageData(0, 150, 1080, 153).data, sol = [0, 0, 0]; for (let k = 0; k < p.length; k += 4) if (p[k] > 250 && p[k + 1] > 250 && p[k + 2] > 250) { sol[0]++; sol[1] += k / 4 % 1080; sol[2] += 150 + Math.floor(k / 4 / 1080); } // el sol es el único disco de blanco puro arriba de la constelación
      // estrellas prendidas: manchas de blanco puro en el lugar de la constelación (las rayitas que las unen son más tenues)
      const L = 640, A = 210, f = x.getImageData(220, 305, L, A).data, visto = new Uint8Array(L * A), blanca = q => f[q * 4] > 250 && f[q * 4 + 1] > 250 && f[q * 4 + 2] > 250; let estrellas = 0;
      for (let q = 0; q < L * A; q++) if (!visto[q] && blanca(q)) { estrellas++; const cola = [q]; visto[q] = 1; while (cola.length) { const c0 = cola.pop(), cx = c0 % L; for (const d of [-1, 1, -L, L, -L - 1, -L + 1, L - 1, L + 1]) { const w = c0 + d; if (w < 0 || w >= L * A || Math.abs(w % L - cx) > 1 || visto[w] || !blanca(w)) continue; visto[w] = 1; cola.push(w); } } }
      return { w: c.width, h: c.height, estrellas, sol: [sol[1] / sol[0], sol[2] / sol[0]], estudio: Array.from({ length: 7 }, (_, d) => Array.from({ length: 5 }, (_, k) => v(100 + d * 58, 1260 - k * 25)).filter(Boolean).length), racha: Array.from({ length: 7 }, (_, y) => Array.from({ length: 4 }, (_, a) => v(649 + a * 19, 1158 + y * 19)).map(p => (p ? '#' : '.')).join('')).join('') }; }"""
    r = await pg.evaluate(LEE); ok('semana: la imagen mide 1080 × 1350', (r['w'], r['h']) == (1080, 1350))
    # vencen esta semana 6, entregadas 4 (3 a tiempo). El arco es la semana: el sol va en 4/6 del camino (radio 430, 64.2° a cada lado del centro)
    g = math.radians(-64.2 + 128.4 * 4 / 6); x, y = 540 + 430 * math.sin(g), 668 - 430 * math.cos(g); ok('semana: el sol va en 4 de 6', math.dist(r['sol'], (x, y)) < 2, f"{[round(v, 1) for v in r['sol']]} · {x:.1f}, {y:.1f}")
    ok('semana: una estrella prendida por cada entrega', r['estrellas'] == 4, str(r['estrellas']))
    ok('semana: el estudio de cada día, un punto por cada 15 min', r['estudio'] == [2, 4, 2, 0, 0, 0, 0], str(r['estudio']))
    # racha: de la más nueva hacia atrás, hasta la primera tarde. t4 (a tiempo) y luego t3 (tarde) → 1
    ok('semana: la racha', r['racha'] == '..#..##...#...#...#...#..###', r['racha'])
    t = await pg.evaluate('window.__t.join(" | ")'); ok('semana: el texto dice lo mismo', '| 4 | de 6 entregas' in t and '3 a tiempo' in t and '1 h 41 min' in t and '21 al 27 de diciembre' in t, t)
    ok('semana: no lleva tu nombre, ni materias, ni dinero', not re.search(r'Rigoberta|Química|Secreto|\$', t)); et = await pg.get_attribute('#sem-img', 'aria-label'); ok('semana: el lector de pantalla la describe', '4 de 6 entregas' in et and '1 h 41 min' in et, et)
    async with pg.expect_download() as d: await pg.click('#sem-ok')
    p = open(await (await d.value).path(), 'rb').read(); ok('semana: «Compartir» da un PNG de ese tamaño', (await d.value).suggested_filename == f'punto-semana-{f(0)}.png' and p[:8] == b'\x89PNG\r\n\x1a\n' and struct.unpack('>II', p[16:24]) == (1080, 1350), f'{len(p) // 1000} KB')
    await pg.evaluate('window.__t = []'); await pg.click('#sem-cual [data-v="1"]'); await esp(800); r, t = await pg.evaluate(LEE), await pg.evaluate('window.__t.join(" | ")')
    ok('semana: la pasada trae lo suyo y la racha que llevabas entonces', 'de 2 entregas' in t and 'todas a tiempo' in t and '14 al 20 de diciembre' in t and r['estudio'] == [0, 0, 0, 0, 0, 0, 3] and r['racha'] == '.##.#..#...#..#..#..#...####', f"{t} {r['estudio']} {r['racha']}")
    await pg.click('.hoja-cerrar'); await esp(500); await pg.click('.barra [data-ir=hoy]'); await esp(500); await pg.click('#a-resumen'); await esp(900); ok('semana: también está en el Resumen, con su frase', '4 de 6 entregas' in await pg.inner_text('.sem-frase'), await pg.inner_text('.sem-frase')); await pg.click('#ver-semana'); await esp(700); ok('semana: y se abre desde ahí', await pg.locator('#sem-img').count() == 1)
    ok('semana: sin errores', not errs, str(errs[:3])); await ctx.close()
    # sin nada, y sin entregas pero con estudio
    ctx, pg, errs = await nuevo(b, con(tareas=[], estudio=[])); await pg.click('.barra [data-ir=tareas]'); await pg.wait_for_timeout(600); await pg.click('#ver-semana'); await pg.wait_for_timeout(700); ok('semana: sin nada no ofrece compartir una imagen vacía', await pg.locator('#sem-ok').is_disabled() and 'Cuando entregues' in await pg.inner_text('#sem-nota')); await ctx.close()
    ctx, pg, errs = await nuevo(b, con(tareas=[], estudio=[{'id': 'e', 'fecha': f(1), 'min': 200, 'materia': None}])); await pg.click('.barra [data-ir=tareas]'); await pg.wait_for_timeout(600); await pg.click('#ver-semana'); await pg.wait_for_timeout(700); r = await pg.evaluate(LEE)
    ok('semana: sin entregas enseña tu estudio; un día largo cambia la escala y no se sale', await pg.locator('#sem-ok').is_enabled() and r['estudio'][1] == 4 and sum(r['estudio']) == 4 and '3 h 20 min' in await pg.get_attribute('#sem-img', 'aria-label'), str(r['estudio'])); await ctx.close()

# ---------- pantallas, contraste, teclado y movimiento reducido ----------
async def pantallas(b): await pantallas_en(b, (360, 1280))
async def pantallas2(b): await pantallas_en(b, (375, 412, 768))
async def pantallas_en(b, anchos):
    ctx, pg, errs = await nuevo(b); esp = pg.wait_for_timeout; malos, contraste, chicos, solapes = [], [], [], []
    async def revisar(nombre, sel):
        o = await pg.evaluate(DESBORDE); h = await pg.evaluate("(() => { const p = document.querySelector('#hoja.abierta .hoja-panel'); return p ? p.scrollWidth - p.clientWidth : 0; })()")
        if o > 0 or h > 0: malos.append(f'{nombre} {o}/{h}px')
        contraste.extend(f'{nombre}: {x}' for x in await pg.evaluate(CONTRASTE, sel))
        chicos.extend(await pg.evaluate("([s, n]) => [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.width < 24 || r.height < 24); }).map(e => n + ' ' + (e.id || e.className))", [f'{sel.split(" ")[0]} :is(button, a, select, .campo, label.btn-chico)', nombre]))
        solapes.extend(await pg.evaluate("n => { const l = [...document.querySelectorAll('.una-f')].filter(e => e.offsetParent).map(e => [...e.children].map(c => c.getBoundingClientRect())); return l.flatMap((r, i) => r.slice(1).some((x, k) => x.left < r[k].right - .5) ? [n + ' renglón ' + i] : []); }", nombre))
    foto = png(900, 700)
    for w in anchos:
        await pg.set_viewport_size({'width': w, 'height': 860}); await pg.click('.barra [data-ir=tareas]'); await esp(500)
        for i, t in enumerate(('maqueta de tecno', 'gasté en maquinitas el lunes pasado', 'le presté 200 a Rita', 'saqué 85 en química', 'cumple de Rita', 'examen de historia el viernes')):
            await pg.click('#btn-mas'); await esp(480); await pg.fill('#una', t); await esp(420)
            if i == 0: await pg.set_input_files('#una-campos .fotos input >> nth=1', [foto] * 4); await esp(1500)
            await revisar(f'línea {i} {w}', '#hoja *')
            if i == 0 and w == anchos[0]: await pg.click('#una-ok'); await esp(700)
            else: await pg.click('.hoja-cerrar'); await esp(450)
        await revisar(f'tareas {w}', '#vista *'); await pg.click('.fotos-fila .foto >> nth=0'); await esp(600); await revisar(f'visor {w}', '#visor *')
        fuera = await pg.evaluate("[...document.querySelectorAll('#visor button')].filter(b => { const r = b.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.bottom > innerHeight; }).length"); malos.extend([f'visor {w}: {fuera} botones fuera'] if fuera else []); await pg.keyboard.press('Escape'); await esp(400)
        await pg.click('.tarea:has(.fotos-fila) .mas-op'); await esp(550); await revisar(f'opciones {w}', '#hoja *'); await pg.click('.hoja-cerrar'); await esp(450); await pg.click('#ver-semana'); await esp(700); await revisar(f'semana {w}', '#hoja *'); await pg.click('.hoja-cerrar'); await esp(450)
    et = ', '.join(map(str, anchos)); ok(f'pantallas {et}: nada se sale', not malos, str(malos[:6])); ok(f'pantallas {et}: contraste de 4.5 o más', not contraste, str(sorted(set(contraste))[:6])); ok(f'pantallas {et}: todo se puede tocar (24 px o más)', not chicos, str(sorted(set(chicos))[:6])); ok(f'pantallas {et}: los renglones de la ficha no se enciman', not solapes, str(solapes[:4]))
    ok(f'pantallas {et}: sin errores', not errs, str(errs[:3])); await ctx.close()

async def quieto(b):
    ctx, pg, errs = await nuevo(b, reduced_motion='reduce'); esp = pg.wait_for_timeout; vivas = "document.getAnimations().filter(x => x.playState === 'running' && x.effect.getTiming().duration > 1).length"
    await pg.click('#btn-mas'); await esp(350); await pg.fill('#una', 'examen de química el viernes'); await esp(120); a = await pg.evaluate(vivas); await pg.click('.hoja-cerrar'); await esp(400)
    await pg.click('.barra [data-ir=tareas]'); await esp(300); await pg.click('#ver-semana'); await esp(60); c = await pg.evaluate(vivas); await pg.click('.hoja-cerrar'); await esp(400)
    await pg.click('.tarea .mas-op >> nth=0'); await esp(350); await pg.set_input_files('#hoja .fotos input >> nth=1', png(600, 500)); await esp(900); await pg.click('#hoja .foto'); await esp(120); d = await pg.evaluate(vivas)
    ok('movimiento reducido: ficha, imagen y foto aparecen sin animarse', (a, c, d) == (0, 0, 0) and await pg.locator('#visor img').count() == 1, f'{a} {c} {d}'); ok('movimiento reducido: sin errores', not errs, str(errs[:3])); await ctx.close()
    # solo con teclado
    ctx, pg, errs = await nuevo(b, is_mobile=False, has_touch=False); esp = pg.wait_for_timeout; await pg.focus('#btn-mas'); await pg.keyboard.press('Enter'); await esp(600)
    for _ in range(4):
        await pg.keyboard.press('Tab')
        if await pg.evaluate("document.activeElement.id") == 'una': break
    await pg.keyboard.type('gasté 45 en comida', delay=15); await esp(300); await pg.keyboard.press('Enter'); await esp(200); await pg.keyboard.press('Enter'); await esp(700); ok('teclado: se anota sin tocar la pantalla', await pg.evaluate("PUNTO.datos.movs.at(-1).monto") == 45); await ctx.close()

# ---------- los datos abren en la versión anterior y de regreso ----------
async def ida_y_vuelta(b):
    if not U_V6: return
    d = con(); d['tareas'][0]['fotos'] = ['f1', 'f2']; ctx, pg, errs = await nuevo(b, d, url=U_V6); await pg.click('#ojo'); await pg.wait_for_timeout(500); d6 = await pg.evaluate("localStorage.getItem('punto-datos')")
    ok('v6: abre los datos nuevos y conserva la lista de fotos aunque no la entienda', json.loads(d6)['tareas'][0].get('fotos') == ['f1', 'f2'] and not errs, str(errs[:2])); await ctx.close()
    ctx, pg, errs = await nuevo(b, d6); ok('v6: de regreso, la v7 abre lo que guardó', await pg.evaluate('PUNTO.datos.tareas[0].fotos.length') == 2 and not errs); await ctx.close()
    # un respaldo con fotos cargado por error en la v6 las deja entre los datos: la v7 las pasa a su lugar
    ctx, pg, errs = await nuevo(b); await pg.click('.barra [data-ir=tareas]'); await pg.wait_for_timeout(600); await pg.click('.tarea .mas-op >> nth=0'); await pg.wait_for_timeout(500); await pg.set_input_files('#hoja .fotos input >> nth=1', png(640, 480)); await pg.wait_for_timeout(1000); await pg.click('.hoja-cerrar'); await pg.wait_for_timeout(500); await pg.click('.barra [data-ir=hoy]'); await pg.wait_for_timeout(500); await pg.click('#a-ajustes'); await pg.wait_for_timeout(500); await pg.click('#resp'); await pg.wait_for_timeout(600)
    async with pg.expect_download() as x: await pg.click('#r-con')
    r = open(await (await x.value).path(), encoding='utf-8').read(); await ctx.close()
    ctx, pg, errs = await nuevo(b, None, url=U_V6); await pg.click('#a-ajustes'); await pg.wait_for_timeout(500); await pg.set_input_files('#cargar', archivo('r.json', r)); await pg.wait_for_timeout(600); await pg.click('#si'); await pg.wait_for_timeout(900); d6 = await pg.evaluate("localStorage.getItem('punto-datos')"); ok('v6: un respaldo con fotos también se puede cargar ahí', 'base64' in d6 and not errs, str(errs[:2])); await ctx.close()
    ctx, pg, errs = await nuevo(b, d6); await pg.wait_for_timeout(1200); ok('v6: y al actualizar, las fotos pasan a su lugar', len(await pg.evaluate(FOTOS)) == 1 and 'base64' not in await pg.evaluate("localStorage.getItem('punto-datos')") and not errs, str(errs[:2])); await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pruebas = [linea, ficha, fotos, fotos_sin_espacio, respaldo, limpieza, candado, semana, pantallas, pantallas2, quieto, ida_y_vuelta]; solo = os.environ.get('SOLO')
        async def segura(f):
            try: await asyncio.wait_for(f(b), 150)  # si algo se queda esperando, que falle en vez de colgarse
            except Exception as e: ok(f'{f.__name__}: la prueba llegó al final', False, repr(e)[:400])
        await asyncio.gather(*[segura(f) for f in pruebas if not solo or f.__name__ in solo.split(',')])  # cada una en su propio perfil: van a la vez
        await b.close()
    malos = [n for n, c in RES if not c]; print(f'\n{len(RES) - len(malos)} de {len(RES)} pasan' + (f' · fallan: {malos}' if malos else '')); sys.exit(1 if malos else 0)
if __name__ == '__main__': asyncio.run(main())
