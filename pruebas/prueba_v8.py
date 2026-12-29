"""Pruebas de Punto v8: el cielo de Hoy y Tu año en Punto. Datos y nombres ficticios.
La posición del sol, la fase de la luna y los números del año se comparan contra un cálculo hecho aquí, aparte de la app.
Uso: python pruebas/prueba_v8.py http://localhost:8077/ [http://localhost:8060/ con la versión 7, para probar que los datos abren en las dos]
     SOLO=sol,anio python pruebas/prueba_v8.py …   corre solo esos grupos"""
import asyncio, collections, datetime as dt, json, math, os, random, re, struct, subprocess, sys
from playwright.async_api import async_playwright
U = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8077/'
U_V7 = sys.argv[2] if len(sys.argv) > 2 else None
AQUI = os.path.dirname(os.path.abspath(__file__))
DIA = '2026-12-22'; HOY = dt.date.fromisoformat(DIA)  # martes
CONTRASTE = re.search(r'CONTRASTE = r"""(.*?)"""', open(os.path.join(AQUI, 'prueba_v2.py'), encoding='utf-8').read(), re.S).group(1)
DESBORDE = "document.documentElement.scrollWidth - document.documentElement.clientWidth"
MESES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split()
RES = []
def ok(nombre, cond, extra=''):
    RES.append((nombre, bool(cond))); print(('PASA ' if cond else 'FALLA') + ' · ' + nombre + (f' — {extra}'.replace('\n', ' ') if extra else ''), flush=True)
DEMO = json.loads(subprocess.run(['node', os.path.join(AQUI, 'datos-demo.mjs'), DIA], capture_output=True, check=True).stdout.decode('utf-8'))
def con(**k): return {**json.loads(json.dumps(DEMO)), **k}
def clase(i, ini, fin, materia, dia=2, salon=''): return {'id': f'c{i}', 'materia': materia, 'dia': dia, 'ini': ini, 'fin': fin, 'salon': salon}
def tarea(i, fecha, hechaEn=None, tipo='tarea', materia='Química', hecha=None): return {'id': f't{i}', 'materia': materia, 'texto': f'Secreto {i}', 'tipo': tipo, 'fecha': str(fecha), 'hecha': hechaEn is not None if hecha is None else hecha, 'hechaEn': str(hechaEn) if hechaEn else None, 'creada': i}
HORARIO = [clase(1, '07:00', '07:50', 'Matemáticas', salon='Aula 10'), clase(2, '07:50', '08:40', 'Química'), clase(3, '10:00', '10:50', 'Español', salon='Aula 13'), clase(4, '09:00', '10:00', 'Otro día', dia=3)]

async def nuevo(b, datos=None, url=U, dia=DIA, hora='13:30', antes='', **kw):
    o = dict(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='es-MX', timezone_id='America/Mexico_City', accept_downloads=True); o.update(kw)
    ctx = await b.new_context(**o); d = datos if isinstance(datos, str) else json.dumps(datos or DEMO)
    await ctx.add_init_script("if (!localStorage.getItem('__v8')) { localStorage.setItem('punto-datos', " + json.dumps(d) + "); localStorage.setItem('__v8', '1'); }")
    if antes: await ctx.add_init_script(antes)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('ERR ' + str(e))); pg.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and errs.append('CON ' + m.text))
    await pg.clock.set_fixed_time(f'{dia}T{hora}:00-06:00'); await pg.goto(url); await pg.wait_for_timeout(1300)
    return ctx, pg, errs
CENTRO = "s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }"
ARCO = "(() => { const r = document.querySelector('.cielo-arco').getBoundingClientRect(); return [r.left, r.top, r.width]; })()"
VER = "s => +getComputedStyle(document.querySelector(s)).opacity"
async def hora(pg, h):  # cambia la hora del celular y vuelve a la app
    await pg.clock.set_fixed_time(f'{DIA}T{h}:00-06:00'); await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(60)
def punto(arco, t):  # t: 0 donde sale, 1 donde se mete. Arco de radio 190 con centro en (200, 282) y 64.2° a cada lado, en un dibujo de 400 de ancho
    g = math.radians(-64.2 + 128.4 * t); k = arco[2] / 400; return arco[0] + (200 + 190 * math.sin(g)) * k, arco[1] + (282 - 190 * math.cos(g)) * k
mins = lambda h: int(h[:-3]) * 60 + int(h[-2:])
async def arrastre(pg, puntos, soltar=True):
    c = await pg.context.new_cdp_session(pg); t = lambda q: {'touchPoints': [{'x': q[0], 'y': q[1]}] if q else []}
    await c.send('Input.dispatchTouchEvent', {'type': 'touchStart', **t(puntos[0])})
    for q in puntos[1:]: await c.send('Input.dispatchTouchEvent', {'type': 'touchMove', **t(q)}); await pg.wait_for_timeout(16)
    if soltar: await c.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    return c

