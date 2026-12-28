"""Pruebas de Punto v10: la galaxia. Paneles de Hoy con su color, el mes en espiral, planetas, y que todo se lea. Datos y nombres ficticios.
Los colores y el contraste se miden en los pixeles que de verdad se pintan; la galaxia se compara contra un cálculo hecho aquí, aparte de la app.
Uso: python pruebas/prueba_v10.py http://localhost:8077/ [http://localhost:8063/ con la versión 9, para probar que los datos abren en las dos]
     SOLO=paneles,galaxia python pruebas/prueba_v10.py …   corre solo esos grupos"""
import asyncio, base64, calendar, colorsys, datetime as dt, json, math, os, re, subprocess, sys
from playwright.async_api import async_playwright
U = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8077/'
U_V9 = sys.argv[2] if len(sys.argv) > 2 else None
AQUI = os.path.dirname(os.path.abspath(__file__)); DIA = '2026-12-22'; RES = []
def ok(nombre, cond, extra=''):
    RES.append((nombre, bool(cond))); print(('PASA ' if cond else 'FALLA') + ' · ' + nombre + (f' — {extra}'.replace('\n', ' ') if extra else ''), flush=True)
demo = lambda d=DIA: json.loads(subprocess.run(['node', os.path.join(AQUI, 'datos-demo.mjs'), d], capture_output=True, check=True).stdout.decode('utf-8'))
DEMO = demo()
def con(**k): return {**json.loads(json.dumps(DEMO)), **k}
async def nuevo(b, datos=None, url=U, hora='13:30', d=DIA, espera=1000, **kw):
    o = dict(viewport={'width': 412, 'height': 915}, device_scale_factor=1.5, is_mobile=True, has_touch=True, locale='es-MX', timezone_id='America/Mexico_City'); o.update(kw)
    ctx = await b.new_context(**o); t = datos if isinstance(datos, str) else json.dumps(datos or DEMO)
    await ctx.add_init_script("if (!localStorage.getItem('__v10')) { localStorage.setItem('punto-datos', " + json.dumps(t) + "); localStorage.setItem('__v10', '1'); }")
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append('ERR ' + str(e))); pg.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and errs.append('CON ' + m.text))
    await pg.clock.set_fixed_time(f'{d}T{hora}:00-06:00'); await pg.goto(url); await pg.wait_for_timeout(espera); return ctx, pg, errs
async def ve(pg, s, ms=700):
    if s in ('personal', 'horario', 'calif'): await pg.click('.barra [data-ir=tareas]'); await pg.wait_for_timeout(400); await pg.click(f'#t-lista [data-v={s}]')
    elif s in ('resumen', 'ajustes'): await pg.click('.barra [data-ir=hoy]'); await pg.wait_for_timeout(400); await pg.click(f'#a-{s}')
    else: await pg.click(f'.barra [data-ir={s}]')
    await pg.wait_for_timeout(ms)
LUGARES = ['tareas', 'personal', 'horario', 'calif', 'dinero', 'gente', 'resumen', 'ajustes']

# ---------- medir pixeles: se decodifica la pantalla y se hacen cuentas; no se guarda ninguna imagen ----------
QUIETO = "*, *::before, *::after { animation: none !important; transition: none !important; } .barra, .titulo-fijo, .aviso { visibility: hidden !important; }"
OCULTA = QUIETO + " html *, html *::placeholder { color: transparent !important; } html svg text { fill: transparent !important; }"
LIENZO = "const b = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob()), cv = new OffscreenCanvas(b.width, b.height), x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0);"
async def foto(pg, css):
    s = await pg.add_style_tag(content=css); png = base64.b64encode(await pg.screenshot()).decode(); await s.evaluate('e => e.remove()'); return png
