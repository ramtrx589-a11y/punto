"""Pruebas de Punto v13: el cielo tiene fondo y se mueve al inclinar el celular. Datos y nombres ficticios.
El sensor se imita con eventos iguales a los del celular (grados hacia adelante y hacia los lados); lo que se revisa es dónde queda de verdad cada capa.
Lo que necesita la app de Android (respaldo automático y botones de los avisos) se prueba aparte, con esa app.
Uso: python pruebas/prueba_v13.py http://localhost:8077/ [http://localhost:8064/ con la versión 12, para probar que los datos abren en las dos]
     SOLO=fondo,centra python pruebas/prueba_v13.py …   corre solo esos grupos"""
import asyncio, base64, json, math, os, subprocess, sys
from playwright.async_api import async_playwright
U = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8077/'
U_V12 = sys.argv[2] if len(sys.argv) > 2 else None
AQUI = os.path.dirname(os.path.abspath(__file__)); DIA = '2026-12-22'; RES = []
def ok(nombre, cond, extra=''):
    RES.append((nombre, bool(cond))); print(('PASA ' if cond else 'FALLA') + ' · ' + nombre + (f' — {extra}'.replace('\n', ' ') if extra else ''), flush=True)
DEMO = json.loads(subprocess.run(['node', os.path.join(AQUI, 'datos-demo.mjs'), DIA], capture_output=True, check=True).stdout.decode('utf-8'))
def con(**k): return {**json.loads(json.dumps(DEMO)), **k}
# prende el planeta sin tarjeta de video, apunta cuánto ha girado en cada cuadro, cuántos escuchan al sensor, y deja inclinar: inclina(adelante, lado, ms)
ESPIA = """window.__c = []; window.__oyen = 0; { const g = HTMLCanvasElement.prototype.getContext, W = WebGL2RenderingContext.prototype, f2 = W.uniform2f, pon = window.addEventListener, quita = window.removeEventListener;
  HTMLCanvasElement.prototype.getContext = function (t, o) { return g.call(this, t, o && { ...o, failIfMajorPerformanceCaveat: false }); }; W.uniform2f = function (l, a, b) { window.__c.push([performance.now(), a]); return f2.call(this, l, a, b); };
  window.addEventListener = function (t, ...r) { if (t === 'deviceorientation') window.__oyen++; return pon.call(this, t, ...r); }; window.removeEventListener = function (t, ...r) { if (t === 'deviceorientation') window.__oyen--; return quita.call(this, t, ...r); }; }
window.inclina = (b, g, ms = 420) => new Promise(f => { const t0 = performance.now(), i = setInterval(() => { dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: b, gamma: g })); if (performance.now() - t0 > ms) { clearInterval(i); requestAnimationFrame(() => f()); } }, 16); });"""
async def nuevo(b, datos=None, url=U, hora='13:30', espera=2600, oye=True, **kw):
    o = dict(viewport={'width': 412, 'height': 915}, device_scale_factor=1, is_mobile=True, has_touch=True, locale='es-MX', timezone_id='America/Mexico_City'); o.update(kw)
    ctx = await b.new_context(**o); t = datos if isinstance(datos, str) else json.dumps(datos or DEMO); await ctx.add_init_script(ESPIA + "if (!localStorage.getItem('__v13')) { localStorage.setItem('punto-datos', " + json.dumps(t) + "); localStorage.setItem('punto-cielo-visto', '1'); localStorage.setItem('__v13', '1'); }")
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append('ERR ' + str(e))); pg.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and errs.append('CON ' + m.text))
    await pg.clock.set_fixed_time(f'{DIA}T{hora}:00-06:00'); await pg.goto(url); await pg.wait_for_timeout(espera)
    if oye: await pg.wait_for_function('window.__oyen > 0', timeout=8000)
    return ctx, pg, errs
async def ve(pg, s, ms=700):
    if s in ('personal', 'horario', 'calif'): await pg.click('.barra [data-ir=tareas]'); await pg.wait_for_timeout(400); await pg.click(f'#t-lista [data-v={s}]')
    elif s in ('resumen', 'ajustes'): await pg.click('.barra [data-ir=hoy]'); await pg.wait_for_timeout(400); await pg.click(f'#a-{s}')
    else: await pg.click(f'.barra [data-ir={s}]')
    await pg.wait_for_timeout(ms)
