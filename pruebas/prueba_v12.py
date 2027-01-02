"""Pruebas de Punto v12: la Tierra gira de verdad atrás del horizonte. Datos y nombres ficticios.
Todo se mide en lo que de verdad se pinta (pixeles) o en lo que la app le manda a la tarjeta de video; la luz y el giro se comparan contra cuentas hechas aquí, aparte de la app.
Uso: python pruebas/prueba_v12.py http://localhost:8077/ [http://localhost:8063/ con la versión 11, para probar que los datos abren en las dos]
     SOLO=gira,luz python pruebas/prueba_v12.py …   corre solo esos grupos"""
import asyncio, base64, functools, http.server, json, math, os, re, shutil, subprocess, sys, tempfile, threading
from playwright.async_api import async_playwright
U = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8077/'
U_V11 = sys.argv[2] if len(sys.argv) > 2 else None
AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.dirname(AQUI); DIA = '2026-12-22'; RES = []
def ok(nombre, cond, extra=''):
    RES.append((nombre, bool(cond))); print(('PASA ' if cond else 'FALLA') + ' · ' + nombre + (f' — {extra}'.replace('\n', ' ') if extra else ''), flush=True)
DEMO = json.loads(subprocess.run(['node', os.path.join(AQUI, 'datos-demo.mjs'), DIA], capture_output=True, check=True).stdout.decode('utf-8'))
def con(**k): return {**json.loads(json.dumps(DEMO)), **k}
# prende el planeta aunque no haya tarjeta de video y apunta cada cuadro que se dibuja: cuándo, cuánto ha girado (en vueltas) y de dónde viene la luz
ESPIA = """window.__c = []; { const g = HTMLCanvasElement.prototype.getContext, W = WebGL2RenderingContext.prototype, f2 = W.uniform2f, f3 = W.uniform3f; let sol = null;
  HTMLCanvasElement.prototype.getContext = function (t, o) { return g.call(this, t, o && { ...o, failIfMajorPerformanceCaveat: false }); };
  W.uniform3f = function (l, ...v) { sol = v; return f3.call(this, l, ...v); }; W.uniform2f = function (l, a, b) { window.__c.push([performance.now(), a, b, ...sol]); return f2.call(this, l, a, b); }; }"""
async def nuevo(b, datos=None, url=U, hora='13:30', espera=2600, antes='', **kw):
    o = dict(viewport={'width': 412, 'height': 915}, device_scale_factor=1, is_mobile=True, has_touch=True, locale='es-MX', timezone_id='America/Mexico_City'); o.update(kw)
    ctx = await b.new_context(**o); t = datos if isinstance(datos, str) else json.dumps(datos or DEMO); await ctx.add_init_script(ESPIA)
    await ctx.add_init_script("if (!localStorage.getItem('__v12')) { localStorage.setItem('punto-datos', " + json.dumps(t) + "); localStorage.setItem('__v12', '1'); }" + antes)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append('ERR ' + str(e))); pg.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and errs.append('CON ' + m.text))
    await pg.clock.set_fixed_time(f'{DIA}T{hora}:00-06:00'); await pg.goto(url)
    if espera: await pg.wait_for_timeout(espera)
    return ctx, pg, errs
async def ve(pg, s, ms=700):
    if s in ('personal', 'horario', 'calif'): await pg.click('.barra [data-ir=tareas]'); await pg.wait_for_timeout(400); await pg.click(f'#t-lista [data-v={s}]')
    elif s in ('resumen', 'ajustes'): await pg.click('.barra [data-ir=hoy]'); await pg.wait_for_timeout(400); await pg.click(f'#a-{s}')
    else: await pg.click(f'.barra [data-ir={s}]')
    await pg.wait_for_timeout(ms)
async def a_las(pg, h, ms=250): await pg.clock.set_fixed_time(f'{DIA}T{h}:00-06:00'); await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(ms)
async def pone_pin(pg): await ve(pg, 'ajustes', 300); await pg.click('#pin'); await pg.wait_for_selector('#candado .can-cielo'); await pg.wait_for_timeout(300)
async def estudia(pg): await ve(pg, 'tareas', 300); await pg.click('#t-lista [data-v=prepa]'); await pg.wait_for_timeout(300); await pg.evaluate("(document.querySelector('#est-empezar') || [...document.querySelectorAll('.estudio button')].find(b => /Empezar/.test(b.textContent))).click()"); await pg.wait_for_selector('#enfoque .enf-cielo'); await pg.wait_for_timeout(700)
LUGARES = ['tareas', 'personal', 'horario', 'calif', 'dinero', 'gente', 'resumen', 'ajustes']
DONDE = "(() => { const c = [...document.querySelectorAll('canvas.tierra')]; return [c.length, c[0] ? (c[0].closest('#candado, #enfoque, #anio, #vista') || {}).id : null, c[0] ? c[0].parentNode.classList.contains('viva') : null]; })()"

LIENZO = "const b = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob()), cv = new OffscreenCanvas(b.width, b.height), x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0);"
QUIETO = "*, *::before, *::after { animation: none !important; transition: none !important; } .barra, .titulo-fijo, .aviso { visibility: hidden !important; }"
async def foto(pg, css=QUIETO, **k):
    s = await pg.add_style_tag(content=css); png = base64.b64encode(await pg.screenshot(**k)).decode(); await s.evaluate('e => e.remove()'); return png