TEXTOS = """raiz => { const out = [], w = document.createTreeWalker(document.querySelector(raiz), NodeFilter.SHOW_TEXT), g = document.createRange(); let n;
  while ((n = w.nextNode())) { if (!n.textContent.trim()) continue; const e = n.parentElement, st = getComputedStyle(e); if (st.visibility === 'hidden' || e.closest('.sr-only, option') || !e.checkVisibility()) continue; let op = 1, C = [0, 0, innerWidth, innerHeight]; for (let x = e; x; x = x.parentElement) op *= +getComputedStyle(x).opacity; if (op < .15) continue; g.selectNodeContents(n);
    for (let x = e; x && x !== document.body; x = x.parentElement) if (getComputedStyle(x).overflow !== 'visible' && !x.closest('svg')) { const q = x.getBoundingClientRect(); C = [Math.max(C[0], q.left), Math.max(C[1], q.top), Math.min(C[2], q.right), Math.min(C[3], q.bottom)]; }
    const c = (e.closest('svg') ? st.fill : st.color).match(/[\\d.]+/g).map(Number); for (const r of g.getClientRects()) if (r.width > 3 && r.height > 6 && r.top >= C[1] - 2 && r.bottom <= C[3] + 2 && r.left >= C[0] - 2 && r.right <= C[2] + 2) out.push({ t: n.textContent.trim().slice(0, 26), r: [r.left, r.top + r.height * .12, r.width, r.height * .76], c, op: op * (c[3] ?? 1), grande: parseFloat(st.fontSize) >= 24 || (parseFloat(st.fontSize) >= 18.6 && +st.fontWeight >= 700) }); } return out; }"""
CONTRASTE = "async ([png, T]) => { " + LIENZO + """ const f = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, L = (r, g, b) => .2126 * f(r) + .7152 * f(g) + .0722 * f(b);
  return T.map(t => { const [l, a, w, h] = t.r.map(v => Math.round(v * 1.5)), X = Math.max(0, l), Y = Math.max(0, a), ww = Math.min(b.width - X, w), hh = Math.min(b.height - Y, h); if (ww < 2 || hh < 2) return 99; const d = x.getImageData(X, Y, ww, hh).data, v = []; for (let i = 0; i < d.length; i += 12) { const p = L(...[0, 1, 2].map(j => t.c[j] * t.op + d[i + j] * (1 - t.op))), z = L(d[i], d[i + 1], d[i + 2]); v.push((Math.max(p, z) + .05) / (Math.min(p, z) + .05)); } v.sort((m, n) => m - n); return +v[Math.floor(v.length * .05)].toFixed(2); }); }"""
COLOR = "async ([png, R]) => { " + LIENZO + " return R.map(r => { const [l, a, w, h] = r.map(v => Math.round(v * 1.5)), d = x.getImageData(l, a, w, h).data, s = [0, 0, 0]; let n = 0; for (let i = 0; i < d.length; i += 16) { n++; for (let j = 0; j < 3; j++) s[j] += d[i + j]; } return s.map(v => v / n); }); }"

CUADROS = ['w-tareas', 'w-cumple', 'w-dinero-c', 'w-meta', 'w-estudio', 'w-mes']
async def paneles(b):
    async def lee(hora):
        ctx, pg, errs = await nuevo(b, hora=hora, viewport={'width': 412, 'height': 1500}, reduced_motion='reduce'); R = await pg.evaluate("c => c.map(k => { const r = document.querySelector('.' + k).getBoundingClientRect(); return [r.left + 8, r.top + 8, r.width - 16, r.height * .42]; })", CUADROS); c = await pg.evaluate(COLOR, [await foto(pg, OCULTA), R]); n = await pg.locator('.widget').count(); await ctx.close(); return c, n, errs
    (a, n, e1), (z, _, e2) = await asyncio.gather(lee('12:45'), lee('22:00')); H = [colorsys.rgb_to_hsv(*[v / 255 for v in c]) for c in a]; T = [round(h[0] * 360) for h in H]
    ok('paneles: están los seis', n == 6 and not e1 and not e2, f'{n} {(e1 + e2)[:2]}'); ok('paneles: ninguno es gris: todos tienen color de verdad', min(h[1] for h in H) > .42, str([round(h[1], 2) for h in H]))
    dif = lambda p, q: min(abs(p - q), 360 - abs(p - q)); ok('paneles: Tareas, Cumpleaños, Dinero, Meta y Estudio se distinguen por su color', min(dif(T[i], T[j]) for i in range(5) for j in range(i)) >= 18, str(dict(zip(CUADROS, T))))
    ok('paneles: el color es el suyo de día y de noche (antes se ensuciaba con el cielo)', max(math.dist(p, q) for p, q in zip(a, z)) < 9, str([round(math.dist(p, q), 1) for p, q in zip(a, z)]))