# ---------- el sol, las clases y la luna ----------
async def sol(b):
    ctx, pg, errs = await nuevo(b, con(horario=HORARIO), hora='10:20'); a = await pg.evaluate(ARCO); malos = []
    for h in ('10:20', '06:00', '07:15', '12:45', '16:00', '19:30'):
        await hora(pg, h); s, e = await pg.evaluate(CENTRO, '.sol .astro'), punto(a, (mins(h) - 360) / (1170 - 360))
        if math.dist(s, e) > 1.5 or await pg.evaluate(VER, '.sol') != 1 or await pg.evaluate(VER, '.luna') != 0: malos.append((h, s, e))
    ok('sol: está donde toca a seis horas del día', not malos, str(malos)); await hora(pg, '10:20')
    c = await pg.evaluate("[...document.querySelectorAll('.ar-c')].map(x => x.classList[1] || '')"); ok('sol: una parte gruesa por clase de hoy; las que pasaron se apagan y la de ahora resalta', c == ['paso', 'paso', 'va'], str(c))
    # los extremos de cada clase caen en su hora (con un poco de aire para que dos seguidas no se peguen)
    ex = await pg.evaluate("[...document.querySelectorAll('.ar-c')].map(x => { const n = x.getTotalLength(), m = x.getScreenCTM(), q = d => { const p = x.getPointAtLength(d).matrixTransform(m); return [p.x, p.y]; }; return [q(0), q(n)]; })")
    dif = [math.dist(q, punto(a, (mins(h) - 360) / 810)) for (i, f), x in zip((('07:00', '07:50'), ('07:50', '08:40'), ('10:00', '10:50')), ex) for h, q in ((i, x[0]), (f, x[1]))]; ok('sol: cada clase empieza y termina en su lugar del arco', max(dif) < 6, f'{max(dif):.1f} px')
    ok('sol: «Cielo» ya reemplazó al círculo', await pg.locator('#matriz, .gm, .gm-leds').count() == 0 and (await pg.inner_text('.dia-num')).strip() == '22' and (await pg.inner_text('.portada-txt')).split() == 'Martes 22 de diciembre 2026'.split(), await pg.inner_text('.portada-txt'))
    v = await pg.get_attribute('#cielo', 'aria-valuetext'); ok('sol: el lector de pantalla dice la hora y la clase', v == '10:20. Español, Aula 13', v); ok('sol: sin errores', not errs, str(errs[:3])); await ctx.close()
    # horario que se sale de lo normal: el arco se estira
    ctx, pg, errs = await nuevo(b, con(horario=[clase(1, '05:30', '06:20', 'Deportes'), clase(2, '20:00', '21:10', 'Taller')]), hora='05:30'); a = await pg.evaluate(ARCO); r = [math.dist(await pg.evaluate(CENTRO, '.sol .astro'), punto(a, 0))]
    await hora(pg, '21:10'); r.append(math.dist(await pg.evaluate(CENTRO, '.sol .astro'), punto(a, 1))); ok('sol: con clases muy temprano o muy tarde el arco se estira', max(r) < 1.5 and await pg.evaluate(VER, '.sol') == 1, str(r)); await ctx.close()
    ctx, pg, errs = await nuevo(b, con(horario=[]), hora='09:00'); ok('sol: sin horario hay cielo, sin clases y sin errores', await pg.locator('.ar-c').count() == 0 and 'no tienes clases' in await pg.get_attribute('#cielo', 'aria-valuetext') and not errs); await ctx.close()

async def luna(b):
    # fases de diciembre de 2026 (hora universal): nueva 9 00:52, cuarto creciente 17 05:43, llena 24 01:28, cuarto menguante 30 18:59
    LEE = """() => { const c = new OffscreenCanvas(200, 200), x = c.getContext('2d'); x.translate(100, 100); x.scale(95, 95); x.fill(new Path2D(document.querySelector('.luna .astro path').getAttribute('d'))); const d = x.getImageData(0, 0, 200, 200).data; let i = 0, r = 0;
      for (let y = 0; y < 200; y++) for (let a = 0; a < 200; a++) if (d[(y * 200 + a) * 4 + 3] > 127) a < 100 ? i++ : r++; const t = Math.PI * 95 * 95 / 2; return [i / t, r / t]; }"""
    malos = []; dice = []
    for dia, h, izq, der in (('2026-12-08', '22:00', 0, 0), ('2026-12-16', '23:00', 0, 1), ('2026-12-23', '21:30', 1, 1), ('2026-12-30', '21:00', 1, 0), ('2026-12-12', '21:00', 0, .27), ('2026-12-27', '22:00', 1, .74)):
        ctx, pg, errs = await nuevo(b, dia=dia, hora=h); r = await pg.evaluate(LEE); ve = [await pg.evaluate(VER, '.luna'), await pg.evaluate(VER, '.sol'), await pg.evaluate(VER, '.cielo-estrellas')]
        if abs(r[0] - izq) > .13 or abs(r[1] - der) > .13: malos.append((dia, r))
        if ve != [1, 0, 1] or errs: malos.append((dia, ve, errs))
        dice.append([round(x, 2) for x in r]); await ctx.close()
    ok('luna: de noche sale con la fase real de esa fecha (6 fechas)', not malos, f'{malos or dice}')
    ctx, pg, errs = await nuevo(b, hora='19:30'); a = await pg.evaluate(ARCO); malos = []
    for h in ('20:30', '23:45', '00:30', '05:00'):
        await hora(pg, h); e = punto(a, ((mins(h) - 1170) % 1440) / 630); s = await pg.evaluate(CENTRO, '.luna .astro')
        if math.dist(s, e) > 1.5 or await pg.evaluate(VER, '.sol') != 0: malos.append((h, s, e))
    ok('luna: cruza el mismo arco durante la noche, también pasando las 12', not malos, str(malos)); await ctx.close()