# solo el planeta, sin nada encima; devuelve el color medio de varios cuadros [izquierda, arriba, ancho, alto] en partes del ancho del lienzo
SOLO_PLANETA = QUIETO + " .cielo > :not(.suelo), .cielo::before, .portada-txt, .portada-btns { visibility: hidden !important; } .cielo { background: #000 !important; }"
MEDIA = "async ([png, Q]) => { " + LIENZO + " const r = document.querySelector('canvas.tierra').getBoundingClientRect(), W = r.width; return Q.map(([l, a, w, h]) => { const d = x.getImageData(Math.round(r.left + l * W), Math.round(r.top + a * W), Math.max(1, Math.round(w * W)), Math.max(1, Math.round(h * W))).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k]; return s.map(v => +(v / (d.length / 4)).toFixed(1)); }); }"

async def planeta(b):
    ctx, pg, errs = await nuevo(b); r = await pg.evaluate(DONDE); ok('planeta: en Hoy hay un solo lienzo y está prendido', r == [1, 'vista', True], str(r)); V = {}
    for s in LUGARES: await ve(pg, s, 450); V[s] = await pg.evaluate(DONDE)
    ok('planeta: el mismo lienzo se muda a cada lugar que se ve desde la órbita y descansa en los demás', all((v == [1, 'vista', True]) if s in ('tareas', 'horario', 'gente', 'ajustes') else v == [0, None, None] for s, v in V.items()), str(V))
    await pone_pin(pg); a = await pg.evaluate(DONDE); await pg.click('#candado [data-x]'); await pg.wait_for_timeout(250); z = await pg.evaluate(DONDE); ok('planeta: pasa a la pantalla del PIN y regresa', a == [1, 'candado', True] and z == [1, 'vista', True], f'{a} {z}')
    await estudia(pg); a = await pg.evaluate(DONDE); s0 = (await pg.evaluate('window.__c'))[-1]; await pg.clock.set_fixed_time(f'{DIA}T13:54:30-06:00'); await pg.wait_for_timeout(2600); s1 = (await pg.evaluate('window.__c'))[-1]; ok('planeta: mientras estudias atardece allá abajo, y al acabar ya es de noche', s0[5] > .7 and s1[5] < -.25, f'{s0[5]:.2f} → {s1[5]:.2f}'); await pg.clock.set_fixed_time(f'{DIA}T13:30:00-06:00'); await pg.click('[data-e=cerrar]'); await pg.wait_for_timeout(700); z = await pg.evaluate(DONDE); ok('planeta: pasa al reloj de estudio y regresa', a == [1, 'enfoque', True] and z == [1, 'vista', True], f'{a} {z}')
    await ve(pg, 'hoy', 400); await pg.click('#ver-anio'); await pg.wait_for_timeout(400); a = await pg.evaluate(DONDE); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600); z = await pg.evaluate(DONDE); ok('planeta: pasa a Tu año y regresa', a == [1, 'anio', True] and z == [1, 'vista', True] and not errs, f'{a} {z} {errs[:2]}')
    for i in range(12): await pg.evaluate("document.querySelector('#ojo').click()"); await pg.wait_for_timeout(40)
    n = await pg.evaluate("window.__c.length"); await pg.wait_for_timeout(500); ok('planeta: al volver a dibujar Hoy muchas veces sigue siendo uno y sigue girando', await pg.evaluate(DONDE) == [1, 'vista', True] and await pg.evaluate("window.__c.length") > n and not errs, str(errs[:2])); await ctx.close()

async def gira(b):
    ctx, pg, errs = await nuevo(b, espera=4500); A = json.loads(base64.b64decode(await pg.evaluate("btoa(JSON.stringify(window.__c))"))); await pg.wait_for_timeout(2600); C = (await pg.evaluate("window.__c"))[len(A):]; seg = (C[-1][0] - C[0][0]) / 1000
    v = [(y[1] - x[1]) * 360 / ((y[0] - x[0]) / 1000) for x, y in zip(C, C[1:])]; med = (C[-1][1] - C[0][1]) * 360 / seg; nub = (C[-1][2] - C[0][2]) * 360 / seg; salto = max(abs(y[1] - x[1]) * 360 for x, y in zip(C, C[1:]))
    ok('gira: en reposo da una vuelta en unos 4 o 5 minutos, siempre para el mismo lado', 1 < med < 1.6 and min(v) >= 0, f'{med:.2f}°/s'); ok('gira: las nubes van por su cuenta, un poco más rápido', 1.1 < nub / med < 1.35, f'{nub / med:.2f}'); ok('gira: es fluido, sin brincos', 9 < len(C) / seg < 62 and salto < .35, f'{len(C) / seg:.0f} dibujos por segundo, paso mayor {salto:.2f}°')
    p1 = await foto(pg, SOLO_PLANETA); await pg.wait_for_timeout(1500); p2 = await foto(pg, SOLO_PLANETA); dif = await pg.evaluate("async ([p, q]) => { const f = async png => { " + LIENZO + " return x.getImageData(0, 0, b.width, 420).data; }, A = await f(p), B = await f(q); let n = 0; for (let i = 0; i < A.length; i += 4) n += Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) > 20; return n; }", [p1, p2]); ok('gira: se nota en la pantalla', dif > 1500, f'{dif} pixeles cambiaron')
    # lo que no se ve no se dibuja
    async def dibujos(ms=700): n = await pg.evaluate("window.__c.length"); await pg.wait_for_timeout(ms); return await pg.evaluate("window.__c.length") - n
    await pg.evaluate("scrollTo(0, 900)"); await pg.wait_for_timeout(400); a = await dibujos(); await pg.evaluate("scrollTo(0, 0)"); await pg.wait_for_timeout(300); z = await dibujos(); ok('gira: se detiene al bajar la página y sigue al regresar', a == 0 and z > 4, f'{a} {z}')
    await pg.evaluate("Object.defineProperty(document, 'hidden', { value: true, configurable: true })"); await pg.wait_for_timeout(200); a = await dibujos(); await pg.evaluate("delete document.hidden; document.dispatchEvent(new Event('visibilitychange'))"); z = await dibujos(); g = (await pg.evaluate("window.__c"))[-z - 2:]; brinco = max(abs(y[1] - x[1]) * 360 for x, y in zip(g, g[1:])); ok('gira: con la app en segundo plano no trabaja, y al volver no brinca', a == 0 and z > 4 and brinco < .4, f'{a} {z} {brinco:.2f}°')
    await ve(pg, 'tareas', 330); g = (await pg.evaluate("window.__c")); await pg.wait_for_timeout(600); h = (await pg.evaluate("window.__c"))[len(g):]; rapido = max((y[1] - x[1]) * 360 / ((y[0] - x[0]) / 1000) for x, y in zip(h, h[1:])); await pg.wait_for_timeout(3200); q = (await pg.evaluate("window.__c"))[-12:]; lento = (q[-1][1] - q[0][1]) * 360 / ((q[-1][0] - q[0][0]) / 1000); ok('gira: al cambiar de sección se apura un momento y luego vuelve a su paso', abs(rapido) > 5 and .9 < lento < 1.9 and not errs, f'{rapido:.0f}°/s → {lento:.1f}°/s {errs[:2]}'); await ctx.close()
    ctx, pg, errs = await nuevo(b, reduced_motion='reduce'); g = await pg.evaluate("window.__c.map(q => q[1])"); await pg.wait_for_timeout(900); n = await pg.evaluate("window.__c.length"); ok('gira: con movimiento reducido se ve el planeta, pero quieto', await pg.evaluate(DONDE) == [1, 'vista', True] and len(set(g)) == 1 and n == len(g) and not errs, f'{len(g)} dibujos'); await ctx.close()