async def galaxia(b):
    LEE = "[...document.querySelectorAll('.w-mes-pts i')].map(e => { const p = e.parentElement.getBoundingClientRect(), r = e.getBoundingClientRect(); return [(r.left + r.width / 2 - p.left) / p.width * 100, (r.top + r.height / 2 - p.top) / p.height * 100, r.width, +(e.className.match(/h(\\d)/)[1]), e.classList.contains('hoy')]; })"
    for d in ('2026-12-22', '2026-02-28', '2026-07-31', '2026-03-01'):
        D = demo(d); h = dt.date.fromisoformat(d); N = calendar.monthrange(h.year, h.month)[1]; g = [sum(m['monto'] for m in D['movs'] if m['tipo'] == 'salida' and m['fecha'] == str(h.replace(day=i + 1))) for i in range(h.day)]; mx = max(g); ctx, pg, errs = await nuevo(b, D, d=d, espera=700, reduced_motion='reduce'); p = await pg.evaluate(LEE)
        ok(f'galaxia {d}: una estrella por día que va del mes', len(p) == h.day and [q[4] for q in p] == [False] * (h.day - 1) + [True] and not errs, f'{len(p)} {errs[:1]}'); ok(f'galaxia {d}: brilla más el día que más gastaste', [q[3] for q in p] == [0 if not v else 1 if v <= mx * .33 else 2 if v <= mx * .66 else 3 for v in g] and all((x[2] > y[2]) == (x[3] > y[3]) for x in p for y in p if x[3] != y[3]))
        u = [((q[0] - 50) / 46, (q[1] - 50) / 44) for q in p]; r = [math.hypot(*q) for q in u]; paso = [math.dist(x, y) for x, y in zip(u, u[1:])]
        ok(f'galaxia {d}: va del centro hacia afuera, con los días a la misma distancia y sin salirse', all(y > x for x, y in zip(r, r[1:])) and abs(r[0] - .245) < .01 and (h.day < N or abs(r[-1] - 1) < .01) and (not paso or max(paso) / min(paso) < 1.5) and all(1 < q[k] < 99 for q in p for k in (0, 1)), f'{[round(v, 2) for v in r[:3]]}… {round(max(paso, default=0) / min(paso, default=1), 2)}')
        L = await pg.evaluate("(() => { const R = [...document.querySelectorAll('.w-mes-pts i')].map(e => e.getBoundingClientRect()); let m = 99; R.forEach((a, i) => R.slice(i + 1).forEach(b => { m = Math.min(m, Math.hypot(a.left + a.width / 2 - b.left - b.width / 2, a.top + a.height / 2 - b.top - b.height / 2) - (a.width + b.width) / 2); })); return m; })()"); ok(f'galaxia {d}: ninguna estrella se encima', L > .5, f'{L:.1f} px'); await ctx.close()
    ctx, pg, errs = await nuevo(b); await pg.click('.barra [data-ir=dinero]'); await pg.wait_for_timeout(700); await pg.evaluate("document.querySelector('.barra [data-ir=hoy]').click()"); await pg.wait_for_function("document.querySelector('.w-mes-pts')"); await pg.wait_for_timeout(60); n = await pg.evaluate("document.getAnimations().filter(a => a.effect.target && a.effect.target.closest && a.effect.target.closest('.w-mes')).length"); ok('galaxia: se forma con una sola animación (antes una por día)', n <= 1, str(n)); await pg.wait_for_timeout(500)
    await pg.click('.w-mes'); await pg.wait_for_timeout(700); ok('galaxia: al tocarla abre tu resumen', (await pg.inner_text('.cab h1')).strip() == 'Resumen' and not errs, str(errs[:2])); await ctx.close()

async def lectura(b, w=412):
    async def hora(h):
        ctx, pg, errs = await nuevo(b, hora=h, viewport={'width': w, 'height': 915}, is_mobile=w < 700, reduced_motion='reduce'); malos, n = [], 0
        async def mide(donde, raiz='#vista', pasos=9):
            nonlocal n
            await pg.evaluate("document.querySelectorAll('.tarjeta').forEach(x => x.style.contentVisibility = 'visible'); scrollTo(0, 0)")
            for _ in range(pasos):
                T = await pg.evaluate(TEXTOS, raiz); R = await pg.evaluate(CONTRASTE, [await foto(pg, OCULTA), T]); n += len(T); malos.extend((donde, h, t['t'], r) for t, r in zip(T, R) if r < (3 if t['grande'] else 4.5))
                if await pg.evaluate("(() => { const y = scrollY; scrollBy(0, innerHeight * .92); return y === scrollY; })()"): break
        await mide('hoy')
        for s in LUGARES: await ve(pg, s, 350); await mide(s)
        if h == '22:00':
            await ve(pg, 'hoy', 300); await pg.click('#acomodar'); await pg.wait_for_timeout(400); await mide('acomodar', '#hoja', 1); await pg.click('.hoja-cerrar'); await pg.wait_for_timeout(500); await pg.click('#ver-anio')
            for i in range(await pg.locator('.an-barras i').count()): await pg.wait_for_timeout(120); await mide(f'año {i + 1}', '#anio', 1); await pg.click('[data-an=sigue]')
        await ctx.close(); return malos, n, errs
    R = await asyncio.gather(*[hora(h) for h in ('07:10', '12:45', '18:50', '22:00')]); malos = [m for r in R for m in r[0]]; ok(f'lectura {w} px: todo el texto se lee sobre lo que tiene atrás (4.5, o 3 si es grande), a cuatro horas', not malos and sum(r[1] for r in R) > 1500 and not any(r[2] for r in R), f'{sum(r[1] for r in R)} textos · {malos[:4]}')