# ---------- la constelación de la semana ----------
async def estrellas(b):
    lun = HOY - dt.timedelta(days=HOY.weekday()); f = lambda n: lun + dt.timedelta(days=n); C = "(() => [document.querySelectorAll('.cons .on').length, document.querySelectorAll('.cons circle').length, (document.querySelector('.cielo-nota') || {}).innerText || ''])()"
    ctx, pg, errs = await nuevo(b, con(tareas=[tarea(1, f(0), f(0)), tarea(2, f(6), f(1)), tarea(3, f(3)), tarea(4, f(4)), tarea(5, f(-1), f(0)), tarea(6, f(7), f(1))])); r = await pg.evaluate(C)
    ok('estrellas: una por entrega de esta semana, y se prenden las entregadas', r[:2] == [2, 2] and '2 de 4 entregas de esta semana' in r[2], str(r)); d1 = await pg.evaluate("[...document.querySelectorAll('.cons .on')].map(x => x.getAttribute('transform')).join()")
    await pg.reload(); await pg.wait_for_timeout(900); ok('estrellas: el dibujo de la semana no cambia al volver a abrir', d1 == await pg.evaluate("[...document.querySelectorAll('.cons .on')].map(x => x.getAttribute('transform')).join()"))
    # entregar una en Tareas prende otra
    await pg.click('.barra [data-ir=tareas]'); await pg.wait_for_timeout(700); await pg.click('.tarea:not(.hecha) .palomita >> nth=0'); await pg.wait_for_timeout(1200); await pg.click('.barra [data-ir=hoy]'); await pg.wait_for_timeout(900); r = await pg.evaluate(C); ok('estrellas: al entregar una tarea se prende otra', r[0] == 3 and '3 de 4' in r[2], str(r)); ok('estrellas: sin errores', not errs, str(errs[:3])); await ctx.close()
    otra = HOY - dt.timedelta(days=7); ctx, pg, errs = await nuevo(b, con(tareas=[tarea(1, otra, otra), tarea(2, otra, otra), tarea(3, otra), tarea(4, otra)]), dia=str(otra)); d2 = await pg.evaluate("[...document.querySelectorAll('.cons .on')].map(x => x.getAttribute('transform')).join()"); ok('estrellas: cada semana tiene su propio dibujo', d2 and d2 != d1); await ctx.close()
    res = []
    for total, hechas in ((20, 0), (20, 1), (20, 10), (20, 19), (20, 20), (12, 12), (1, 1), (0, 0)):
        ctx, pg, errs = await nuevo(b, con(tareas=[tarea(i, f(i % 7), f(0) if i < hechas else None) for i in range(total)])); r = await pg.evaluate(C); res.append((total, hechas, r[0], r[0] + r[1])); await ctx.close()
    ok('estrellas: con muchas entregas no se amontonan (12 máximo) y solo se llena al terminar todo', res == [(20, 0, 0, 12), (20, 1, 1, 12), (20, 10, 6, 12), (20, 19, 11, 12), (20, 20, 12, 12), (12, 12, 12, 12), (1, 1, 1, 1), (0, 0, 0, 0)], str(res))
    ctx, pg, errs = await nuevo(b, con(tareas=[tarea(i, f(i % 7), f(0)) for i in range(12)])); lib = await pg.evaluate("""(() => { const c = document.querySelector('.cons').getBoundingClientRect(), r = s => document.querySelector(s).getBoundingClientRect(), b = r('.portada-btns'), l = r('.lomas'), cruza = (p, q) => p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom; return [cruza(c, b), c.bottom - l.top - l.width * .1]; })()""")
    ok('estrellas: no tapan los botones ni se meten en las lomas', not lib[0] and lib[1] < 4, str(lib)); await ctx.close()
    # ni el sol las tapa al pasar: ninguna queda a menos de 25 del arco (el sol mide 16 de radio y la estrella 7), en 40 semanas distintas
    cerca = []
    for k in range(40):
        d = dt.date(2026, 1, 5) + dt.timedelta(days=7 * k); ctx, pg, errs = await nuevo(b, con(tareas=[tarea(i, d, d) for i in range(1 + k % 12)]), dia=str(d), hora='12:00') if k == 0 else (ctx, pg, errs)
        if k: await pg.evaluate("t => { PUNTO.datos.tareas = t; }", [tarea(i, d, d) for i in range(1 + k % 12)]); await pg.clock.set_fixed_time(f'{d}T12:00:00-06:00'); await pg.click('.barra [data-ir=gente]'); await pg.click('.barra [data-ir=hoy]'); await pg.wait_for_selector('.cons .on', state='attached')
        cerca += [190 - math.hypot(x - 200, y - 282) for x, y in await pg.evaluate("[...document.querySelectorAll('.cons .on')].map(e => e.getAttribute('transform').match(/[\\d.]+/g).slice(0, 2).map(Number))")]
    ok('estrellas: el sol pasa sin taparlas (40 semanas)', len(cerca) > 200 and min(cerca) >= 25, f'{len(cerca)} estrellas, la más cercana a {min(cerca):.1f}'); await ctx.close()