async def luz(b):
    ctx, pg, errs = await nuevo(b, reduced_motion='reduce'); L, S = {}, {}
    # la dirección de la luz, contra una cuenta aparte: de 6:00 a 19:30 el sol recorre su arco de -64.2° a 64.2°
    for h in ('06:10', '08:00', '12:45', '17:10', '19:20', '22:30', '03:00'): await a_las(pg, h); L[h] = await pg.evaluate(MEDIA, [await foto(pg, SOLO_PLANETA), [[.04, .15, .2, .09], [.76, .15, .2, .09], [.4, .14, .2, .1], [.0, .11, .1, .035], [.46, .088, .08, .01]]]); S[h] = (await pg.evaluate("window.__c"))[-1][3:]
    malos = []
    for h, s in S.items():
        m = int(h[:2]) * 60 + int(h[3:])
        if 360 <= m <= 1170: g = math.radians(-64.2 + 128.4 * (m - 360) / 810); e = math.degrees(math.atan2(s[0] / .98, s[2])) - math.degrees(g); malos += [(h, round(e, 1))] if abs(e) > 1 else []
        elif s[2] > -.3: malos.append((h, s))
    ok('luz: le llega de donde está el sol, y de noche por atrás', not malos, str(malos)); br = {h: [sum(q) / 3 for q in v] for h, v in L.items()}
    ok('luz: en la mañana brilla más del lado izquierdo y en la tarde del derecho', br['08:00'][0] / br['08:00'][1] > 1.25 * br['17:10'][0] / br['17:10'][1], str({h: [round(x) for x in v[:2]] for h, v in br.items()})); ok('luz: de noche el planeta está oscuro', br['22:30'][2] < .45 * br['12:45'][2] and br['03:00'][2] < .45 * br['12:45'][2], f"{br['22:30'][2]:.0f} {br['12:45'][2]:.0f}")
    ok('luz: la orilla es azul a mediodía y se pone naranja donde sale el sol', L['12:45'][4][2] > 1.25 * L['12:45'][4][0] and L['06:10'][3][0] > 1.15 * L['06:10'][3][2] and L['12:45'][3][2] > 1.15 * L['12:45'][3][0], f"{L['12:45'][4]} {L['06:10'][3]} {L['12:45'][3]}")
    # las ciudades: puntos claros y tibios que solo existen de noche
    FOCOS = "async png => { " + LIENZO + " const r = document.querySelector('canvas.tierra').getBoundingClientRect(), d = x.getImageData(0, Math.round(r.top + r.width * .15), b.width, Math.round(r.width * .15)).data; let n = 0; for (let i = 0; i < d.length; i += 4) n += d[i] > 95 && d[i] > d[i + 2] * 1.25 && d[i + 1] > d[i + 2]; return n; }"
    F = {}
    for h in ('22:30', '02:00'): await a_las(pg, h); F[h] = await pg.evaluate(FOCOS, await foto(pg, SOLO_PLANETA))
    ok('luz: de noche se prenden las ciudades', min(F.values()) > 120, str(F))
    # al deslizar el dedo la luz cambia en el mismo momento
    await a_las(pg, '13:30'); await pg.focus('#cielo'); a = (await pg.evaluate("window.__c"))[-1]; await pg.keyboard.press('End'); await pg.wait_for_timeout(120); z = (await pg.evaluate("window.__c"))[-1]; ok('luz: al recorrer el día, el planeta también cambia de hora y gira un poco', a[5] > .8 and z[5] < -.6 and .02 < abs(z[1] - a[1]) < .2, f'{[round(v, 2) for v in a[1:]]} → {[round(v, 2) for v in z[1:]]}')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200); z = (await pg.evaluate("window.__c"))[-1]; ok('luz: y al soltar regresa a la hora de verdad', abs(z[5] - a[5]) < .01 and abs(z[1] - a[1]) < .001 and not errs, str(errs[:2])); await ctx.close()