async def inc(pg, b, g, ms=420): await pg.evaluate('([b, g, ms]) => inclina(b, g, ms)', [b, g, ms])
# cuánto se ha recorrido cada capa [x, y] y de dónde a dónde llega el planeta
CAPAS = """(donde => { const c = [...document.querySelectorAll(donde || '.cielo, .escena')].find(e => e.offsetWidth), t = (e, p) => { if (!e) return null; const v = getComputedStyle(e, p).translate; return v === 'none' ? [0, 0] : v.split(' ').map(parseFloat).concat(0).slice(0, 2); }, s = c.querySelector('.suelo') && c.querySelector('.suelo').getBoundingClientRect();
  return { lejos: t(c, '::before'), cerca: t(c.querySelector('.cielo-estrellas')), sol: t(c.querySelector('.cielo-arco, .esc-astro')), suelo: s && [s.left, innerWidth - s.right], sobra: document.documentElement.scrollWidth - innerWidth }; })"""
async def capas(pg, donde=''): return await pg.evaluate(CAPAS + f'({json.dumps(donde)})')
def largo(v): return math.hypot(*v) if v else 0
LUZ = "async ([png, xs]) => { const b = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob()), cv = new OffscreenCanvas(b.width, b.height), x = cv.getContext('2d'); x.drawImage(b, 0, 0); const r = document.querySelector('.cielo .suelo').getBoundingClientRect(); return xs.map(q => { const d = x.getImageData(q < 0 ? b.width + q : q, Math.max(0, r.top), 1, r.height).data; let m = 0; for (let i = 0; i < d.length; i += 4) m = Math.max(m, d[i + 2]); return m; }); }"

async def fondo(b):
    async def una(letra):
        ctx, pg, errs = await nuevo(b, con(ajustes={**DEMO['ajustes'], 'letra': letra})); await inc(pg, 40, 0); await pg.wait_for_timeout(200); cero = await capas(pg); V = []; huecos = []
        for be, ga in ((40, -25), (40, 25), (66, 0), (14, 0), (60, 25)):
            await inc(pg, 40, 0, 250); await inc(pg, be, ga); c = await capas(pg); V.append(c); png = base64.b64encode(await pg.screenshot()).decode(); l = await pg.evaluate(LUZ, [png, [0, 1, -2, -1]]); q = await capas(pg)
            if min(l) < 70 or max(c['suelo'] + q['suelo']) > .5 or c['sobra'] > 0: huecos.append((be, ga, l, c['suelo'], c['sobra']))
        ok(f'fondo, letra {letra}: derecho, todo está en su lugar', all(largo(cero[k]) < .8 for k in ('lejos', 'cerca', 'sol')), str(cero))
        ok(f'fondo, letra {letra}: lo más lejano se recorre más y el sol menos, para cualquier lado', all(largo(c['lejos']) > largo(c['cerca']) * 1.3 and largo(c['cerca']) > largo(c['sol']) * 1.5 and largo(c['sol']) > 3 for c in V), str([[round(largo(c[k]), 1) for k in ('lejos', 'cerca', 'sol')] for c in V]))
        ok(f'fondo, letra {letra}: cada lado lo mueve al contrario', V[0]['lejos'][0] > 8 and V[1]['lejos'][0] < -8 and V[2]['lejos'][1] * V[3]['lejos'][1] < 0 and abs(V[2]['lejos'][1]) > 8 and abs(V[2]['lejos'][0]) < 3, str([c['lejos'] for c in V])); ok(f'fondo, letra {letra}: la Tierra llega a las dos orillas y nada se sale a lo ancho', not huecos and not errs, f'{huecos[:3]} {errs[:1]}'); await ctx.close()
    await asyncio.gather(una('chica'), una('normal')); await una('grande')
    # la Tierra no se recorre: gira, y solo cuando inclinas
    ctx, pg, errs = await nuevo(b); await inc(pg, 40, 0); gi = "window.__c[window.__c.length - 1]"; a = await pg.evaluate(gi); await inc(pg, 40, -25); z = await pg.evaluate(gi); gr = (z[1] - a[1]) * 360; libre = (z[0] - a[0]) / 1000 * 1.35; await inc(pg, 40, 0); await inc(pg, 40, 25); y = await pg.evaluate(gi); gr2 = (y[1] - z[1]) * 360; ok('fondo: la Tierra gira tantito con el celular, para el lado que toca', 4 < abs(gr - libre) < 12 and (gr - libre) * (gr2 - (y[0] - z[0]) / 1000 * 1.35) < 0, f'{gr:.1f}° y {gr2:.1f}°'); await ctx.close()