# ---------- recorrer el día ----------
async def recorrer(b):
    ctx, pg, errs = await nuevo(b, con(horario=HORARIO), hora='12:45'); esp = pg.wait_for_timeout; a = await pg.evaluate(ARCO); lee = lambda: pg.evaluate("[document.querySelector('.cielo-lee b').textContent, document.querySelector('.cielo-lee span').textContent, +getComputedStyle(document.querySelector('.cielo-lee')).opacity, document.querySelector('#cielo').classList.contains('leyendo')]")
    ok('recorrer: la primera vez dice cómo se usa', 'Desliza el dedo por el cielo' in await pg.inner_text('.cielo-nota')); x1, _ = punto(a, (mins('10:20') - 360) / 810); y = a[1] + 150
    c = await arrastre(pg, [(300, y)] + [(300 + (x1 - 300) * i / 8, y + i % 2) for i in range(1, 9)], soltar=False); await esp(350); r = await lee(); s = await pg.evaluate(CENTRO, '.sol .astro')
    ok('recorrer: el sol va bajo el dedo y dice la hora, la clase y el salón', abs(s[0] - x1) < 3 and abs(mins(r[0]) - 620) <= 4 and r[1] == 'Español · Aula 13' and r[2] == 1, f'{r} {abs(s[0] - x1):.1f} px')
    x2, _ = punto(a, (mins('09:20') - 360) / 810); await c.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x2, 'y': y}]}); await esp(100); r = await lee(); ok('recorrer: entre clases dice hasta qué hora estás libre', r[1] == 'Libre hasta las 10:00', str(r))
    await c.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': 411, 'y': y}]}); await esp(100); r = await lee(); ok('recorrer: en la orilla se hace de noche', mins(r[0]) > 1380 and await pg.evaluate(VER, '.luna') == 1 and r[1] == 'Ya no tienes clases', str(r))
    await c.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await esp(3300); r = await lee(); s = await pg.evaluate(CENTRO, '.sol .astro'); ok('recorrer: al soltar, el sol regresa solo a su hora', math.dist(s, punto(a, (765 - 360) / 810)) < 1.5 and not r[3] and await pg.get_attribute('#cielo', 'aria-valuetext') == '12:45. Ya no tienes clases', str(s))
    # bajar la página con el dedo sobre el cielo no lo mueve
    antes = await pg.evaluate(CENTRO, '.sol .astro'); await arrastre(pg, [(200, 220)] + [(200, 220 - 20 * i) for i in range(1, 9)]); await esp(500); y1 = await pg.evaluate('scrollY'); r = await lee(); ok('recorrer: bajar la página desde el cielo sigue funcionando', y1 > 60 and not r[3], f'{y1} px'); await pg.evaluate('scrollTo(0, 0)'); await esp(200)
    await pg.touchscreen.tap(*punto(a, (mins('07:20') - 360) / 810)); await esp(200); r = await lee(); ok('recorrer: con un toque también', r[1] == 'Matemáticas · Aula 10' and r[3], str(r)); await esp(3000)
    await pg.click('.barra [data-ir=dinero]'); await esp(600); await pg.click('.barra [data-ir=hoy]'); await esp(700); ok('recorrer: ya que lo usaste, no repite la ayuda', 'Desliza' not in await pg.evaluate("(document.querySelector('.cielo-nota') || {}).innerText || ''"))
    ok('recorrer: no cambia tus datos', await pg.evaluate("JSON.stringify(PUNTO.datos.horario)") == await pg.evaluate("JSON.stringify(JSON.parse(localStorage.getItem('punto-datos')).horario)")); ok('recorrer: sin errores', not errs, str(errs[:3])); await ctx.close()
    # con teclado
    ctx, pg, errs = await nuevo(b, con(horario=HORARIO), hora='12:50', is_mobile=False, has_touch=False); v = lambda: pg.get_attribute('#cielo', 'aria-valuetext'); T = []
    await pg.focus('#cielo')
    for t in ('ArrowRight', 'ArrowLeft', 'PageDown', 'PageDown', 'PageDown', 'End', 'Home', 'Escape'): await pg.keyboard.press(t); await pg.wait_for_timeout(60); T.append(await v())
    await pg.wait_for_timeout(1200); T.append(await v()); ok('teclado: las flechas mueven 15 min, Re Pág y Av Pág una hora, y Escape regresa', [x.split('.')[0] for x in T[:7]] == ['13:00', '12:45', '11:45', '10:45', '9:45', '23:59', '0:00'] and T[8] == '12:50. Ya no tienes clases' and 'Español' in T[3], str(T))
    await pg.keyboard.press('ArrowLeft'); await pg.keyboard.press('Tab'); await pg.wait_for_timeout(1200); ok('teclado: al salir del cielo también regresa', (await v()).startswith('12:50'))
    # todo el día, cada 15 min: el texto blanco se lee sobre cualquier color del cielo
    r = await pg.evaluate("""async () => { const c = document.querySelector('#cielo'), L = s => { const [r, g, b] = s.match(/[\\d.]+/g).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }; c.focus(); const k = q => c.dispatchEvent(new KeyboardEvent('keydown', { key: q })), v = []; k('Home');
      for (let i = 0; i < 96; i++) { for (const n of ['--ca', '--cb']) v.push(1.05 / (L(c.style.getPropertyValue(n)) + .05)); k('ArrowRight'); } return [v.length, Math.min(...v)]; }""")
    ok('cielo: el texto blanco tiene contraste de 4.5 o más a toda hora', r[0] == 192 and r[1] >= 4.5, f'{r[1]:.2f}'); await ctx.close()

# ---------- los números del año ----------
def anio_ficticio(semilla, anio=2026, n=260):
    z = random.Random(semilla); mats = ['Química', 'Matemáticas', 'Inglés', '<b>Arte</b>']; T, E = [], []; ini = dt.date(anio, 1, 1)
    for i in range(n):
        f = ini + dt.timedelta(days=z.randint(-40, 380)); h = None if z.random() < .15 else f + dt.timedelta(days=z.choice([-3, -2, -1, 0, 0, 0, 0, 0, 0, 1, 4]))
        if h and h > HOY: h = None
        T.append(tarea(i, f, h, z.choice(['tarea', 'tarea', 'tarea', 'examen']), z.choice(mats), None if z.random() > .04 else True))
    for i in range(170):
        f = ini + dt.timedelta(days=min(355, int(z.triangular(-20, 355, 200)))); E.append({'id': f'e{i}', 'fecha': str(f), 'min': z.choice([10, 25, 25, 45, 50, 90]), 'materia': z.choice(mats + [None])})
    return T, E