async def respaldo(b):
    # sin 3D, sin mapas o si el celular le quita la tarjeta de video: queda la foto fija y nada falla
    async def caso(n, antes='', ruta=None):
        ctx, pg, errs = await nuevo(b, espera=0 if ruta else 2200, antes=antes)
        if ruta: await ctx.route('**/fuentes/tierra-*', ruta); await pg.evaluate("caches.delete('punto-tierra-1')"); await pg.reload(); await pg.wait_for_timeout(2200)
        r = await pg.evaluate("(() => { const s = document.querySelector('#cielo .suelo'), c = getComputedStyle(s); return [document.querySelectorAll('canvas.tierra').length, s.classList.contains('viva'), c.backgroundImage.slice(0, 20), Math.round(s.getBoundingClientRect().width)]; })()"); await pg.click('.barra [data-ir=tareas]'); await pg.wait_for_timeout(500)
        ok(f'respaldo: {n}, se ve la foto fija y la app sigue igual', r == [0, False, 'url("data:image/webp', 412] and (await pg.inner_text('.cab h1')).strip() == 'Tareas prepa' and not errs, f'{r} {errs[:2]}'); await ctx.close()
    async def no(r): await r.fulfill(status=404, body='')
    async def corta(r): await r.abort()
    await asyncio.gather(caso('sin 3D', "HTMLCanvasElement.prototype.getContext = (g => function (t, o) { return t === 'webgl2' ? null : g.call(this, t, o); })(HTMLCanvasElement.prototype.getContext);"), caso('si los mapas no están', ruta=no), caso('sin internet la primera vez', ruta=corta))
    ctx, pg, errs = await nuevo(b); await pg.evaluate("window.__l = document.querySelector('canvas.tierra'); window.__l.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()"); await pg.wait_for_timeout(300); a = await pg.evaluate(DONDE); f = await pg.evaluate("getComputedStyle(document.querySelector('#cielo .suelo')).backgroundImage.length > 1000"); await pg.wait_for_timeout(3200); z = await pg.evaluate(DONDE); ok('respaldo: si el celular apaga el 3D, sale la foto y luego el planeta vuelve solo', a[0] == 0 and f and z == [1, 'vista', True] and await pg.evaluate("window.__l !== document.querySelector('canvas.tierra')") and not errs, f'{a} {f} {z} {errs[:2]}'); await ctx.close()

async def sin_internet(b):
    pedidos = []; ctx, pg, errs = await nuevo(b, espera=0); pg.on('request', lambda r: pedidos.append(r.url)); await pg.reload(); await pg.wait_for_timeout(3000); caja = await pg.evaluate("caches.open('punto-tierra-1').then(c => c.keys()).then(k => k.map(x => new URL(x.url).pathname.split('/').pop()).sort())"); ok('sin internet: los tres mapas se guardan aparte', caja == ['tierra-dia.webp', 'tierra-noche.webp', 'tierra-nubes.webp'], str(caja))
    await pg.evaluate("navigator.serviceWorker.ready"); await pg.reload(); await pg.wait_for_timeout(1500); pedidos.clear(); await ctx.set_offline(True); await pg.reload(); await pg.wait_for_timeout(2600); r = await pg.evaluate(DONDE); ok('sin internet: la app abre y el planeta gira', r == [1, 'vista', True] and not errs, f'{r} {errs[:2]}'); await ctx.set_offline(False)
    # al activarse una versión nueva se borran las cajas viejas, menos la de los mapas
    await pg.evaluate("caches.open('punto-vieja').then(c => c.put('x', new Response('1')))"); await pg.evaluate("navigator.serviceWorker.getRegistration().then(r => r.unregister())"); await pg.reload(); await pg.wait_for_timeout(2600); k = await pg.evaluate("caches.keys()"); ok('sin internet: una versión nueva no vuelve a bajar los mapas', 'punto-tierra-1' in k and 'punto-vieja' not in k and len(k) == 2, str(k)); await ctx.close()
    ctx, pg, errs = await nuevo(b, espera=0, antes="window.__f = []; new PerformanceObserver(l => l.getEntries().forEach(e => { if (e.name === 'first-contentful-paint') window.__p = true; })).observe({ type: 'paint', buffered: true }); const f = window.fetch; window.fetch = (u, ...x) => { if (/tierra-/.test(u)) window.__f.push([window.__p === true, !!document.querySelector('#vista .widgets')]); return f(u, ...x); };"); await pg.wait_for_selector('canvas.tierra', state='attached', timeout=9000); r = await pg.evaluate("window.__f"); ok('arranque: la app se dibuja primero y los mapas se piden después', r == [[True, True]] * 3 and not errs, str(r)); await ctx.close()

async def panel(b):
    # la luna de Cumpleaños: qué parte se ve iluminada, contada en pixeles. A más cerca, más llena
    LLENA = "async png => { " + LIENZO + " const r = document.querySelector('.w-cumple .w-lugar').getBoundingClientRect(), R = r.width / 2 * 3, d = x.getImageData(Math.round(r.left * 3), Math.round(r.top * 3), Math.round(r.width * 3), Math.round(r.width * 3)), W = d.width; let n = 0, k = 0; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) if (Math.hypot(i - R, j - R) < R * .97) { n++; k += d.data[(j * W + i) * 4] > 62; } return k / n; }"
    async def dias(n):
        import datetime as dt; f = dt.date.fromisoformat(DIA) + dt.timedelta(days=n); ctx, pg, errs = await nuevo(b, con(personas=[{'id': 'p1', 'nombre': 'Rita', 'dia': f.day, 'mes': f.month, 'anio': None, 'relacion': '', 'ideas': ''}]), espera=900, device_scale_factor=3, reduced_motion='reduce'); await pg.evaluate("document.querySelector('.w-cumple').scrollIntoView({ block: 'center' })"); v = await pg.evaluate(LLENA, await foto(pg)); t = (await pg.inner_text('.w-cumple')).replace('\n', ' '); await ctx.close(); return n, round(v, 2), t, errs
    R = await asyncio.gather(*[dias(n) for n in (0, 1, 3, 10, 40, 200)]); v = [r[1] for r in R]; ok('cumpleaños: la luna se llena conforme se acerca, y el mero día es luna llena', all(x > y for x, y in zip(v[:4], v[1:5])) and v[0] > .9 and .06 < v[3] < .27 and v[5] <= v[3] and v[5] > .005 and not any(r[3] for r in R), str([(r[0], r[1]) for r in R]))
    ctx, pg, errs = await nuevo(b, con(personas=[]), espera=900); ok('cumpleaños: sin nadie anotado no hay luna', await pg.locator('.w-cumple .w-lugar').count() == 0 and not errs); await ctx.close()
    # la meta: qué parte del círculo cubre la corona, contra lo ahorrado
    ctx, pg, errs = await nuevo(b, espera=900); r = await pg.evaluate("(() => { const w = document.querySelector('.w-meta'), c = w.querySelector('.cor:not(.ancha)'); return [w.innerText.match(/(\\d+)\\s*%/)[1] / 100, c.getTotalLength() / (2 * Math.PI * .8)]; })()"); ok('meta: la corona del eclipse cubre justo lo que llevas', abs(r[0] - r[1]) < .012 and not errs, str(r)); await ctx.close()

