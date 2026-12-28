"""Pruebas de Punto v9: cada sección es otro lugar bajo el mismo cielo, y los cuadros de Hoy son ventanas a esos lugares. Datos y nombres ficticios.
Lo que enseña cada paisaje (alturas, luces, nieve, saldo, lunas) se compara contra un cálculo hecho aquí, aparte de la app.
Uso: python pruebas/prueba_v9.py http://localhost:8077/ [http://localhost:8061/ con la versión 8, para probar que los datos abren en las dos]
     SOLO=tareas,dinero python pruebas/prueba_v9.py …   corre solo esos grupos"""
import asyncio, datetime as dt, json, math, os, re, subprocess, sys
from playwright.async_api import async_playwright
U = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8077/'
U_V8 = sys.argv[2] if len(sys.argv) > 2 else None
AQUI = os.path.dirname(os.path.abspath(__file__)); DIA = '2026-12-22'; HOY = dt.date.fromisoformat(DIA)  # martes
CONTRASTE = re.search(r'CONTRASTE = r"""(.*?)"""', open(os.path.join(AQUI, 'prueba_v2.py'), encoding='utf-8').read(), re.S).group(1)
MESES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(); RES = []
def ok(nombre, cond, extra=''):
    RES.append((nombre, bool(cond))); print(('PASA ' if cond else 'FALLA') + ' · ' + nombre + (f' — {extra}'.replace('\n', ' ') if extra else ''), flush=True)
DEMO = json.loads(subprocess.run(['node', os.path.join(AQUI, 'datos-demo.mjs'), DIA], capture_output=True, check=True).stdout.decode('utf-8'))
def con(**k): return {**json.loads(json.dumps(DEMO)), **k}
dia = lambda n: str(HOY + dt.timedelta(days=n))
def tarea(i, n, tipo='tarea', hecha=None, materia='Química', texto=None): return {'id': f't{i}', 'materia': materia, 'texto': texto or f'Ejercicio {i}', 'tipo': tipo, 'fecha': dia(n), 'hecha': hecha is not None, 'hechaEn': dia(hecha) if hecha is not None else None, 'creada': i}
def clase(i, d, ini, fin, materia, salon=''): return {'id': f'c{i}', 'materia': materia, 'dia': d, 'ini': ini, 'fin': fin, 'salon': salon}
async def nuevo(b, datos=None, url=U, hora='13:30', d=DIA, **kw):
    o = dict(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='es-MX', timezone_id='America/Mexico_City'); o.update(kw)
    ctx = await b.new_context(**o); t = datos if isinstance(datos, str) else json.dumps(datos or DEMO)
    await ctx.add_init_script("if (!localStorage.getItem('__v9')) { localStorage.setItem('punto-datos', " + json.dumps(t) + "); localStorage.setItem('__v9', '1'); }")
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append('ERR ' + str(e))); pg.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and errs.append('CON ' + m.text))
    await pg.clock.set_fixed_time(f'{d}T{hora}:00-06:00'); await pg.goto(url); await pg.wait_for_timeout(1000); return ctx, pg, errs
async def ve(pg, s, ms=900):
    if s in ('personal', 'horario', 'calif'): await pg.click('.barra [data-ir=tareas]'); await pg.wait_for_timeout(450); await pg.wait_for_function('!document.documentElement.dataset.vt'); await pg.click(f'#t-lista [data-v={s}]')
    elif s in ('resumen', 'ajustes'): await pg.click('.barra [data-ir=hoy]'); await pg.wait_for_timeout(450); await pg.click(f'#a-{s}')
    else: await pg.click(f'.barra [data-ir={s}]')
    await pg.wait_for_timeout(ms)
# posición de cada figura en unidades del dibujo (400 × 168)
POS = "s => { const r = document.querySelector('.escena .esc-lienzo').getBoundingClientRect(), k = 400 / r.width; return [...document.querySelectorAll('.escena ' + s)].map(e => { const q = e.getBoundingClientRect(); return [(q.left + q.width / 2 - r.left) * k, (q.top + q.height / 2 - r.top) * k, (q.top - r.top) * k, q.height * k]; }); }"
nota = lambda pg: pg.inner_text('#esc-nota')
async def arrastre(pg, puntos, soltar=True):
    c = await pg.context.new_cdp_session(pg); t = lambda q: {'touchPoints': [{'x': q[0], 'y': q[1]}]}; await c.send('Input.dispatchTouchEvent', {'type': 'touchStart', **t(puntos[0])})
    for q in puntos[1:]: await c.send('Input.dispatchTouchEvent', {'type': 'touchMove', **t(q)}); await pg.wait_for_timeout(16)
    if soltar: await c.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    return c