def cuenta(T, E, anio):  # lo mismo que enseña la app, calculado de otra manera
    A = str(anio); dia = lambda t: t['hechaEn'] or t['fecha']; H = sorted((t for t in T if t['hecha'] and dia(t)[:4] == A), key=lambda t: (dia(t), t['creada'])); con_dia = [t for t in H if t['hechaEn']]; bien = [t['hechaEn'] <= t['fecha'] for t in con_dia]
    pm = collections.Counter(int(dia(t)[5:7]) for t in H); mejor = max(range(1, 13), key=lambda m: (pm[m], -m)); R = (0, None, None); i = 0
    while i < len(bien):
        j = i
        while j < len(bien) and bien[j]: j += 1
        if j - i > R[0]: R = (j - i, con_dia[i]['hechaEn'], con_dia[j - 1]['hechaEn'])
        i = max(j, i + 1)
    S = [e for e in E if e['fecha'][:4] == A]; md = collections.Counter()
    for e in S: md[e['fecha']] += e['min']
    dias = {dt.date.fromisoformat(f) for f in md}; seg = max((next(k for k in range(1, 400) if d + dt.timedelta(days=k) not in dias) for d in dias), default=0); C = [t for t in T if t['fecha'][:4] == A]; cm = collections.Counter(int(t['fecha'][5:7]) for t in C); pes = max(range(1, 13), key=lambda m: (cm[m], -m))
    act = {dia(t) for t in H} | set(md); return dict(n=len(H), pct=math.floor(100 * sum(bien) / len(bien) + .5) if bien else None, mejor=mejor, enMejor=pm[mejor], racha=R, total=sum(md.values()), ratos=len(S), dias=len(md), seg=seg, largo=max(md.values(), default=0), pes=pes, tareas=sum(t['tipo'] == 'tarea' for t in C if int(t['fecha'][5:7]) == pes), ex=sum(t['tipo'] == 'examen' for t in C if int(t['fecha'][5:7]) == pes), hechasPes=sum(t['hecha'] for t in C if int(t['fecha'][5:7]) == pes), nPes=cm[pes], act=act, pm=pm, mats=collections.Counter(t['materia'] for t in H))
fecha = lambda f: f'{int(f[8:])} de {MESES[int(f[5:7]) - 1]}'
ESPIA_TEXTO = "window.__t = []; window.__a = []; { const P = CanvasRenderingContext2D.prototype, f = P.fillText, a = P.arc; P.fillText = function (t, ...r) { window.__t.push(t); return f.call(this, t, ...r); }; P.arc = function (...r) { window.__a.push([this.canvas.width, r[2], this.fillStyle]); return a.apply(this, r); }; }"
async def pantallas_del_anio(pg):
    n, P = await pg.locator('.an-barras i').count(), []
    for i in range(n):
        await pg.wait_for_timeout(980); P.append(re.sub(r'\s+', ' ', await pg.inner_text('.an-cuerpo'))); 
        if i < n - 1: await pg.click('[data-an=sigue]')
    return P
async def anio(b):
    for sem in (1, 2, 3): await un_anio(b, sem)