async def cielo(b):
    ctx, pg, errs = await nuevo(b, hora='13:30', reduced_motion='reduce', device_scale_factor=2)
    # la estela: a 12° del sol, sobre la órbita, hay más luz atrás que adelante
    ESTELA = "async png => { " + LIENZO + " const c = document.querySelector('.cielo-arco').getBoundingClientRect(), k = c.width / 400, g0 = parseFloat(getComputedStyle(document.querySelector('#cielo')).getPropertyValue('--sol')), en = g => { let m = 0; for (let q = g - 1; q <= g + 1; q += .5) for (let r = 188; r <= 192; r += .5) { const a = q * Math.PI / 180, d = x.getImageData(Math.round((c.left + (200 + r * Math.sin(a)) * k) * 2), Math.round((c.top + (282 - r * Math.cos(a)) * k) * 2), 1, 1).data; m = Math.max(m, d[0]); } return m; }; return [en(g0 - 14), en(g0 + 14)]; }"
    css = QUIETO + ' .ar, .ar-c, .cons, .cielo-estrellas, .cielo::before { visibility: hidden !important; }'; r = await pg.evaluate(ESTELA, await foto(pg, css)); ok('estela: el sol deja un rastro sobre su órbita, solo hacia atrás', r[0] > r[1] + 60, str(r))
    O = {}
    for h in ('06:02', '07:00', '13:30', '19:28'): await a_las(pg, h, 120); O[h] = await pg.evaluate("new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => ok(+getComputedStyle(document.querySelector('#cielo .sol .estela')).opacity))))")
    ok('estela: al amanecer todavía no hay, y crece conforme sube', O['06:02'] < .05 < O['07:00'] < O['13:30'] == 1 == O['19:28'], str(O))
    n = await pg.evaluate("['lejos', 'cerca'].map((n, i) => { const e = document.querySelector(i ? '#cielo .cielo-estrellas' : '#cielo'), u = getComputedStyle(e, i ? null : '::before').backgroundImage; return (atob(u.match(/base64,([^\"')]+)/)[1]).match(/<circle/g) || []).length; })"); ok('estrellas: hay dos capas a distinta distancia', n[0] >= 60 and 12 <= n[1] <= 30, str(n))
    await pg.focus('#cielo'); X = "(() => { const f = (e, p) => new DOMMatrix(getComputedStyle(e, p).transform).m41; return [f(document.querySelector('#cielo'), '::before'), f(document.querySelector('.cielo-estrellas'))]; })()"; await a_las(pg, '08:00', 60); a = await pg.evaluate(X); await a_las(pg, '17:00', 60); z = await pg.evaluate(X); ok('estrellas: al pasar el día las cercanas se mueven más que las lejanas, al revés del sol', a[0] > z[0] and a[1] - z[1] > 2 * (a[0] - z[0]) > 0 and not errs, f'{[round(v, 1) for v in a + z]}'); await ctx.close()