async def lectura_angosta(b): await lectura(b, 360)
async def lectura_ancha(b): await lectura(b, 1280)

async def temas(b):
    ctx, pg, errs = await nuevo(b); T = "s => getComputedStyle(document.querySelector(s)).getPropertyValue('--tono').trim()"; hoy = {k: await pg.evaluate(T, s) for k, s in (('tareas', '.w-tareas'), ('dinero', '.w-dinero-c'), ('gente', '.w-cumple'), ('estudio', '.w-estudio'))}; agenda = await pg.evaluate(T, '.agenda'); sec = {}
    for s in LUGARES:
        await ve(pg, s, 350); sec[s] = await pg.evaluate(T, '.escena ~ .tarjeta:not(.estudio)')
        if s == 'tareas': estudio = await pg.evaluate(T, '.tarjeta.estudio')
    ok('temas: cada sección tiene el mismo color que su panel de Hoy', all(sec[k] == hoy[k] for k in ('tareas', 'dinero', 'gente')) and agenda == hoy['tareas'] and estudio == hoy['estudio'], f'{hoy} {sec}'); ok('temas: y cada una el suyo', len(set(sec.values())) == 8, str(sec)); ok('temas: sin errores', not errs, str(errs[:2])); await ctx.close()

async def espacio(b):
    ctx, pg, errs = await nuevo(b); pide = []; pg.on('request', lambda r: pide.append(r.url)); await pg.reload(); await pg.wait_for_timeout(900); f = await pg.evaluate("[getComputedStyle(document.body, '::before').backgroundImage, getComputedStyle(document.querySelector('.widget')).backgroundImage, getComputedStyle(document.querySelector('#cielo')).backgroundImage].map(s => (s.match(/data:image\\/webp/g) || []).length)")
    ok('espacio: la Vía Láctea va en el fondo, en el cielo y en los paneles, sin bajar nada aparte', f == [1, 1, 1] and not [u for u in pide if 'fuentes/' in u], f'{f} {[u for u in pide if "fuentes" in u][:2]}')
    L = "c => { const [r, g, b] = c.match(/[\\d.]+/g).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; }"; malos = []
    for h in range(0, 24):
        await pg.clock.set_fixed_time(f'{DIA}T{h:02d}:20:00-06:00'); a, z, p = await pg.evaluate("() => { document.dispatchEvent(new Event('visibilitychange')); const L = " + L + ", s = getComputedStyle(document.querySelector('#cielo')); return [L(s.getPropertyValue('--ca')), L(s.getPropertyValue('--cb')), +getComputedStyle(document.querySelector('#cielo'), '::before').opacity]; }")
        if not (a < z and a < .04 and p >= .5): malos.append((h, round(a, 3), round(z, 3), p))
    ok('espacio: a toda hora el cielo es más oscuro arriba que en el horizonte, y hay estrellas también de día', not malos, str(malos[:3])); ok('espacio: la app no tiene orillas negras puras: la barra del navegador va del color del fondo', await pg.evaluate("document.querySelector('meta[name=theme-color]').content") == '#07060f' and await pg.evaluate("getComputedStyle(document.documentElement).backgroundColor") == 'rgb(7, 6, 15)' and not errs, str(errs[:2])); await ctx.close()