async def un_anio(b, sem):
    T, E = anio_ficticio(sem); q = cuenta(T, E, 2026); datos = con(tareas=T, estudio=E); datos['ajustes']['nombre'] = 'Rigoberta'; N = f'año {sem}'
    ctx, pg, errs = await nuevo(b, datos, antes=ESPIA_TEXTO); await pg.click('#ver-anio'); P = await pantallas_del_anio(pg); de = lambda ini: next((p for p in P if p.startswith(ini)), '')
    e = de('Entregaste'); ok(f'{N}: entregas, puntualidad y mejor mes', f"Entregaste {q['n']} tareas y exámenes" in e and f"{q['pct']}% a tiempo. Tu mejor mes fue {MESES[q['mejor'] - 1]}, con {q['enMejor']}." in e, e[-90:])
    r = de('Tu mejor racha'); a, d, h = q['racha']; ok(f'{N}: la racha más larga y sus fechas', a < 3 or (f'racha {a} entregas' in r and (f'Del {fecha(d)} al {fecha(h)}.' in r or f'Todas el {fecha(d)}.' in r)), r)
    s = de('Estudiaste'); ok(f'{N}: horas, ratos, días, seguidos y el día más largo', f"Estudiaste {q['total'] // 60} horas" in s and f"{q['ratos']} ratos en {q['dias']} días" in s and (q['seg'] < 2 or f"{q['seg']} días seguidos" in s) and (f"{q['largo'] // 60} h" in s if q['largo'] >= 60 else f"{q['largo']} min" in s), s)
    m = de('Tu materia del año'); top = max(q['mats'].values()); ok(f'{N}: la materia con más entregas, escrita tal cual', any(k in m for k, v in q['mats'].items() if v == top) and f'{top} entregas' in m, m)
    p = de('Tu mes más pesado'); ok(f'{N}: el mes con más cosas para entregar', f"pesado {MESES[q['pes'] - 1].capitalize()}" in p and f"{q['tareas']} tarea" in p and (not q['ex'] or f"{q['ex']} ex" in p) and ('Lo entregaste todo' in p if q['hechasPes'] == q['nPes'] else f"Entregaste {q['hechasPes']} de {q['nPes']}." in p), p[-80:])
    # el cielo del año: tantas estrellas prendidas como días con algo anotado (la roja se dibuja con otra forma)
    puntos = await pg.evaluate("window.__a.filter(a => a[0] === 900)"); prend = sum(1 for x in puntos if x[2] == '#ffffff' or '0.72' in x[2]); ok(f'{N}: una estrella por día (365) y prendidas las de los días con algo', len(puntos) == 364 and prend == len(q['act']) - 1, f"{len(puntos)} + 1, {prend} + 1 de {len(q['act'])}")
    t = await pg.evaluate('window.__t.join(" | ")'); todo = ' '.join(P) + t; ok(f'{N}: la imagen lleva los mismos números', all(x in t for x in ('2026', str(q['n']), f"{q['pct']}%", str(q['total'] // 60), str(a), f"Mi mes más pesado: {MESES[q['pes'] - 1]}")), t)
    ok(f'{N}: sin dinero en ningún lado; y la imagen, sin tu nombre ni materias', '$' not in todo and not re.search(r'Rigoberta|Química|Matem|Inglés|Arte|Secreto', t) and 'Rigoberta' not in todo)
    async with pg.expect_download() as d: await pg.click('[data-an=compartir]')
    x = await d.value; f = open(await x.path(), 'rb').read(); ok(f'{N}: «Compartir» da una imagen de 1080 × 1920', x.suggested_filename == 'punto-2026.png' and struct.unpack('>II', f[16:24]) == (1080, 1920), f'{len(f) // 1000} KB'); ok(f'{N}: sin errores', not errs, str(errs[:3])); await ctx.close()

async def casos(b):  # años con casi nada, tareas viejas sin día de entrega y nombres con código
    uno = [tarea(1, '2026-03-05', '2026-03-05')]
    for nombre, T, E, espera in (('una sola entrega', uno, [], ['1 tarea o examen', '100% a tiempo', 'desde marzo', '1 tarea. Lo entregaste todo.']), ('solo estudio', [], [{'id': 'e', 'fecha': '2026-05-04', 'min': 45, 'materia': None}], ['45 minutos', '1 rato en 1 día', 'desde mayo']),
                                 ('entregadas sin día', [tarea(i, f'2026-04-1{i}', None, hecha=True) for i in range(3)], [], ['3 tareas y exámenes', 'Tu mejor mes fue abril']), ('una hora justa', [], [{'id': 'e', 'fecha': '2026-01-04', 'min': 60, 'materia': 'Arte'}], ['1 hora', 'Arte'])):
        ctx, pg, errs = await nuevo(b, con(tareas=T, estudio=E)); await pg.click('#ver-anio'); t = ' '.join(await pantallas_del_anio(pg)); ok(f'casos: {nombre}', all(x in t for x in espera) and not re.search('NaN|undefined|null|Infinity', t) and not errs, t[:260]); await ctx.close()
    ctx, pg, errs = await nuevo(b, con(tareas=[tarea(i, f'2026-04-1{i}', f'2026-04-1{i}', materia='<img src=x onerror=window.__mal=1>') for i in range(4)], estudio=[])); await pg.click('#ver-anio'); t = ' '.join(await pantallas_del_anio(pg)); ok('casos: un nombre con código se ve como texto', '<img src=x' in t and not await pg.evaluate('window.__mal') and await pg.locator('#anio img').count() == 0); await ctx.close()

async def entrada(b):
    T = [tarea(1, '2026-03-05', '2026-03-05'), tarea(2, '2025-10-05', '2025-10-05')]; sale = {}
    for dia in ('2026-12-14', '2026-12-15', '2026-12-31', '2027-01-15', '2027-01-16', '2026-06-01', '2028-01-05'):
        ctx, pg, errs = await nuevo(b, con(tareas=T, estudio=[]), dia=dia); sale[dia] = await pg.evaluate("(document.querySelector('.anio-abre b') || {}).textContent || ''")
        if dia == '2026-06-01':
            await pg.click('#a-resumen'); await pg.wait_for_timeout(700); a = await pg.evaluate("[...document.querySelectorAll('[data-ver-anio]')].map(x => x.dataset.verAnio)"); await pg.click('[data-ver-anio="2025"]'); await pg.wait_for_timeout(500); ok('entrada: en Resumen está siempre, con cada año que tenga algo', a == ['2026', '2025'] and '2025' in await pg.inner_text('.an-t'), str(a))
        await ctx.close()
    ok('entrada: en Hoy sale del 15 de diciembre al 15 de enero, solo si hay algo de ese año', sale == {'2026-12-14': '', '2026-12-15': 'Tu 2026 en Punto', '2026-12-31': 'Tu 2026 en Punto', '2027-01-15': 'Tu 2026 en Punto', '2027-01-16': '', '2026-06-01': '', '2028-01-05': ''}, str(sale))
    ctx, pg, errs = await nuevo(b, con(tareas=T, estudio=[])); esp = pg.wait_for_timeout; await pg.click('#quitar-anio'); await esp(400); a = await pg.locator('#ver-anio').count(); await pg.click('#aviso button'); await esp(400); c = await pg.locator('#ver-anio').count(); await pg.click('#quitar-anio'); await esp(300); await pg.reload(); await esp(1000)
    ok('entrada: se puede quitar de Hoy, deshacer, y no vuelve a salir', (a, c, await pg.locator('#ver-anio').count()) == (0, 1, 0)); await ctx.close()
    # moverse y salir
    ctx, pg, errs = await nuevo(b); esp = pg.wait_for_timeout; cual = lambda: pg.inner_text('.an-nav span'); abre = lambda: pg.click('#ver-anio'); hay = lambda: pg.locator('#anio:not(.sale)').count(); R = []
    await abre(); await esp(500); await arrastre(pg, [(330, 400)] + [(330 - 25 * i, 402) for i in range(1, 9)]); await esp(500); R.append((await cual())[0]); await arrastre(pg, [(100, 400)] + [(100 + 25 * i, 402) for i in range(1, 9)]); await esp(500); R.append((await cual())[0])
    await pg.touchscreen.tap(350, 300); await esp(500); R.append((await cual())[0]); await pg.touchscreen.tap(40, 300); await esp(500); R.append((await cual())[0]); ok('año: se pasa deslizando o tocando los lados', R == ['2', '1', '2', '1'], str(R))
    ok('año: lo de atrás no se puede tocar mientras tanto', await pg.evaluate("document.querySelector('main').inert && document.querySelector('.barra').inert")); await pg.go_back(); await esp(500); ok('año: el botón de atrás del celular lo cierra y te quedas en Hoy', await hay() == 0 and await pg.locator('#cielo').count() == 1 and not await pg.evaluate("document.querySelector('main').inert"))
    await abre(); await esp(400); await pg.keyboard.press('Escape'); await esp(450); ok('año: Escape lo cierra y el foco regresa a su botón', await pg.locator('#anio').count() == 0 and await pg.evaluate('document.activeElement.id') == 'ver-anio')
    await abre(); await esp(400); n = await pg.locator('.an-barras i').count()
    for _ in range(n): await pg.click('[data-an=sigue]'); await esp(120)
    await esp(400); ok('año: en la última, «Listo» lo cierra', await pg.locator('#anio').count() == 0); await pg.click('.barra [data-ir=dinero]'); await esp(600); await pg.go_back(); await esp(500); ok('año: después, atrás sigue funcionando como siempre', await pg.locator('#cielo').count() == 1); ok('año: sin errores', not errs, str(errs[:3])); await ctx.close()
    # con PIN: al bloquearse no se queda a la vista
    ctx, pg, errs = await nuevo(b); esp = pg.wait_for_timeout; await pg.click('#a-ajustes'); await esp(600); await pg.click('#pin'); await esp(500)
    for _ in range(2):
        for k in '1234': await pg.click(f'#candado [data-n="{k}"]')
        await esp(700)
    await pg.click('.barra [data-ir=hoy]'); await esp(700); await abre(); await esp(400); await pg.evaluate("Object.defineProperty(document, 'hidden', { get: () => window.__o, configurable: true }); window.__o = true; document.dispatchEvent(new Event('visibilitychange'))"); await pg.clock.set_fixed_time(f'{DIA}T13:40:00-06:00'); await pg.evaluate("window.__o = false; document.dispatchEvent(new Event('visibilitychange'))"); await esp(500)
    ok('año: si la app se bloquea, se cierra', await pg.locator('#candado').is_visible() and await pg.locator('#anio').count() == 0, str(errs[:2])); await ctx.close()

# ---------- pantallas, contraste y movimiento reducido ----------
FONDO_ANIO = """() => { const L = s => { const [r, g, b] = s.match(/[\\d.]+/g).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }; const f = getComputedStyle(document.querySelector('.an-fondo > i.on')).backgroundImage.match(/rgb\\([^)]*\\)/g); return Math.min(...f.map(c => 1.05 / (L(c) + .05))); }"""
async def tam1(b): await tam(b, ((360, 640), (1280, 800)))
async def tam2(b): await tam(b, ((375, 812), (412, 915), (768, 1024)))
async def tam(b, tams):
    T, E = anio_ficticio(2); datos = con(tareas=T + [tarea(900 + i, HOY + dt.timedelta(days=i % 3), HOY if i % 2 else None) for i in range(5)], estudio=E, horario=HORARIO); ctx, pg, errs = await nuevo(b, datos, hora='10:20'); esp = pg.wait_for_timeout; malos, contraste, chicos, enc = [], [], [], []
    CHICOS = "s => [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).visibility !== 'hidden' && (r.width < 24 || r.height < 24); }).map(e => e.id || e.className)"
    for w, h in tams:
        await pg.set_viewport_size({'width': w, 'height': h}); await esp(350); o = await pg.evaluate(DESBORDE); malos += [f'hoy {w}: {o}'] if o > 0 else []; contraste += await pg.evaluate(CONTRASTE, '.portada *, .anio-aviso *'); chicos += await pg.evaluate(CHICOS, '.portada button, .anio-aviso button')
        enc += [f'{w}: {x}' for x in await pg.evaluate("""() => { const r = s => { const e = document.querySelector(s); return e && e.getBoundingClientRect(); }, cruza = (p, q) => p && q && p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1, l = [['.portada-btns', '.sol .astro'], ['.portada-btns', '.cons'], ['.cielo', '.portada-txt'], ['.portada-txt', '.portada-saludo'], ['.portada-saludo', '.cielo-nota'], ['.cielo-nota', '.portada-clase'], ['.portada', '.anio-aviso']]; return l.filter(([a, b]) => cruza(r(a), r(b)) && !(a === '.portada')).map(x => x.join(' y ')); }""")]
        await pg.click('#ver-anio'); n = await pg.locator('.an-barras i').count()
        for i in range(n):
            await esp(560); r = await pg.evaluate("(() => { const c = document.querySelector('.an-cuerpo'), p = document.querySelector('.an-p').getBoundingClientRect(), s = document.querySelector('.an-sol').getBoundingClientRect(), v = document.querySelector('.an-nav').getBoundingClientRect(); return [c.scrollWidth - c.clientWidth, c.scrollHeight - c.clientHeight, p.bottom - s.top, p.left < 0 || p.right > innerWidth, v.bottom - innerHeight]; })()")
            if r[0] > 0 or r[1] > 1 or r[3] or r[4] > 0: malos.append(f'año {i} {w}×{h}: {r}')
            if 0 < i < n - 1 and r[2] > 6: enc.append(f'año {i} {w}×{h}: el sol y el texto {r[2]:.0f}px')
            contraste += await pg.evaluate(CONTRASTE, '#anio *'); k = await pg.evaluate(FONDO_ANIO); contraste += [f'año {i}: fondo {k:.2f}'] if k < 4.5 else []; chicos += await pg.evaluate(CHICOS, '#anio button')
            if i < n - 1: await pg.click('[data-an=sigue]')
        await pg.keyboard.press('Escape'); await esp(400)
    et = ', '.join(f'{w}×{h}' for w, h in tams); ok(f'pantallas {et}: nada se sale ni hay que bajar', not malos, str(malos[:6])); ok(f'pantallas {et}: nada se encima', not enc, str(enc[:6])); ok(f'pantallas {et}: contraste de 4.5 o más', not contraste, str(sorted(set(contraste))[:6])); ok(f'pantallas {et}: todo se puede tocar (24 px o más)', not chicos, str(chicos[:6])); ok(f'pantallas {et}: sin errores', not errs, str(errs[:3])); await ctx.close()

async def quieto(b):
    ctx, pg, errs = await nuevo(b, con(horario=HORARIO), hora='10:20', reduced_motion='reduce'); esp = pg.wait_for_timeout; vivas = "document.getAnimations().filter(x => x.playState === 'running' && x.effect.getTiming().duration > 1).length"; r = [await pg.evaluate(vivas)]
    await pg.focus('#cielo'); await pg.keyboard.press('End'); await esp(40); await pg.keyboard.press('Escape'); await esp(40); vuelve = await pg.get_attribute('#cielo', 'aria-valuetext'); await pg.click('#ver-anio'); await esp(40); r.append(await pg.evaluate(vivas)); await pg.click('[data-an=sigue]'); await esp(40); r.append(await pg.evaluate(vivas)); num = await pg.inner_text('.an-num b'); await esp(900)
    ok('movimiento reducido: el cielo y el año aparecen sin animarse, con los números completos', r == [0, 0, 0] and vuelve.startswith('10:20') and num == await pg.inner_text('.an-num b'), f'{r} {vuelve} {num}'); await ctx.close()
    # en reposo, Hoy casi no trabaja: solo el brillo del sol, que no obliga a redibujar
    ctx, pg, errs = await nuevo(b, con(horario=[], fijos=[]), hora='16:00'); await pg.wait_for_timeout(1200); r = await pg.evaluate("document.getAnimations().filter(x => x.playState === 'running' && x.timeline === document.timeline).map(x => x.animationName)"); ok('en reposo solo se animan el brillo del sol y las estrellas', sorted(r) == ['fugaz', 'halo', 'titila', 'titila'], str(r)); await ctx.close()

async def letrero(b):  # el número de Ajustes va con la versión más nueva que tiene pruebas
    n = max(int(m[1]) for f in os.listdir(AQUI) if (m := re.fullmatch(r'prueba_v(\d+)\.py', f))); ctx, pg, errs = await nuevo(b); await pg.click('#a-ajustes'); await pg.wait_for_timeout(600); t = await pg.text_content('#vista')
    ok(f'ajustes: dice Punto {n} en los dos lugares', re.search(rf'Punto {n} \([0-9a-f]{{7}}\)', t) and f'Punto · versión {n}' in t and not errs, str(re.findall(r'Punto \d+ \(\w+\)|versión \d+', t))); await ctx.close()

async def ida_y_vuelta(b):
    if not U_V7: return
    T, E = anio_ficticio(1); ctx, pg, errs = await nuevo(b, con(tareas=T, estudio=E)); await pg.click('#quitar-anio'); await pg.wait_for_timeout(400); d8 = await pg.evaluate("localStorage.getItem('punto-datos')"); await ctx.close()
    ctx, pg, e7 = await nuevo(b, d8, url=U_V7); await pg.click('#ojo'); await pg.wait_for_timeout(500); d7 = await pg.evaluate("localStorage.getItem('punto-datos')"); await ctx.close(); a, c = json.loads(d8), json.loads(d7); dif = [k for k in a if k not in ('t', 'ajustes') and a[k] != c.get(k)]
    ok('v7: los datos abren en la versión anterior sin perder nada', not dif and not e7 and len(c['tareas']) == len(T), str(dif)); ctx, pg, errs = await nuevo(b, d7); ok('v7: y de regreso, con lo que quitaste de Hoy', await pg.locator('#ver-anio').count() == 0 and await pg.evaluate('PUNTO.datos.tareas.length') == len(T) and not errs); await ctx.close()

async def main():
    async with async_playwright() as p:
        grupos = [sol, luna, estrellas, recorrer, anio, casos, entrada, tam1, tam2, quieto, letrero, ida_y_vuelta]; solo = os.environ.get('SOLO'); b = await p.chromium.launch()
        if solo: grupos = [g for g in grupos if g.__name__ in solo.split(',')]
        turno = asyncio.Semaphore(4)
        async def corre(g):
            async with turno:
                try: await asyncio.wait_for(g(b), 150)
                except Exception as e: ok(f'{g.__name__}: terminó', False, f'{type(e).__name__}: {str(e)[:300]}')
        await asyncio.gather(*(corre(g) for g in grupos)); await b.close()
    bien = sum(1 for _, c in RES if c); print(f'\n{bien} de {len(RES)} pasan'); sys.exit(0 if bien == len(RES) else 1)
asyncio.run(main())