async def centra(b):
    ctx, pg, errs = await nuevo(b); await inc(pg, 50, 20, 300); uno = await capas(pg); ok('centra: como lo traigas agarrado al abrir, ese es el centro', largo(uno['lejos']) < .8, str(uno)); await inc(pg, 50, -5); dos = largo((await capas(pg))['lejos']); await pg.wait_for_timeout(1000); mitad = largo((await capas(pg))['lejos']); await pg.wait_for_timeout(13000); tres = largo((await capas(pg))['lejos']); ok('centra: si cambias de postura se acomoda solo, poco a poco', dos > 10 and mitad > dos * .5 and tres < 1.2, f'{dos:.1f} → {mitad:.1f} → {tres:.1f}')
    # ya acomodado: el pulso de la mano no cambia nada, y sin moverse no hay cuadros de más
    await pg.evaluate("""window.__cam = 0; new MutationObserver(l => { window.__cam += l.filter(m => m.target.matches('.cielo-estrellas, .cielo-arco') || m.attributeName === 'data-ladeo').length; }).observe(document.querySelector('#cielo'), { subtree: true, attributes: true, attributeFilter: ['style', 'data-ladeo'] })"""); await pg.evaluate("new Promise(f => { let n = 0; const i = setInterval(() => { dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 50 + Math.sin(n) * .12, gamma: -5 + Math.cos(n * 1.7) * .12 })); if (++n > 90) { clearInterval(i); f(); } }, 16); })"); n = await pg.evaluate('window.__cam'); ok('centra: el pulso de la mano no vuelve a dibujar el cielo', n <= 6, f'{n} cambios en 90 lecturas'); ok('centra: sin errores', not errs, str(errs[:2])); await ctx.close()
    # de lado: lo que era adelante ahora es a los lados
    ctx, pg, errs = await nuevo(b, viewport={'width': 915, 'height': 412}); s = await ctx.new_cdp_session(pg); await s.send('Emulation.setDeviceMetricsOverride', {'width': 915, 'height': 412, 'deviceScaleFactor': 1, 'mobile': True, 'screenOrientation': {'type': 'landscapePrimary', 'angle': 90}}); await pg.wait_for_timeout(500); await inc(pg, 0, -40); await pg.wait_for_timeout(100); await inc(pg, 22, -40); c = await capas(pg); ok('centra: con el celular de lado también entiende para dónde es', await pg.evaluate('screen.orientation.angle') == 90 and abs(c['lejos'][0]) > 8 and abs(c['lejos'][0]) > abs(c['lejos'][1]) * 2 and c['sobra'] <= 0, str(c)); await ctx.close()

async def lugares(b):
    ctx, pg, errs = await nuevo(b); M = {}
    async def prueba(n, donde=''):
        await pg.wait_for_function('window.__oyen > 0', timeout=6000); await inc(pg, 40, 25); a = await capas(pg, donde); await inc(pg, 40, -25); c = await capas(pg, donde); M[n] = [round(c[k][0] - a[k][0], 1) if c[k] else 0 for k in ('lejos', 'cerca', 'sol')] + [max(a['sobra'], c['sobra'])] # de un lado al otro
    for s in ('hoy', 'tareas', 'horario', 'gente'): await ve(pg, s, 600); await prueba(s)
    await ve(pg, 'ajustes', 500); await pg.click('#pin'); await pg.wait_for_selector('#candado .can-cielo'); await pg.wait_for_timeout(500); await prueba('pin', '#candado .can-cielo'); await pg.click('#candado [data-x]'); await pg.wait_for_timeout(400)
    await ve(pg, 'tareas', 300); await pg.click('#t-lista [data-v=prepa]'); await pg.wait_for_timeout(300); await pg.evaluate("(document.querySelector('#est-empezar') || [...document.querySelectorAll('.estudio button')].find(b => /Empezar/.test(b.textContent))).click()"); await pg.wait_for_selector('#enfoque .enf-cielo'); await pg.wait_for_timeout(700)
    ECL = "JSON.stringify([...document.querySelectorAll('#enfoque svg, #enfoque .luna, #enfoque .reloj')].map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; }))"; antes = await pg.evaluate(ECL); await prueba('estudio', '#enfoque .enf-cielo'); despues = await pg.evaluate(ECL)
    ok('lugares: las estrellas se mueven en todos', len(M) == 6 and all(v[0] > 16 and v[0] > v[1] * 1.3 and v[3] <= 0 for v in M.values()), str(M)); ok('lugares: mientras estudias, el reloj se queda quieto', antes == despues and len(antes) > 4, f'{antes} {despues}'); ok('lugares: sin errores', not errs, str(errs[:2])); await ctx.close()