# con la letra chica o grande (toda la app se encoge o se agranda) cada dibujo debe quedar como con la normal en una pantalla de ese otro tamaño, y llegar a las dos orillas
async def letra(b):
    CAJAS = "([z, S]) => S.flatMap(s => [...document.querySelectorAll(s)].filter(e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').map(e => { const r = e.getBoundingClientRect(); return [s, +(r.left / z).toFixed(1), +(r.top / z).toFixed(1), +(r.width / z).toFixed(1), +(r.height / z).toFixed(1)]; }))"
    REL = []
    async def una(nombre, z, W, H):
        ctx, pg, errs = await nuevo(b, con(ajustes={**DEMO['ajustes'], 'letra': nombre}), viewport={'width': W, 'height': H}, is_mobile=W < 700, reduced_motion='reduce', espera=1500); L = {}; huecos = []; feos = []
        async def mira(n, *mas):
            L[n] = await pg.evaluate(CAJAS, [z, ['.suelo', '.cielo-arco', *mas]]); r = await pg.evaluate("[...document.querySelectorAll('.suelo')].filter(e => e.offsetParent !== null).map(e => e.getBoundingClientRect()).map(r => [r.left, r.right])")
            if W < 700 and (not r and n not in ('dinero', 'resumen') or any(i > 1 or d < W - 1 for i, d in r)): huecos.append((n, r))
        await mira('hoy')
        if W < 700: # lo que ve la persona: junto a la orilla el cielo sigue igual que un poco más adentro
            feos = await pg.evaluate("async png => { " + LIENZO + " const s = document.querySelector('.cielo .suelo').getBoundingClientRect(), m = []; for (let y = Math.round(s.top + s.height * .2); y < s.top + s.height * .9; y++) { const d = x.getImageData(0, y, 60, 1).data; for (const a of [0, 1]) { const q = a ? x.getImageData(b.width - 60, y, 60, 1).data : d; for (let i = 4; i < q.length; i += 4) { const k = i / 4; (m[a * 60 + k] ||= []).push(Math.abs(q[i] - q[i - 4]) + Math.abs(q[i + 1] - q[i - 3]) + Math.abs(q[i + 2] - q[i - 2])); } } } return m.map((v, k) => [k, v && v.filter(n => n > 12).length / v.length]).filter(([, p]) => p > .6); }", await foto(pg, QUIETO + ' .cielo > :not(.suelo), .cielo::before { visibility: hidden !important; }'))
        for s in LUGARES: await ve(pg, s, 300); await mira(s)
        await pone_pin(pg); await mira('pin'); await pg.click('#candado [data-x]'); await pg.wait_for_timeout(250)
        await estudia(pg); await mira('reloj', '.enfoque-reloj', '.enf-astro'); REL.append((nombre, W, await pg.evaluate("(() => { const q = s => document.querySelector(s).getBoundingClientRect(), a = q('#enfoque .astro'), t = document.createRange(), h = [...document.querySelectorAll('.enfoque-anillo circle:not(.pulso)')].map(e => e.getBoundingClientRect()), cx = a.left + a.width / 2, cy = a.top + a.height / 2; t.selectNodeContents(document.querySelector('.enfoque-tiempo')); const n = t.getBoundingClientRect(); return [n.width / a.width, Math.min(...h.map(r => Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy) - r.width / 2)) / (a.width / 2), (q => Math.hypot(q.left + q.width / 2 - cx, q.top + q.height / 2 - cy) / a.width)(q('.enfoque-reloj'))]; })()"))); await pg.keyboard.press('Escape'); await pg.evaluate("document.querySelector('#enfoque [data-e=cerrar], #enfoque .cerrar, #enfoque button')?.click()"); await pg.wait_for_timeout(500)
        await ve(pg, 'hoy', 400); await pg.click('#ver-anio'); await pg.wait_for_timeout(500); await mira('año', '.an-sol')
        await ctx.close(); return L, huecos, feos, errs
    async def par(nombre, z, W, H): (L, hu, fe, er), (N, *_) = await asyncio.gather(una(nombre, z, W, H), una('normal', 1, round(W / z), round(H / z))); return nombre, W, {n: [x for x in zip(L[n], N[n]) if max(abs(i - j) for i, j in zip(x[0][1:], x[1][1:])) > 1.5] if len(L[n]) == len(N[n]) else [(len(L[n]), len(N[n]))] for n in L}, hu, fe, er
    for nombre, W, dif, hu, fe, er in [await x for x in asyncio.as_completed([par('chica', .9, 412, 915), par('grande', 1.12, 448, 950), par('chica', .9, 360, 640)])]:
        mal = {n: v[:2] for n, v in dif.items() if v}; ok(f'letra {nombre}, {W} px: el planeta y la luna llegan a las dos orillas en todos los lugares', not hu and not er, f'{hu[:4]} {er[:1]}'); ok(f'letra {nombre}, {W} px: en Hoy no se ve ningún corte a los lados', not fe, str(fe[:4])); ok(f'letra {nombre}, {W} px: los dibujos guardan las mismas proporciones que con la normal', not mal, str(mal)[:420])
    ok('reloj: con cualquier letra y pantalla el eclipse queda centrado en el anillo, los números caben y los puntos van por fuera', len(REL) == 6 and all(n < .9 and p > 1.02 and d < .01 for *_, (n, p, d) in REL), str([(a, w, round(n, 2), round(p, 3), round(d, 3)) for a, w, (n, p, d) in REL]))

async def tamanos(b):
    async def ancho(w):
        ctx, pg, errs = await nuevo(b, viewport={'width': w, 'height': 900}, is_mobile=w < 700, hora='13:30', reduced_motion='reduce'); malos = []
        async def mira(n):
            r = await pg.evaluate("(() => { const c = document.querySelector('canvas.tierra'), q = c && c.getBoundingClientRect(); return [document.documentElement.scrollWidth - innerWidth, q ? [q.left, q.right, q.width / q.height] : null]; })()")
            if r[0] > 0 or (r[1] and (abs(r[1][2] - 2.5) > .02 or (w < 700 and (abs(r[1][0]) > 1 or abs(r[1][1] - w) > 1)))): malos.append((n, r))
        await mira('hoy')
        # la orilla de abajo no se nota: en ningún renglón la luz cambia de golpe del planeta hacia el título
        CORTE = "async png => { " + LIENZO + " const r = document.querySelector('canvas.tierra').getBoundingClientRect(), y0 = Math.round(r.top + r.height * .85), y1 = Math.round(r.bottom + 26), v = []; for (let y = y0; y < y1; y++) { const d = x.getImageData(Math.max(0, Math.round(r.left + r.width * .2)), y, Math.round(r.width * .6), 1).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += Math.max(d[i], d[i + 1], d[i + 2]); v.push(s / (d.length / 4)); } let m = 0; for (let i = 1; i < v.length; i++) m = Math.max(m, Math.abs(v[i] - v[i - 1])); return [m, v[v.length - 1]]; }"
        c = await pg.evaluate(CORTE, await foto(pg, SOLO_PLANETA))
        for s in LUGARES: await ve(pg, s, 300); await mira(s)
        await ctx.close(); return w, malos, c, errs
    for w, malos, c, errs in await asyncio.gather(*[ancho(w) for w in (360, 412, 600, 768, 1280)]): ok(f'{w} px: el planeta cabe completo en todos los lugares, sin que la página se mueva de lado', not malos and not errs, f'{malos[:3]} {errs[:1]}'); ok(f'{w} px: el planeta se pierde en el negro, sin corte', c[0] < 4 and c[1] < 8, f'{c[0]:.1f} {c[1]:.1f}')