async def tareas(b):
    T = [tarea(1, 0), tarea(2, 1, 'examen', materia='Inglés'), tarea(3, 3), tarea(4, 8), tarea(5, 20, 'examen'), tarea(6, -2), tarea(7, 0, hecha=0)]; ctx, pg, errs = await nuevo(b, con(tareas=T)); await ve(pg, 'tareas'); p = await pg.evaluate(POS, '.es-t'); y = [q[1] for q in p]
    ok('tareas: una estrella por pendiente, en orden de entrega', len(p) == 6 and [q[0] for q in p] == sorted(q[0] for q in p)); ok('tareas: mientras menos falta, más baja está', y == sorted(y, reverse=True) and y[0] > 100 and y[-1] < 40, str([round(v) for v in y]))
    ok('tareas: los exámenes van con círculo rojo y la que se pasó va sin rellenar', await pg.locator('.escena .es-ex').count() == 2 and await pg.locator('.escena .es-t.tarde').count() == 1 and 'rojas son exámenes' in await nota(pg))
    r = await pg.evaluate("(() => { const r = document.querySelector('#lienzo').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()"); x = r[0] + p[2][0] / 400 * r[2]; yy = r[1] + r[3] * .6
    c = await arrastre(pg, [(x + 90, yy)] + [(x + 90 - 10 * i, yy) for i in range(1, 10)], soltar=False); await pg.wait_for_timeout(300); t = await nota(pg); m = await pg.evaluate(POS, '.esc-marca'); ok('tareas: al deslizar el dedo dice cuál es, y el aro queda encima', t.startswith('Inglés Examen · mañana') and math.dist(m[0][:2], p[2][:2]) < 4, f'{t} {math.dist(m[0][:2], p[2][:2]):.1f}')
    await c.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await pg.wait_for_timeout(2900); ok('tareas: al soltar regresa la explicación', (await nota(pg)).startswith('Cada estrella'))
    await arrastre(pg, [(200, yy)] + [(200, yy - 20 * i) for i in range(1, 9)]); await pg.wait_for_timeout(400); ok('tareas: bajar la página desde el paisaje funciona', await pg.evaluate('scrollY') > 60 and (await nota(pg)).startswith('Cada estrella')); await pg.evaluate('scrollTo(0, 0)')
    antes = await pg.locator('.escena .es-t').count(); await pg.click('.tarea:not(.hecha) .palomita >> nth=0'); await pg.wait_for_timeout(1300); ok('tareas: al entregar una, su estrella se va', await pg.locator('.escena .es-t').count() == antes - 1); ok('tareas: sin errores', not errs, str(errs[:2])); await ctx.close()
    ctx, pg, errs = await nuevo(b, con(tareas=[tarea(i, i // 2) for i in range(40)])); await ve(pg, 'tareas'); ok('tareas: con 40 pendientes no se amontonan (16 máximo)', await pg.locator('.escena .es-t').count() == 16); await ctx.close()
    ctx, pg, errs = await nuevo(b, con(tareas=[tarea(1, 2, materia='<img src=x onerror=window.__mal=1>', texto='<b>x</b>')])); await ve(pg, 'tareas'); await pg.focus('#lienzo'); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(200); ok('tareas: un nombre con código se lee como texto', '<img src=x' in await nota(pg) and not await pg.evaluate('window.__mal')); await ctx.close()

async def pueblo(b):
    P = [{'id': f'p{i}', 'texto': f'Encargo {i}', 'fecha': dia(2) if i == 1 else None, 'hecha': i in (0, 3), 'hechaEn': dia(-1) if i in (0, 3) else None, 'creada': i} for i in range(6)]; ctx, pg, errs = await nuevo(b, con(pendientes=P)); await ve(pg, 'personal')
    ok('pueblo: una casa por pendiente y la luz prendida en las hechas', await pg.locator('.escena .casa').count() == 6 and await pg.evaluate("[...document.querySelectorAll('.escena .ventana')].map(v => v.classList.contains('si'))") == [True, False, False, True, False, False]); await pg.click('#lista-personal .palomita >> nth=0'); await pg.wait_for_timeout(1200)
    ok('pueblo: al terminar uno se prende su luz', await pg.locator('.escena .ventana.si').count() == 3); await pg.focus('#lienzo'); await pg.keyboard.press('Home'); await pg.wait_for_timeout(150); a = await nota(pg); await pg.keyboard.press('End'); await pg.wait_for_timeout(150); z = await nota(pg); ok('pueblo: con el teclado se recorre casa por casa', a == 'Encargo 0 · hecho' and z == 'Encargo 5 · sin fecha', f'{a} | {z}'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(100); ok('pueblo: Escape regresa la explicación', (await nota(pg)).startswith('Cada casa') and not errs); await ctx.close()

async def horario(b):
    H = [clase(1, 2, '07:00', '07:50', 'Química'), clase(2, 2, '09:00', '10:00', 'Inglés', 'Aula 4'), clase(3, 4, '05:00', '06:00', 'Deportes'), clase(4, 4, '20:00', '21:00', 'Taller')]; ctx, pg, errs = await nuevo(b, con(horario=H), hora='09:20'); await ve(pg, 'horario'); mins = lambda h: int(h[:2]) * 60 + int(h[3:])
    EX = "[...document.querySelectorAll('.escena .ar-c')].map(x => { const n = x.getTotalLength(), q = d => { const p = x.getPointAtLength(d); return [p.x, p.y]; }; return [q(0), q(n)]; })"
    def en(t, ini, fin): g = math.radians(-64.2 + 128.4 * (t - ini) / (fin - ini)); return 200 + 211 * math.sin(g), 233 - 211 * math.cos(g)
    async def revisa(d, ini, fin): e = await pg.evaluate(EX); L = [c for c in H if c['dia'] == d]; return len(e) == len(L) and max(math.dist(q, en(mins(c[k]), ini, fin)) for c, x in zip(L, e) for k, q in (('ini', x[0]), ('fin', x[1]))) < 5
    ok('horario: cada clase va en su lugar del arco', await revisa(2, 360, 1170)); s = await pg.evaluate(POS, '.sol .astro'); ok('horario: el sol va sobre el arco, en la hora de ahorita', math.dist(s[0][:2], en(560, 360, 1170)) < 2 and await pg.locator('.escena .ar-c.va').count() == 1, str(s[0][:2]))
    await pg.click('#h-dias [data-v="4"]'); await pg.wait_for_timeout(500); ok('horario: al elegir otro día cambia el arco (y se estira si hay clases muy temprano o tarde)', await revisa(4, 300, 1260) and await pg.locator('.escena .va, .escena .paso').count() == 0 and 'de 5:00 a 21:00' in await nota(pg), await nota(pg))
    await pg.click('#h-dias [data-v="5"]'); await pg.wait_for_timeout(500); ok('horario: un día sin clases dice que está libre', await pg.locator('.escena .ar-c').count() == 0 and 'lo tienes libre' in await nota(pg) and not errs, str(errs[:2])); await ctx.close()

async def montes(b):
    C = [('Arte', [95]), ('Biología', [70, 70]), ('Cálculo', [52, 60]), ('Dibujo', [82]), ('Español', [69.9])]; cal = [{'id': f'k{i}{j}', 'materia': m, 'nombre': 'Parcial', 'valor': v, 'peso': None, 'fecha': dia(-9)} for i, (m, vs) in enumerate(C) for j, v in enumerate(vs)]; d = con(calificaciones=cal); d['ajustes'].update(escala=100, aprobatoria=70); ctx, pg, errs = await nuevo(b, d); await ve(pg, 'calif')
    g = await pg.evaluate("[...document.querySelectorAll('.escena .monte')].map(e => { const p = e.parentElement, n = p.querySelector('.nieve'), b = e.getBBox(); return [b.x + b.width / 2, b.y, n ? n.getBBox().y + n.getBBox().height : null, !!p.querySelector('.abajo')]; }).sort((a, b) => a[0] - b[0])"); raya = await pg.evaluate("document.querySelector('.escena .raya').getBBox().y"); prom = [sum(v) / len(v) for _, v in C]
    alt = [q[1] for q in g]; k = (alt[2] - alt[0]) / (prom[0] - prom[2]); ok('montañas: una por materia, con la altura de su promedio', len(g) == 5 and all(abs((alt[i] - alt[0]) - k * (prom[0] - v)) < .5 for i, v in enumerate(prom)), str([round(a) for a in alt]))
    ok('montañas: la raya está en la calificación con la que pasas', abs(raya - (alt[0] + k * (95 - 70))) < .5 and (await pg.text_content('.escena .raya-t')) == '70'); ok('montañas: hay nieve solo arriba de esa raya, y punto rojo en las que van abajo', [q[2] is not None for q in g] == [True, False, False, True, False] and all(abs(q[2] - raya) < .5 for q in g if q[2]) and [q[3] for q in g] == [False, False, True, False, True], str(g))
    await pg.focus('#lienzo'); await pg.keyboard.press('Home'); await pg.keyboard.press('ArrowRight'); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(150); t = await nota(pg); ok('montañas: dice el promedio y cuánto falta para pasar', t == 'Cálculo · 56 · te faltan 14 para pasar', t); ok('montañas: sin errores', not errs, str(errs[:2])); await ctx.close()

async def dinero(b):
    ctx, pg, errs = await nuevo(b); await ve(pg, 'dinero'); ids = {c['id'] for c in DEMO['cuentas']}; ini = sum(c.get('inicial', 0) or 0 for c in DEMO['cuentas'])
    v = await pg.evaluate("(async () => { const c = document.querySelector('#lienzo'), r = []; c.focus(); c.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' })); for (let i = 0; i < 30; i++) { r.push(c.getAttribute('aria-valuetext')); c.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' })); } return r; })()"); n = [float(re.sub(r'[^\d.-]', '', x.split('.  ')[0].split('. ·')[0].replace('−', '-'))) for x in v]
    total = float(await pg.get_attribute('.saldo-total', 'data-cuenta')); gasto = [sum(m['monto'] for m in DEMO['movs'] if m['tipo'] == 'salida' and m['fecha'] == dia(-29 + i)) - sum(m['monto'] for m in DEMO['movs'] if m['tipo'] == 'entrada' and m['fecha'] == dia(-29 + i)) for i in range(30)]; normales = [i for i in range(1, 30) if not any(m['fecha'] == dia(-29 + i) and m['tipo'] not in ('salida', 'entrada', 'traspaso') for m in DEMO['movs'])]
    ok('mar: recorre 30 días y termina en lo que tienes hoy', len(v) == 30 and v[-1].endswith('hoy') and abs(n[-1] - total) < 1, f'{v[-1]} {total}'); ok('mar: el saldo de cada día baja o sube lo que gastaste o entró', all(abs((n[i - 1] - n[i]) - gasto[i]) <= 1.01 for i in normales), f'{len(normales)} días')
    pts = await pg.evaluate("(() => { const o = document.querySelector('.escena .ola'), L = o.getTotalLength(), r = []; for (let i = 0; i < 30; i++) { const x = 16 + i * 348 / 29; let a = 0, b = L; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (o.getPointAtLength(m).x < x) a = m; else b = m; } r.push(o.getPointAtLength(a).y); } return r; })()"); a, z = min(n), max(n)
    ok('mar: la superficie tiene la forma de tu saldo', max(abs(y - (122 - 62 * (q - a) / (z - a))) for y, q in zip(pts, n)) < 1.2); s = await pg.evaluate("document.querySelector('.escena .velero').getAttribute('transform').match(/[\\d.]+/g).map(Number)"); ok('mar: el velero va en hoy, sobre el agua', abs(s[0] - 364) < .2 and abs(s[1] - pts[-1]) < 1.2, str(s))
    await pg.evaluate('document.activeElement.blur()'); await pg.click('#ojo'); await pg.wait_for_timeout(600); h = await pg.evaluate("document.querySelector('.escena').outerHTML + document.querySelector('#esc-nota').outerHTML"); y = await pg.evaluate("(() => { const b = document.querySelector('.escena .ola').getBBox(); return b.height; })()"); sin = re.sub(r'data-cuenta="[^"]*"', '', h)
    ok('mar: con las cantidades ocultas queda plano y no dice ningún número', y < .5 and await pg.locator('#lienzo').count() == 0 and not re.search(r'\$\d', sin) and 'en calma' in h, f'{y}'); await ve(pg, 'hoy'); ok('mar: tampoco se nota en el cuadro de Hoy', await pg.evaluate("document.querySelector('.w-dinero-c .ola').getBBox === undefined || (() => { const n = document.querySelector('.w-dinero-c .ola').getAttribute('d').match(/-?[\\d.]+/g).map(Number).filter((_, i) => i % 2); return Math.max(...n) - Math.min(...n); })() < .5")); ok('mar: sin errores', not errs, str(errs[:2])); await ctx.close()

async def globos(b):
    f = lambda n: HOY + dt.timedelta(days=n); G = [('Rita', 40), ('Beto', 3), ('Nora', 200), ('Ciro', 0)]; per = [{'id': f'g{i}', 'nombre': x, 'dia': f(n).day, 'mes': f(n).month, 'anio': None, 'relacion': '', 'ideas': ''} for i, (x, n) in enumerate(G)]; ctx, pg, errs = await nuevo(b, con(personas=per)); await ve(pg, 'gente'); q = sorted(await pg.evaluate(POS, '.globo'))
    ok('globos: uno por persona; mientras menos falta, más bajo y más grande', len(q) == 4 and [round(x[1]) for x in q] == sorted([round(x[1]) for x in q], reverse=True) and all(a[3] > z[3] + .5 for a, z in zip(q, q[1:])), str([(round(x[1]), round(x[3])) for x in q])); ok('globos: el que sigue es el rojo', await pg.locator('.globo.sig').count() == 1 and abs((await pg.evaluate(POS, '.globo.sig'))[0][0] - q[0][0]) < .1)
    T = []; await pg.focus('#lienzo'); await pg.keyboard.press('Home')
    for _ in range(4): await pg.wait_for_timeout(60); T.append(await nota(pg)); await pg.keyboard.press('ArrowRight')
    ok('globos: dice quién y cuánto falta', T[0] == 'Ciro · ¡es hoy! · 22 de diciembre'.replace(' · 22 de diciembre', '') and T[1] == 'Beto · en 3 días · 25 de diciembre' and T[2].startswith('Rita · en 40 días') and T[3].startswith('Nora · en 200 días'), str(T)); ok('globos: sin errores', not errs, str(errs[:2])); await ctx.close()

async def ciudad(b):
    T = [tarea(1, 0, hecha=0), tarea(2, -1, hecha=0), tarea(3, -3, hecha=-3), tarea(4, 5), tarea(5, -30, hecha=-20)]; P = [{'id': 'p', 'texto': 'x', 'fecha': None, 'hecha': True, 'hechaEn': dia(-3), 'creada': 1}]; E = [{'id': 'e1', 'fecha': dia(-3), 'min': 60, 'materia': None}, {'id': 'e2', 'fecha': dia(-13), 'min': 25, 'materia': None}]; ctx, pg, errs = await nuevo(b, con(tareas=T, pendientes=P, estudio=E)); await ve(pg, 'resumen')
    r = await pg.evaluate("[...document.querySelectorAll('.escena .llega')].map(g => g.querySelectorAll('.si').length)"); ok('ciudad: 14 días, con una ventana por cada cosa que hiciste (25 min de estudio valen una)', r == [1] + [0] * 9 + [1 + 1 + 3] + [0, 0] + [2], str(r)); await pg.focus('#lienzo'); await pg.keyboard.press('End'); await pg.wait_for_timeout(100); a = await nota(pg)
    for _ in range(3): await pg.keyboard.press('ArrowLeft')
    await pg.wait_for_timeout(100); z = await nota(pg); ok('ciudad: dice qué hiciste cada día', a == 'Hoy · 2 entregas' and z == 'Sáb 19 · 1 entrega · 1 pendiente · 1 h de estudio', f'{a} | {z}'); ok('ciudad: sin errores', not errs, str(errs[:2])); await ctx.close()

async def lunas(b):
    for d, llena in (('2026-12-10', dt.date(2026, 12, 23)), ('2026-12-28', dt.date(2027, 1, 22))):  # llenas: 23 dic 19:28 y 22 ene 6:17, hora de México
        ctx, pg, errs = await nuevo(b, d=d, hora='20:00'); await ve(pg, 'ajustes'); t = await nota(pg); m = re.search(r'Luna llena: (\d+) de (\w+)', t); f = dt.date(llena.year, MESES.index(m[2]) + 1, int(m[1])) if m else None; ok(f'lunas: desde el {d} dice cuándo es la llena (con un día de margen)', f and abs((f - llena).days) <= 1, t); ok(f'lunas: siete noches, empezando por hoy ({d})', await pg.locator('.lunita').count() == 7 and not errs, str(errs[:2])); await ctx.close()

LUGARES = ['tareas', 'personal', 'horario', 'calif', 'dinero', 'gente', 'resumen', 'ajustes']
async def mismo_cielo(b):
    ctx, pg, errs = await nuevo(b, con(horario=[clase(1, 2, '08:00', '09:00', 'Química')]), hora='16:00'); malos = []; g = math.radians(-64.2 + 128.4 * (960 - 360) / 810); e = (200 + 211 * math.sin(g), 233 - 211 * math.cos(g)); fondo = set()
    await pg.evaluate("window.__g = new Set(); setInterval(() => document.getAnimations().forEach(a => a.effect && a.effect.pseudoElement && window.__g.add(a.effect.pseudoElement)), 8)")
    for s in LUGARES[:-1]:
        await ve(pg, s, 1100); q = await pg.evaluate(POS, '.sol .astro'); o = await pg.evaluate("['.sol', '.luna'].map(x => +getComputedStyle(document.querySelector('.escena ' + x)).opacity)"); fondo.add(await pg.evaluate("getComputedStyle(document.querySelector('.escena')).backgroundImage"))
        if math.dist(q[0][:2], e) > 2 or o != [1, 0]: malos.append((s, q, o))
    ok('cielo: el sol está a la misma hora en todas las secciones', not malos, str(malos[:2])); ok('cielo: y el color es el mismo', len(fondo) == 1); gs = await pg.evaluate('[...window.__g]'); ok('cielo: al cambiar de sección el sol viaja a su lugar, detrás del paisaje', not await pg.evaluate("'startViewTransition' in document") or {'::view-transition-group(astro)', '::view-transition-group(lugar)'} <= set(gs), str(gs)[:160])
    await ve(pg, 'dinero'); y0 = (await pg.evaluate("document.querySelector('.escena .sol .astro').getBoundingClientRect().top - document.querySelector('.esc-dib').getBoundingClientRect().top")); await pg.evaluate('scrollTo(0, 170)'); await pg.wait_for_timeout(300); y1 = (await pg.evaluate("document.querySelector('.escena .sol .astro').getBoundingClientRect().top - document.querySelector('.esc-dib').getBoundingClientRect().top")); ok('cielo: al bajar la página el sol se va metiendo', y1 - y0 > 40 or not await pg.evaluate("CSS.supports('animation-timeline: scroll()')"), f'{y1 - y0:.0f} px'); await pg.evaluate('scrollTo(0, 0)')
    await pg.clock.set_fixed_time(f'{DIA}T22:00:00-06:00'); await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(200); ok('cielo: si se hace de noche con la app abierta, sale la luna', await pg.evaluate("['.sol', '.luna'].map(x => +getComputedStyle(document.querySelector('.escena ' + x)).opacity)") == [0, 1] and await pg.evaluate("document.documentElement.classList.contains('noche')")); ok('cielo: sin errores', not errs, str(errs[:2])); await ctx.close()

async def tonos(b):
    ctx, pg, errs = await nuevo(b, reduced_motion='reduce'); R = []
    for q in range(96):
        await pg.clock.set_fixed_time(f'{DIA}T{q // 4:02d}:{q % 4 * 15:02d}:00-06:00'); R.append(await pg.evaluate("""() => { document.dispatchEvent(new Event('visibilitychange')); const s = getComputedStyle(document.documentElement), C = n => s.getPropertyValue(n).match(/[\\d.]+/g).map(Number), L = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }, k = (a, b) => { a = L(a); b = L(b); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), W = [255, 255, 255], N = [0, 0, 0], a = C('--ca'), b = C('--cb'), m = mix(a, b, .75);
          return { figura: Math.min(k(C('--m1'), m), k(C('--casa'), b), k(C('--agua'), m)), texto: Math.min(...[a, mix(a, b, .35), mix(a, b, .7)].map(f => k(mix(f, W, .9), f))), cuadro: Math.min(...['--va', '--vb', '--m1', '--agua'].map(n => { const f = mix(C(n), N, n === '--va' ? 0 : .4); return k(mix(f, W, .8), f); })) }; }"""))
    m = {k: min(r[k] for r in R) for k in R[0]}; ok('colores: el texto se lee a toda hora (4.5 o más), en las secciones y en los cuadros', m['texto'] >= 4.5 and m['cuadro'] >= 4.5, str({k: round(v, 2) for k, v in m.items()})); ok('colores: montañas, casas y agua se distinguen del cielo a toda hora', m['figura'] >= 1.3, f"{m['figura']:.2f}"); await ctx.close()

async def cuadros(b):
    d = con(tareas=[tarea(i, i) for i in range(9)]); m = d['metas'][0]['id'] if d['metas'] else None; ctx, pg, errs = await nuevo(b, d); ok('cuadros: Tareas, Cumpleaños, Dinero y Meta son ventanas a su lugar', await pg.evaluate("['.w-tareas .es-t', '.w-cumple .globo', '.w-dinero-c .velero', '.w-meta .o-meta'].map(s => document.querySelectorAll(s).length)") == [4, 1, 1, 1]); t = await pg.inner_text('.w-meta'); p = int(re.search(r'(\d+)\s*%', t)[1]) / 100; c = await pg.evaluate("(() => { const x = new OffscreenCanvas(9, 9).getContext('2d'), p = new Path2D(document.querySelector('.w-meta path').getAttribute('d')); let si = 0, n = 0; for (let i = -1; i <= 1; i += .01) for (let j = -1; j <= 1; j += .01) if (i * i + j * j < 1) { n++; si += x.isPointInPath(p, i, j); } return si / n; })()")
    ok('cuadros: la luna de la meta está iluminada justo lo que llevas', abs(c - p) < .015, f'{p} {c:.3f}'); await pg.click('.w-dinero-c'); await pg.wait_for_timeout(900); ok('cuadros: al tocarlo abre su sección', await pg.locator('.escena.es-mar').count() == 1); await pg.go_back(); await pg.wait_for_timeout(700); ok('cuadros: y atrás regresa a Hoy', await pg.locator('#cielo').count() == 1 and not errs, str(errs[:2])); await ctx.close()

async def pin_y_reloj(b):
    ctx, pg, errs = await nuevo(b, hora='22:00'); esp = pg.wait_for_timeout; await ve(pg, 'ajustes'); await pg.click('#pin'); await esp(400); o = await pg.evaluate("['.sol', '.luna'].map(x => +getComputedStyle(document.querySelector('#candado ' + x)).opacity)"); r = await pg.evaluate("(() => { const a = document.querySelector('#candado .luna .astro').getBoundingClientRect(), h = document.querySelector('#candado h2').getBoundingClientRect(); return [a.top >= 0, document.documentElement.scrollWidth <= innerWidth]; })()"); ok('PIN: tiene el mismo cielo, con la luna de noche', o == [0, 1] and r == [True, True], f'{o} {r}')
    for _ in range(2):
        for k in '1234': await pg.click(f'#candado [data-n="{k}"]')
        await esp(700)
    ok('PIN: se sigue pudiendo poner', await pg.evaluate('!!PUNTO.datos.ajustes.pin')); await ctx.close()
    d = con(); d['ajustes']['temporizador'] = None; ctx, pg, errs = await nuevo(b, d); esp = pg.wait_for_timeout; await pg.evaluate("document.querySelector('.barra [data-ir=tareas]').click()"); await esp(700); await pg.locator('.estudio button').first.scroll_into_view_if_needed(); await pg.evaluate("(document.querySelector('#est-empezar') || [...document.querySelectorAll('.estudio button')].find(b => /Empezar|Estudiar/.test(b.textContent))).click()"); await esp(900); Y = "+getComputedStyle(document.querySelector('#enfoque')).getPropertyValue('--baja')"; a = await pg.evaluate(Y); min_ = await pg.evaluate('PUNTO.datos.ajustes.temporizador.min')
    await pg.clock.set_fixed_time((dt.datetime.fromisoformat(f'{DIA}T13:30:00') + dt.timedelta(minutes=min_ * .8)).isoformat() + '-06:00'); await esp(600); z = await pg.evaluate(Y); ok('reloj de estudio: el sol baja según el tiempo que llevas', a < .1 and abs(z - .8) < .05, f'{a} → {z}'); ok('reloj de estudio: sin errores', not errs, str(errs[:2])); await ctx.close()

async def vacio(b):
    d = con(tareas=[], pendientes=[], horario=[], calificaciones=[], movs=[], personas=[], estudio=[], deudas=[], fijos=[], metas=[]); ctx, pg, errs = await nuevo(b, d); malos = []
    for s in LUGARES:
        await ve(pg, s, 500); h = await pg.evaluate("document.querySelector('.escena').outerHTML + (document.querySelector('#esc-nota') || { outerHTML: '' }).outerHTML")
        if re.search('NaN|undefined|Infinity|null', h): malos.append(s)
    ok('sin datos: cada lugar se ve bien, sin errores', not malos and not errs, f'{malos} {errs[:2]}'); await ctx.close()

async def quieto(b):
    ctx, pg, errs = await nuevo(b, reduced_motion='reduce'); vivas = "document.getAnimations().filter(x => x.playState === 'running' && x.effect.getTiming().duration > 1).length"; r = []
    for s in LUGARES: await ve(pg, s, 60); r.append(await pg.evaluate(vivas))
    ok('movimiento reducido: ninguna sección se anima', r == [0] * 8, str(r)); await ve(pg, 'dinero', 300); Y = "document.querySelector('.escena .sol .astro').getBoundingClientRect().top - document.querySelector('.esc-dib').getBoundingClientRect().top"; y0 = await pg.evaluate(Y); await pg.evaluate('scrollTo(0, 170)'); await pg.wait_for_timeout(300); y1 = await pg.evaluate(Y); ok('movimiento reducido: el sol no se mueve al bajar', abs(y1 - y0) < .5 and await pg.evaluate('scrollY') > 100, f'{y1 - y0:.1f} px'); await ctx.close()
    ctx, pg, errs = await nuevo(b); r = {}
    for s in LUGARES: await ve(pg, s, 2300); r[s] = [x for x in await pg.evaluate("document.getAnimations().filter(x => x.playState === 'running' && x.timeline === document.timeline).map(x => x.animationName)") if x not in ('halo', 'vivo')]
    ok('en reposo: solo brilla el sol', not any(r.values()), str(r)); await ctx.close()

MIDE = """() => { const R = e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom } }, cr = (a, b, m = 1) => a.l < b.r - m && b.l < a.r - m && a.t < b.b - m && b.t < a.b - m, texto = e => { const g = document.createRange(); g.selectNodeContents(e); const aire = /dot/.test(e.className) ? .17 : 0; return [...g.getClientRects()].map(q => ({ l: q.left, t: q.top + q.height * aire, r: q.right, b: q.bottom })) }, out = [];
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth) out.push('se sale a lo ancho'); const h = document.querySelector('.escena');
  if (h) { const T = [...h.querySelectorAll('h1, .cab p, .saldo-total')].flatMap(texto).concat([...h.querySelectorAll('button')].map(R)), F = [...h.querySelectorAll('.esc-dib .llega > g:last-child, .esc-dib .nieve, .esc-dib path.llega, .velero')].map(R); if (T.some(t => F.some(f => cr(t, f)))) out.push('texto con figura'); if (F.some(f => f.l < -1 || f.r > innerWidth + 1)) out.push('figura se sale'); if (!/montes|arco|ciudad/.test(h.className)) F.forEach((a, i) => F.slice(i + 1).forEach(b => cr(a, b, 3) && out.push('figuras encimadas'))); }
  else document.querySelectorAll('.widget').forEach(w => { const T = [...w.querySelectorAll('.w-num, .w-dinero, small, .w-et')].flatMap(texto), F = [...w.querySelectorAll('.w-lugar :is(.es-t, .es-ex, .globo, .velero, .nieve, .bandera)')].map(R); if (T.some(t => F.some(f => cr(t, f, 2)))) out.push('cuadro ' + w.className); });
  document.querySelectorAll('.escena button, .widget').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.width < 24 || r.height < 24)) out.push('chico ' + e.id) }); return [...new Set(out)] }"""
async def tam1(b): await tam(b, ((360, 640), (1280, 800)))
async def tam2(b): await tam(b, ((375, 812), (412, 915), (768, 1024)))
async def tam(b, tams):
    per = [{'id': f'z{i}', 'nombre': f'Persona {i}', 'dia': 1 + i * 3, 'mes': 4 + i % 8, 'anio': None, 'relacion': '', 'ideas': ''} for i in range(12)]; pe = [{'id': f'w{i}', 'texto': f'Encargo {i}', 'fecha': None, 'hecha': i % 2 == 0, 'hechaEn': dia(-2) if i % 2 == 0 else None, 'creada': i} for i in range(15)]
    for w, h in tams:
        ctx, pg, errs = await nuevo(b, con(tareas=[tarea(i, i % 12, 'examen' if i % 3 == 0 else 'tarea') for i in range(23)], personas=per, pendientes=pe), viewport={'width': w, 'height': h}, is_mobile=w < 700, reduced_motion='reduce'); malos = {'hoy': await pg.evaluate(MIDE)}; ct = await pg.evaluate(CONTRASTE, '#vista :is(.esc-nota, .estado, .estado *)')
        for s in LUGARES: await ve(pg, s, 250); malos[s] = await pg.evaluate(MIDE); ct += await pg.evaluate(CONTRASTE, '#vista :is(.esc-nota, .esc-nota *, .estado, .estado *)')
        malos = {k: v for k, v in malos.items() if v}; ok(f'pantalla {w}×{h}: nada se sale, se encima ni queda chico', not malos, str(malos)); ok(f'pantalla {w}×{h}: el texto se lee y no hay errores', not ct and not errs, f'{ct[:3]} {errs[:2]}'); await ctx.close()

async def ida_y_vuelta(b):
    if not U_V8: return
    ctx, pg, errs = await nuevo(b); [await ve(pg, s, 250) for s in LUGARES]; await pg.click('.barra [data-ir=dinero]'); await pg.wait_for_timeout(500); await pg.click('#ojo'); await pg.wait_for_timeout(400); d9 = await pg.evaluate("localStorage.getItem('punto-datos')"); await ctx.close(); ctx, pg, e8 = await nuevo(b, d9, url=U_V8); d8 = json.loads(await pg.evaluate('JSON.stringify(PUNTO.datos)')); await ctx.close(); a = json.loads(d9); dif = [k for k in a if k != 't' and a[k] != d8.get(k)]; ok('v8: los datos abren en la versión anterior sin cambiar nada', not dif and not e8, str(dif))

async def main():
    async with async_playwright() as p:
        grupos = [tareas, pueblo, horario, montes, dinero, globos, ciudad, lunas, mismo_cielo, tonos, cuadros, pin_y_reloj, vacio, quieto, tam1, tam2, ida_y_vuelta]; solo = os.environ.get('SOLO'); b = await p.chromium.launch()
        if solo: grupos = [g for g in grupos if g.__name__ in solo.split(',')]
        turno = asyncio.Semaphore(4)
        async def corre(g):
            async with turno:
                try: await asyncio.wait_for(g(b), 120)
                except Exception as e: ok(f'{g.__name__}: terminó', False, f'{type(e).__name__}: {str(e)[:260]}')
        await asyncio.gather(*(corre(g) for g in grupos)); await b.close()
    bien = sum(1 for _, c in RES if c); print(f'\n{bien} de {len(RES)} pasan'); sys.exit(0 if bien == len(RES) else 1)
asyncio.run(main())