async def apagado(b):
    async def caso(n, datos=None, **kw):
        ctx, pg, errs = await nuevo(b, datos, oye=False, **kw); await pg.wait_for_timeout(900); o = await pg.evaluate('window.__oyen'); await inc(pg, 40, 0); await inc(pg, 40, -25); c = await capas(pg); ok(f'apagado: {n}, ni lo escucha ni se mueve', o == 0 and max(largo(c[k]) for k in ('lejos', 'cerca', 'sol')) == 0 and not errs, f'{o} {c} {errs[:1]}'); return ctx, pg
    ctx, pg = await caso('si pediste menos movimiento', reduced_motion='reduce'); await ve(pg, 'ajustes'); ok('apagado: y entonces tampoco sale en Ajustes', await pg.locator('#ladeo').count() == 0); await ctx.close()
    ctx, pg = await caso('si lo apagaste', con(ajustes={**DEMO['ajustes'], 'ladeo': False})); await ve(pg, 'ajustes'); ok('apagado: en Ajustes se puede volver a prender', await pg.get_attribute('#ladeo', 'aria-checked') == 'false'); await pg.click('#ladeo'); await ve(pg, 'hoy'); await pg.wait_for_function('window.__oyen > 0', timeout=6000); await inc(pg, 40, 0); await inc(pg, 40, -25); ok('apagado: y vuelve a moverse', largo((await capas(pg))['lejos']) > 8 and 'ladeo' not in await pg.evaluate('PUNTO.datos.ajustes')); await ctx.close()
    ctx, pg, errs = await nuevo(b); await ve(pg, 'ajustes'); ok('apagado: en una compu, sin sensor, no ofrece nada', await pg.locator('#ladeo').count() == 0 and not await pg.evaluate("document.documentElement.classList.contains('ladea')")); await ve(pg, 'hoy'); await pg.wait_for_function('window.__oyen > 0'); await pg.evaluate("dispatchEvent(new DeviceOrientationEvent('deviceorientation', {}))"); await pg.wait_for_timeout(100); ok('apagado: una lectura vacía no cuenta como sensor', not await pg.evaluate("document.documentElement.classList.contains('ladea')") and not errs, str(errs[:1]))
    await inc(pg, 40, 0); await inc(pg, 40, -25); await ve(pg, 'ajustes'); r = await pg.evaluate("(() => { const q = document.querySelector('#ladeo').getBoundingClientRect(); return [q.width, q.height]; })()"); await pg.click('#ladeo'); await ve(pg, 'hoy'); await inc(pg, 40, -25, 200); c = await capas(pg); ok('apagado: al apagarlo todo regresa a su lugar y se guarda', largo(c['lejos']) == 0 and largo(c['sol']) == 0 and await pg.evaluate('window.__oyen') == 0 and await pg.evaluate("JSON.parse(localStorage.getItem('punto-datos')).ajustes.ladeo") is False and min(r) >= 24, f'{c} {r}'); await ctx.close()
    # lo que no se ve no gasta batería
    ctx, pg, errs = await nuevo(b); E = [await pg.evaluate('window.__oyen')]; await ve(pg, 'dinero'); E.append(await pg.evaluate('window.__oyen')); await ve(pg, 'hoy'); await pg.wait_for_timeout(300); E.append(await pg.evaluate('window.__oyen')); await pg.evaluate('scrollTo(0, 1500)'); await pg.wait_for_timeout(500); E.append(await pg.evaluate('window.__oyen')); await pg.evaluate('scrollTo(0, 0)'); await pg.wait_for_timeout(500); E.append(await pg.evaluate('window.__oyen'))
    await pg.evaluate("Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(200); E.append(await pg.evaluate('window.__oyen')); await pg.evaluate("Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(300); E.append(await pg.evaluate('window.__oyen')); ok('apagado: solo escucha al sensor con el cielo a la vista', E == [1, 0, 1, 0, 1, 0, 1] and not errs, f'{E} {errs[:1]}'); await ctx.close()

# al recorrer el día con el dedo, el sol va pegado al dedo: ahí la inclinación se espera
async def dia(b):
    ctx, pg, errs = await nuevo(b, hora='10:30'); await inc(pg, 40, 0); await inc(pg, 40, -25); antes = largo((await capas(pg))['sol']); r = await pg.evaluate("(() => { const q = document.querySelector('#cielo').getBoundingClientRect(); return [q.left, q.top, q.width, q.height]; })()"); y = r[1] + r[3] * .35
    await pg.evaluate("([x, y]) => { const c = document.querySelector('#cielo'), o = { bubbles: true, isPrimary: true, pointerId: 1, pointerType: 'touch', clientY: y }; c.dispatchEvent(new PointerEvent('pointerdown', { ...o, clientX: x })); c.dispatchEvent(new PointerEvent('pointermove', { ...o, clientX: x + 40 })); c.dispatchEvent(new PointerEvent('pointermove', { ...o, clientX: x + 90 })); }", [120, y]); ley = await pg.evaluate("document.querySelector('#cielo').classList.contains('leyendo')"); await inc(pg, 40, -25, 700); en = largo((await capas(pg))['sol'])
    await pg.evaluate("y => document.querySelector('#cielo').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, isPrimary: true, pointerId: 1, pointerType: 'touch', clientX: 210, clientY: y }))", y); await pg.wait_for_timeout(3200); await inc(pg, 40, 25); luego = largo((await capas(pg))['sol']); ok('día: mientras lo recorres con el dedo el sol no se despega, y al soltar vuelve a moverse', ley and antes > 3 and en < .3 and luego > 3 and not errs, f'{ley} {antes:.1f} → {en:.1f} → {luego:.1f} {errs[:1]}'); await ctx.close()

async def ida_y_vuelta(b):
    if not U_V12: return
    d = con(ajustes={**DEMO['ajustes'], 'ladeo': False, 'respaldoSolo': False}); ctx, pg, errs = await nuevo(b, d, espera=700, oye=False); await ve(pg, 'dinero', 400); await pg.click('#ojo'); await pg.wait_for_timeout(400); d13 = await pg.evaluate("localStorage.getItem('punto-datos')"); await ctx.close(); ctx, pg, e12 = await nuevo(b, d13, url=U_V12, espera=900, oye=False); d12 = json.loads(await pg.evaluate('JSON.stringify(PUNTO.datos)')); await ctx.close(); a = json.loads(d13); dif = [k for k in a if k != 't' and a[k] != d12.get(k)]; ok('v12: los datos abren en la versión anterior sin cambiar nada', not dif and not e12 and not errs and a['ajustes']['ladeo'] is False, f'{dif} {e12[:1]}')
    ctx, pg, e13 = await nuevo(b, json.dumps(d12), espera=900, oye=False); r = json.loads(await pg.evaluate('JSON.stringify(PUNTO.datos)')); ok('v12: y de regreso también', not [k for k in d12 if k != 't' and d12[k] != r.get(k)] and not e13); await ve(pg, 'ajustes'); ok('respaldo: sin la app de Android no promete guardarse solo', await pg.locator('#solo').count() == 0); await ctx.close()

async def main():
    async with async_playwright() as p:
        grupos = [fondo, centra, lugares, apagado, dia, ida_y_vuelta]; solo = os.environ.get('SOLO'); b = await p.chromium.launch(args=['--disable-lcd-text', '--ignore-gpu-blocklist', '--enable-gpu'])
        if solo: grupos = [g for g in grupos if g.__name__ in solo.split(',')]
        turno = asyncio.Semaphore(3)
        async def corre(g):
            async with turno:
                try: await asyncio.wait_for(g(b), 120)
                except Exception as e: ok(f'{g.__name__}: terminó', False, f'{type(e).__name__}: {str(e)[:300]}')
        await asyncio.gather(*[corre(g) for g in grupos]); await b.close()
    mal = [n for n, c in RES if not c]; print(f'\n{len(RES) - len(mal)}/{len(RES)} pruebas pasan'); sys.exit(1 if mal else 0)
asyncio.run(main())