# el texto que va encima del planeta: PIN, reloj, Tu año y el título de Hoy, medido en pixeles con el planeta prendido
TEXTOS = """raiz => { const out = [], w = document.createTreeWalker(document.querySelector(raiz), NodeFilter.SHOW_TEXT), g = document.createRange(); let n; while ((n = w.nextNode())) { if (!n.textContent.trim()) continue; const e = n.parentElement, st = getComputedStyle(e); if (st.visibility === 'hidden' || e.closest('.sr-only, option') || !e.checkVisibility()) continue; let op = 1; for (let x = e; x; x = x.parentElement) op *= +getComputedStyle(x).opacity; if (op < .15) continue; g.selectNodeContents(n); const c = (e.closest('svg') ? st.fill : st.color).match(/[\\d.]+/g).map(Number);
  for (const r of g.getClientRects()) if (r.width > 3 && r.height > 6 && r.top >= 0 && r.bottom <= innerHeight) out.push({ t: n.textContent.trim().slice(0, 26), r: [r.left, r.top + r.height * .12, r.width, r.height * .76], c, op: op * (c[3] ?? 1), grande: parseFloat(st.fontSize) >= 24 || (parseFloat(st.fontSize) >= 18.6 && +st.fontWeight >= 700) }); } return out; }"""
CONTRASTE = "async ([png, T]) => { " + LIENZO + """ const f = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, L = (r, g, b) => .2126 * f(r) + .7152 * f(g) + .0722 * f(b); return T.map(t => { const [l, a, w, h] = t.r.map(Math.round), X = Math.max(0, l), Y = Math.max(0, a), ww = Math.min(b.width - X, w), hh = Math.min(b.height - Y, h); if (ww < 2 || hh < 2) return 99; const d = x.getImageData(X, Y, ww, hh).data, v = []; for (let i = 0; i < d.length; i += 4) { const p = L(...[0, 1, 2].map(j => t.c[j] * t.op + d[i + j] * (1 - t.op))), z = L(d[i], d[i + 1], d[i + 2]); v.push((Math.max(p, z) + .05) / (Math.min(p, z) + .05)); } v.sort((m, n) => m - n); return +v[Math.floor(v.length * .05)].toFixed(2); }); }"""
OCULTA = QUIETO + " html *, html *::placeholder { color: transparent !important; } html svg text { fill: transparent !important; }"
async def lectura(b):
    async def caso(h, w, alto):
        ctx, pg, errs = await nuevo(b, hora=h, viewport={'width': w, 'height': alto}, is_mobile=w < 700, reduced_motion='reduce'); malos, n = [], 0
        async def mide(donde, raiz):
            nonlocal n; T = await pg.evaluate(TEXTOS, raiz); R = await pg.evaluate(CONTRASTE, [await foto(pg, OCULTA), T]); n += len(T); malos.extend((donde, h, w, t['t'], r) for t, r in zip(T, R) if r < (3 if t['grande'] else 4.5))
        await mide('hoy', '#vista'); await pone_pin(pg); await mide('pin', '#candado'); await pg.click('#candado [data-x]'); await pg.wait_for_timeout(200)
        await estudia(pg)
        for min_ in (0, 12, 24):
            m = int(h[:2]) * 60 + int(h[3:]) + min_; await pg.clock.set_fixed_time(f'{DIA}T{m // 60:02d}:{m % 60:02d}:00-06:00'); await pg.wait_for_timeout(1250); await mide(f'reloj, minuto {min_}', '#enfoque')
        await pg.click('[data-e=cerrar]'); await pg.wait_for_timeout(500); await ve(pg, 'hoy', 300); await pg.click('#ver-anio')
        for i in range(await pg.locator('.an-barras i').count()): await pg.wait_for_timeout(150); await mide(f'año {i + 1}', '#anio'); await pg.click('[data-an=sigue]')
        await ctx.close(); return malos, n, errs
    R = await asyncio.gather(*[caso(*c) for c in (('08:10', 412, 915), ('13:30', 360, 740), ('18:40', 412, 915), ('22:00', 1280, 900))]); malos = [m for r in R for m in r[0]]; ok('lectura: el texto se lee encima del planeta (Hoy, PIN, reloj y Tu año)', not malos and sum(r[1] for r in R) > 200 and not any(r[2] for r in R), f'{sum(r[1] for r in R)} textos · {malos[:5]} {[r[2][:1] for r in R if r[2]]}')

async def ida_y_vuelta(b):
    if not U_V11: return
    ctx, pg, errs = await nuevo(b, espera=700); await ve(pg, 'dinero', 400); await pg.click('#ojo'); await pg.wait_for_timeout(400); d12 = await pg.evaluate("localStorage.getItem('punto-datos')"); await ctx.close(); ctx, pg, e11 = await nuevo(b, d12, url=U_V11, espera=800); d11 = json.loads(await pg.evaluate('JSON.stringify(PUNTO.datos)')); await ctx.close(); a = json.loads(d12); dif = [k for k in a if k != 't' and a[k] != d11.get(k)]; ok('v11: los datos abren en la versión anterior sin cambiar nada', not dif and not e11 and not errs, str(dif))
    ctx, pg, e12 = await nuevo(b, json.dumps(d11), espera=800); r = json.loads(await pg.evaluate('JSON.stringify(PUNTO.datos)')); await ctx.close(); ok('v11: y de regreso también', not [k for k in d11 if k != 't' and d11[k] != r.get(k)] and not e12)