async def lugares(b):
    P = [{'id': f'g{i}', 'nombre': x, 'dia': (dt.date.fromisoformat(DIA) + dt.timedelta(days=n)).day, 'mes': (dt.date.fromisoformat(DIA) + dt.timedelta(days=n)).month, 'anio': None, 'relacion': '', 'ideas': ''} for i, (x, n) in enumerate([('Rita', 40), ('Beto', 3), ('Nora', 200), ('Ciro', 12), ('Luz', 90)])]; ctx, pg, errs = await nuevo(b, con(personas=P)); await ve(pg, 'gente')
    r = await pg.evaluate("[...document.querySelectorAll('.escena .globo')].map(g => [g.querySelectorAll('.g4').length, g.classList.contains('sig'), Math.max(...[...g.querySelectorAll('.g2, .g3')].flatMap(p => { const n = p.getTotalLength(); return Array.from({ length: 60 }, (_, i) => { const q = p.getPointAtLength(n * i / 60); return Math.hypot(q.x, q.y); }); })), getComputedStyle(g.querySelector('.g1')).fill])")
    ok('planetas: uno por persona y solo el que sigue trae anillo', len(r) == 5 and [bool(q[0]) for q in r] == [q[1] for q in r] and sum(q[1] for q in r) == 1, str(r)); ok('planetas: las franjas y la sombra no se salen del planeta', all(q[2] <= 17.1 for q in r), str([round(q[2], 2) for q in r])); ok('planetas: el que sigue es rojo y los demás no', all((q[3] == 'rgb(255, 122, 104)') == q[1] for q in r))
    await pg.focus('#lienzo'); await pg.keyboard.press('Home'); await pg.wait_for_timeout(120); ok('planetas: se siguen leyendo uno por uno', (await pg.inner_text('#esc-nota')).startswith('Beto · en 3 días')); await ve(pg, 'dinero'); ok('dinero: el velero solar va en hoy sobre el mar de estrellas', await pg.locator('.escena .velero .v1').count() == 1 and await pg.locator('.escena .brillitos').count() == 1); ok('lugares: sin errores', not errs, str(errs[:2])); await ctx.close()

async def quieto(b):
    ctx, pg, errs = await nuevo(b, reduced_motion='reduce'); v = "document.getAnimations().filter(x => x.playState === 'running' && x.effect.getTiming().duration > 1).length"; r = [await pg.evaluate(v)]; await ve(pg, 'dinero', 60); await ve(pg, 'hoy', 40); r.append(await pg.evaluate(v)); f = await pg.evaluate("getComputedStyle(document.querySelector('.w-mes-pts')).clipPath"); ok('movimiento reducido: la galaxia sale completa y nada se anima', r == [0, 0] and f == 'none', f'{r} {f}'); await ctx.close()
    ctx, pg, errs = await nuevo(b, espera=2600); r = await pg.evaluate("document.getAnimations().filter(x => x.playState === 'running' && x.timeline === document.timeline).map(x => x.animationName)"); ok('en reposo: solo brilla el sol', set(r) <= {'halo', 'vivo'}, str(r)); await ctx.close()

async def ida_y_vuelta(b):
    if not U_V9: return
    ctx, pg, errs = await nuevo(b, espera=700); await ve(pg, 'dinero', 400); await pg.click('#ojo'); await pg.wait_for_timeout(400); d10 = await pg.evaluate("localStorage.getItem('punto-datos')"); await ctx.close(); ctx, pg, e9 = await nuevo(b, d10, url=U_V9); d9 = json.loads(await pg.evaluate('JSON.stringify(PUNTO.datos)')); await ctx.close(); a = json.loads(d10); dif = [k for k in a if k != 't' and a[k] != d9.get(k)]; ok('v9: los datos abren en la versión anterior sin cambiar nada', not dif and not e9 and not errs, str(dif))
    ctx, pg, e10 = await nuevo(b, json.dumps(d9)); r = json.loads(await pg.evaluate('JSON.stringify(PUNTO.datos)')); await ctx.close(); ok('v9: y de regreso también', not [k for k in d9 if k != 't' and d9[k] != r.get(k)] and not e10)

async def main():
    async with async_playwright() as p:
        grupos = [paneles, galaxia, lectura, lectura_angosta, lectura_ancha, temas, espacio, lugares, quieto, ida_y_vuelta]; solo = os.environ.get('SOLO'); b = await p.chromium.launch()
        if solo: grupos = [g for g in grupos if g.__name__ in solo.split(',')]
        turno = asyncio.Semaphore(3)
        async def corre(g):
            async with turno:
                try: await asyncio.wait_for(g(b), 150)
                except Exception as e: ok(f'{g.__name__}: terminó', False, f'{type(e).__name__}: {str(e)[:300]}')
        await asyncio.gather(*[corre(g) for g in grupos]); await b.close()
    mal = [n for n, c in RES if not c]; print(f'\n{len(RES) - len(mal)}/{len(RES)} pruebas pasan'); sys.exit(1 if mal else 0)
asyncio.run(main())