# la app se pone al día sola aunque Chrome falle: cada caso provoca a propósito una de las fallas que se vieron
async def version_nueva(b):
    async def caso(que, sorda=False, atorada=False, seguro=False):
        sitio = tempfile.mkdtemp(prefix='punto-nueva-'); [shutil.copy(os.path.join(RAIZ, a), sitio) for a in ('index.html', 'sw.js', 'manifest.webmanifest')]; [shutil.copytree(os.path.join(RAIZ, a), os.path.join(sitio, a)) for a in ('icons', 'fuentes')]
        class Mudo(http.server.SimpleHTTPRequestHandler):
            protocol_version = 'HTTP/1.1'
            def log_message(self, *a): pass
        srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Mudo, directory=sitio)); threading.Thread(target=srv.serve_forever, daemon=True).start(); u = f'http://localhost:{srv.server_port}/'
        ctx = await b.new_context(viewport={'width': 412, 'height': 915}, locale='es-MX', timezone_id='America/Mexico_City'); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); esp = pg.wait_for_timeout
        await pg.goto(u); await pg.evaluate("d => localStorage.setItem('punto-datos', d)", json.dumps(con())); await pg.wait_for_function('navigator.serviceWorker.controller !== null', timeout=20000); await pg.reload(); await esp(2500)
        # se publica: cambia la página, su número de versión y la del modo sin internet, como en una publicación de verdad
        h = open(sitio + '/index.html', encoding='utf-8').read(); v = set(re.findall('"([0-9a-f]{7})"', h)); assert len(v) == 1, v; v = v.pop(); s = open(sitio + '/sw.js', encoding='utf-8').read(); assert 'self.skipWaiting()' in s
        if atorada: s = s.replace('self.skipWaiting()', 'void 0')
        open(sitio + '/index.html', 'w', encoding='utf-8').write(h.replace('<html', '<html data-marca="B"', 1).replace(v, 'bbbbbbb')); open(sitio + '/sw.js', 'w', encoding='utf-8').write(s.replace("const VERSION = 'punto-", "const VERSION = 'punto-b", 1))
        marca = "document.documentElement.dataset.marca || 'A'"; espera = 'navigator.serviceWorker.getRegistration().then(r => !!r.waiting)'
        async def llega(seg):
            for _ in range(int(seg * 4)):
                await esp(250)
                try:
                    if await pg.evaluate(marca) == 'B': return True
                except Exception: pass  # se está recargando
            return False
        await pg.evaluate('navigator.serviceWorker.getRegistration().then(r => { r.update(); })')
        for _ in range(60):
            await esp(250)
            if await pg.evaluate(espera): break
        if que == 'escribiendo':
            await pg.click('#btn-mas'); await esp(500); await pg.click('[data-n=salida]'); await esp(800); await pg.fill('#v-monto', '85.50'); await pg.evaluate("navigator.serviceWorker.getRegistration().then(r => r.waiting.postMessage('actualizar'))"); await esp(4000)
            r = [await pg.evaluate(marca), await pg.input_value('#v-monto') if await pg.locator('#v-monto').count() else 'se perdió', await pg.evaluate(espera)]; await pg.evaluate("(document.querySelector('.hoja-cerrar') || document.body).click()"); await esp(600)
            await pg.evaluate("Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'))"); z = await llega(6); ok('versión nueva: si entra mientras escribes no te interrumpe, y se pone al salir de la app', r == ['A', '85.50', False] and z, f'{r} {z}')
        else:
            if sorda: await ctx.add_init_script("navigator.serviceWorker.addEventListener('controllerchange', e => e.stopImmediatePropagation());" + (f"sessionStorage.setItem('punto-recarga', '{v}');" if seguro else ''))
            await pg.goto(u); z = await llega(4 if seguro else 12)
            if seguro: ok('versión nueva: el seguro evita que se quede recargando en círculo', not z)
            else:
                await esp(700); await pg.evaluate('window.__sigue = 1'); await esp(3500); d = json.loads(await pg.evaluate("localStorage.getItem('punto-datos')")); igual = [d[k] for k in ('tareas', 'movs', 'calificaciones')] == [con()[k] for k in ('tareas', 'movs', 'calificaciones')]
                ok(f'versión nueva: llega sola aunque {que}', z); ok(f'versión nueva: y no da vueltas ni cambia tus datos ({que})', await pg.evaluate('window.__sigue') == 1 and igual and not errs, f'{igual} {errs[:2]}')
        await ctx.close(); srv.shutdown(); shutil.rmtree(sitio, ignore_errors=True)
    await asyncio.gather(caso('la app no alcance a escuchar el cambio', sorda=True), caso('Chrome no deje entrar a la nueva', atorada=True), caso('escribiendo'), caso('seguro', sorda=True, seguro=True))

async def main():
    async with async_playwright() as p:
        grupos = [planeta, gira, luz, respaldo, sin_internet, version_nueva, panel, cielo, letra, tamanos, lectura, ida_y_vuelta]; solo = os.environ.get('SOLO'); b = await p.chromium.launch(args=['--disable-lcd-text', '--ignore-gpu-blocklist', '--enable-gpu'])
        if solo: grupos = [g for g in grupos if g.__name__ in solo.split(',')]
        turno = asyncio.Semaphore(2)
        async def corre(g):
            async with turno:
                try: await asyncio.wait_for(g(b), 120)
                except Exception as e: ok(f'{g.__name__}: terminó', False, f'{type(e).__name__}: {str(e)[:300]}')
        await asyncio.gather(*[corre(g) for g in grupos]); await b.close()
    mal = [n for n, c in RES if not c]; print(f'\n{len(RES) - len(mal)}/{len(RES)} pruebas pasan'); sys.exit(1 if mal else 0)
asyncio.run(main())
