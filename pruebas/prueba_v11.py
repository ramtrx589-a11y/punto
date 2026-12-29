"""Pruebas de Punto v11: el espacio en su versión mínima. La interfaz es negra, blanca y gris, con un solo color: el rojo. Datos y nombres ficticios.
Desde la versión 12 el cielo trae la Tierra a color: aquí se tapa para revisar que el color no se salga de ahí.
El color y el contraste se miden en los pixeles que de verdad se pintan; la galaxia del mes se compara contra un cálculo hecho aquí, aparte de la app.
Uso: python pruebas/prueba_v11.py http://localhost:8077/ [http://localhost:8063/ con la versión 9, para probar que los datos abren en las dos]
     SOLO=paneles,un_color python pruebas/prueba_v11.py …   corre solo esos grupos
     TIERRA=1 python pruebas/prueba_v11.py …   prende el planeta aunque no haya tarjeta de video (para medir la lectura encima de él)"""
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
    await ctx.add_init_script("if (!localStorage.getItem('__v11')) { localStorage.setItem('punto-datos', " + json.dumps(t) + "); localStorage.setItem('__v11', '1'); }")
    if os.environ.get('TIERRA'): await ctx.add_init_script("{ const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return g.call(this, t, o && { ...o, failIfMajorPerformanceCaveat: false }); }; }")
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
# pixeles con color de verdad (ni gris ni casi negro), por tono; y qué tanto de la pantalla es negro
TONOS = "async png => { " + LIENZO + """ const d = x.getImageData(0, 0, b.width, b.height).data, h = {}; let negro = 0, n = 0; for (let i = 0; i < d.length; i += 4) { const [r, g, z] = [d[i], d[i + 1], d[i + 2]], M = Math.max(r, g, z), m = Math.min(r, g, z); n++; if (M < 26) negro++; if (M < 46 || (M - m) / M < .28) continue;
  let t = M === r ? 60 * ((g - z) / (M - m)) : M === g ? 60 * (2 + (z - r) / (M - m)) : 60 * (4 + (r - g) / (M - m)); t = Math.round(((t + 360) % 360) / 15) * 15 % 360; h[t] = (h[t] || 0) + 1; } return [h, negro / n]; }"""

CUADROS = ['w-tareas', 'w-cumple', 'w-dinero-c', 'w-meta', 'w-estudio', 'w-mes']
# qué parte de cada texto tiene pintado encima algo del dibujo: se compara la misma pantalla con y sin dibujos, con las letras ocultas
CHOCA = "async ([con, sin, T]) => { const lee = async png => { " + LIENZO + " return x.getImageData(0, 0, b.width, b.height); }, A = await lee(con), B = await lee(sin); return T.map(t => { const [l, a, w, h] = t.r.map(v => Math.round(v * 1.5)); let n = 0, k = 0; for (let y = a; y < a + h; y++) for (let x = l; x < l + w; x++) { const i = (y * A.width + x) * 4; n++; k += Math.abs(A.data[i] - B.data[i]) > 34; } return [t.t, +(k / n).toFixed(4)]; }).filter(q => q[1] > .004); }"
async def paneles(b):
    async def lee(w, semana):
        # con y sin estudio esta semana: el pulso cambia de altura. Y con un cumpleaños de tres cifras, que ocupa más
        extra = dict(estudio=[{'id': f'e{i}', 'fecha': str(dt.date.fromisoformat(DIA) - dt.timedelta(days=i)), 'min': 400 - 150 * i, 'materia': None} for i in range(2)], personas=[{'id': 'p1', 'nombre': 'Rita', 'dia': 5, 'mes': 6, 'anio': None, 'relacion': '', 'ideas': ''}]) if semana else {}
        ctx, pg, errs = await nuevo(b, con(**extra), hora='12:45', viewport={'width': w, 'height': 1500}, is_mobile=w < 700, reduced_motion='reduce'); r = await pg.evaluate("""c => c.map(k => { const w = document.querySelector('.' + k); return { fondo: getComputedStyle(w).backgroundImage, dibujos: w.querySelectorAll('.w-lugar, .w-mes-pts, .anillo').length }; })""", CUADROS)
        T = await pg.evaluate(TEXTOS, '.widgets'); choca = await pg.evaluate(CHOCA, [await foto(pg, OCULTA), await foto(pg, OCULTA + ' .w-lugar, .w-mes-pts { visibility: hidden !important; }'), T]); await ctx.close(); return w, semana, r, len(T), choca, errs
    for w, semana, r, n, choca, errs in await asyncio.gather(*[lee(w, s) for w in (360, 412, 1280) for s in (False, True)]):
        q = f'paneles {w} px{" con números largos" if semana else ""}'; ok(f'{q}: los seis tienen el mismo fondo negro y un solo dibujo', len(r) == 6 and len({x['fondo'] for x in r}) == 1 and '11, 11, 13' in r[0]['fondo'] and [x['dibujos'] for x in r] == [1] * 6 and not errs, f"{[x['dibujos'] for x in r]} {errs[:2]}")
        ok(f'{q}: ningún dibujo queda atrás de un texto', n > 14 and not choca, f'{n} textos · {choca}')

async def arte(b):
    fuera = []; ctx, pg, errs = await nuevo(b, hora='12:45', espera=200, reduced_motion='reduce'); pg.on('request', lambda r: None if r.url.startswith((U, 'data:', 'blob:')) else fuera.append(r.url)); await pg.reload(); await pg.wait_for_timeout(900)
    t = await pg.evaluate("Promise.all([...[...document.querySelectorAll('.arte image')].map(i => [i.id, i.getAttribute('href')]), ['suelo', getComputedStyle(document.querySelector('.suelo')).backgroundImage.match(/data:[^\"')]+/)[0]], ['galaxia', getComputedStyle(document.querySelector('.w-mes-pts')).backgroundImage.match(/data:[^\"')]+/)[0]]].map(async ([n, u]) => { const i = new Image(); i.src = u; return i.decode().then(() => [n, i.naturalWidth], () => [n, 0]); }))"); ok('arte: las seis imágenes van adentro de la app y abren', len(t) == 6 and all(q[1] > 140 for q in t) and not fuera and not errs, f'{t} {fuera[:2]}')
    # si una imagen no se pintara, en su lugar quedaría un hueco liso
    VARIA = "async ([png, r]) => { " + LIENZO + " const [l, a, w, h] = r.map(v => Math.round(v * 1.5)), d = x.getImageData(l, a, w, h).data, v = []; for (let i = 0; i < d.length; i += 4) v.push(Math.max(d[i], d[i + 1], d[i + 2])); const m = v.reduce((p, q) => p + q) / v.length; return [Math.round(m), Math.round(Math.sqrt(v.reduce((p, q) => p + (q - m) ** 2, 0) / v.length))]; }"
    centro = "s => { const r = document.querySelector(s).getBoundingClientRect(), q = r.width * .3; return [r.left + r.width / 2 - q, r.top + r.height / 2 - q, q * 2, q * 2]; }"; r = {}
    for h, s in (('12:45', '.sol .astro'), ('22:00', '.luna .astro')): await pg.clock.set_fixed_time(f'{DIA}T{h}:00-06:00'); await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(150); r[s[1:5].strip()] = await pg.evaluate(VARIA, [await foto(pg, QUIETO), await pg.evaluate(centro, '#cielo ' + s)])
    ok('arte: el sol es un disco blanco y la luna se pinta con su relieve', r['sol'][0] > 250 and r['sol'][1] < 3 and r['luna'][0] > 60 and r['luna'][1] > 14, str(r)); await ctx.close()

# el cielo es el único lugar con color: se tapa y lo demás tiene que seguir en negro, blanco, gris y rojo
SIN_CIELO = QUIETO + ' .suelo, .esc-astro, .lejana, .o-luna, .lunita, .an-fondo, .cielo-estrellas, .anio-abre > svg, canvas.an-img { visibility: hidden !important; } .cielo, .escena { background: #000 !important; }'
async def un_color(b):
    async def hora(h):
        ctx, pg, errs = await nuevo(b, hora=h, reduced_motion='reduce'); R = {}
        async def mira(n, pasos=6):
            await pg.evaluate("scrollTo(0, 0)")
            for i in range(pasos):
                R[f'{n} {i}'] = await pg.evaluate(TONOS, await foto(pg, SIN_CIELO))
                if n == 'hoy' and not i: R['cielo'] = (0, (await pg.evaluate(TONOS, await foto(pg, QUIETO)))[1])
                if await pg.evaluate("(() => { const y = scrollY; scrollBy(0, innerHeight * .9); return y === scrollY; })()"): break
        await mira('hoy')
        for s in LUGARES: await ve(pg, s, 350); await mira(s, 3)
        await ve(pg, 'hoy', 300); await pg.click('#ver-anio')
        for i in range(await pg.locator('.an-barras i').count()): await pg.wait_for_timeout(120); await mira(f'año {i + 1}', 1); await pg.click('[data-an=sigue]')
        await ctx.close(); return h, R, errs
    # hasta 60 pixeles por pantalla son la orilla suavizada de un punto rojo sobre gris
    T = await asyncio.gather(*[hora(h) for h in ('06:20', '12:45', '19:10', '22:00')]); malos = [(h, k, t, n) for h, R, _ in T for k, (H, _) in R.items() if H for t, n in H.items() if 15 < int(t) < 345 and n > 60]; rojos = sum(n for _, R, _ in T for H, _ in R.values() if H for t, n in H.items() if int(t) <= 15 or int(t) >= 345)
    ok('un color: fuera del cielo, en todas las pantallas y a cuatro horas, lo único con color es rojo', not malos and rojos > 3000 and not any(e for *_, e in T), f'{sum(len(R) for _, R, _ in T)} pantallas, {rojos} pixeles rojos · otros: {malos[:6]}')
    hoy = [R['cielo'][1] for _, R, _ in T]; ok('un color: en Hoy, con todo y planeta, más de dos terceras partes de la pantalla son negro', min(hoy) > .66, str([round(v, 2) for v in hoy]))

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

async def espacio(b):
    ctx, pg, errs = await nuevo(b); malos, luz = [], {}
    for q in range(0, 96):
        await pg.clock.set_fixed_time(f'{DIA}T{q // 4:02d}:{q % 4 * 15:02d}:00-06:00'); a, z, h = await pg.evaluate("() => { document.dispatchEvent(new Event('visibilitychange')); const s = getComputedStyle(document.querySelector('#cielo')); return ['--ca', '--cb', '--halo'].map(n => s.getPropertyValue(n).match(/[\\d.]+/g).map(Number)); }"); luz[q] = h
        if max(z) > 60 or max(a) > max(z) or max(max(c) - min(c) for c in (a, z)) > 8: malos.append((q / 4, a, z))
    ok('espacio: a toda hora el cielo es casi negro, sin color y más oscuro arriba', not malos, str(malos[:3])); rojo = [q / 4 for q in luz if luz[q][0] - luz[q][1] > 90]; ok('espacio: el horizonte solo se pone naranja cuando el sol sale o se mete', rojo and all(5 <= h <= 7 or 18.5 <= h <= 20.5 for h in rojo) and any(h < 12 for h in rojo) and any(h > 12 for h in rojo), str(rojo))
    ok('espacio: de noche casi no hay luz y de día sí', luz[92][3] < .1 < luz[51][3], f'{luz[92]} {luz[51]}')
    # la superficie de la luna, medida en pixeles: brillo y color de la orilla izquierda y de la derecha (la Tierra se mide en prueba_v12.py)
    uno = await pg.locator('#cielo .suelo').count(); await ve(pg, 'personal'); await pg.evaluate('scrollTo(0, 0)'); await pg.add_style_tag(content='.esc-dib, .escena::after, .esc-astro { visibility: hidden !important; } .lomas, .esc-lugar { animation: none !important; }')
    LADOS = "async png => { " + LIENZO + " const r = document.querySelector('.escena .lunar').getBoundingClientRect(), y = Math.round((r.top + r.height * .14) * 1.5), h = Math.round(r.height * .22 * 1.5), w = Math.round(b.width * .3); return [0, b.width - w].map(l => { const d = x.getImageData(l, y, w, h).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k]; return s.map(v => +(v / (d.length / 4)).toFixed(1)); }); }"; L = {}
    for h in ('06:10', '08:00', '12:45', '17:10', '19:20', '22:00'): await pg.clock.set_fixed_time(f'{DIA}T{h}:00-06:00'); await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(120); L[h] = await pg.evaluate(LADOS, await foto(pg, QUIETO + ' .portada-txt { visibility: hidden; }'))
    g = {h: [sum(c) / 3 for c in q] for h, q in L.items()}; ok('espacio: la luz le pega a la superficie del lado donde está el sol', g['08:00'][0] > 1.6 * g['08:00'][1] and g['17:10'][1] > 1.6 * g['17:10'][0] and abs(g['12:45'][0] - g['12:45'][1]) < .45 * max(g['12:45']), str({h: [round(v) for v in q] for h, q in g.items()}))
    ok('espacio: al salir y al meterse el sol la superficie se pone tibia, y a mediodía no', L['06:10'][0][0] > 1.2 * L['06:10'][0][1] and L['19:20'][1][0] > 1.2 * L['19:20'][1][1] and all(abs(c[0] - c[1]) < 3 for h in ('12:45', '22:00') for c in L[h]), str({h: L[h] for h in ('06:10', '19:20', '12:45')})); ok('espacio: Hoy tiene un solo planeta y no hay errores', uno == 1 and not errs, str(errs[:2])); await ctx.close()

async def lugares(b):
    P = [{'id': f'g{i}', 'nombre': x, 'dia': (dt.date.fromisoformat(DIA) + dt.timedelta(days=n)).day, 'mes': (dt.date.fromisoformat(DIA) + dt.timedelta(days=n)).month, 'anio': None, 'relacion': '', 'ideas': ''} for i, (x, n) in enumerate([('Rita', 40), ('Beto', 3), ('Nora', 200), ('Ciro', 12), ('Luz', 90)])]; ctx, pg, errs = await nuevo(b, con(personas=P)); await ve(pg, 'gente')
    r = await pg.evaluate("[...document.querySelectorAll('.escena .globo')].map(g => [!!g.querySelector('use[href=\"#a-anillos\"]'), g.classList.contains('sig')])"); ok('planetas: uno por persona; solo el que sigue es rojo y trae anillos', len(r) == 5 and all(q[0] == q[1] for q in r) and sum(q[1] for q in r) == 1, str(r))
    await pg.focus('#lienzo'); await pg.keyboard.press('Home'); await pg.wait_for_timeout(120); ok('planetas: se siguen leyendo uno por uno', (await pg.inner_text('#esc-nota')).startswith('Beto · en 3 días')); await ve(pg, 'dinero'); v = await pg.evaluate("(() => { const c = document.querySelector('.escena .casco').getBoundingClientRect(), o = document.querySelector('.escena .ola'), L = o.getTotalLength(), m = o.getScreenCTM(); let y = 0; for (let i = 0; i <= 3000; i++) { const p = o.getPointAtLength(L * i / 3000); if (p.x >= 364) { y = p.y * m.d + m.f; break; } } return [c.top + c.height / 2 - y, getComputedStyle(document.querySelector('.escena .casco')).fill]; })()"); ok('dinero: el punto rojo va en hoy, sobre la línea de tu saldo', abs(v[0]) < 1.5 and v[1] == 'rgb(226, 35, 43)', str(v))
    n = {}
    for s in LUGARES: await ve(pg, s, 300); n[s] = await pg.evaluate("[...document.querySelectorAll('.escena .suelo')].map(e => e.classList.contains('lunar') ? 'luna' : 'tierra').join()")
    ok('lugares: lo que está en el cielo se ve desde la órbita y lo que se construye está en la luna (en Dinero, el horizonte es tu saldo)', n == {**dict.fromkeys(LUGARES, 'tierra'), 'personal': 'luna', 'calif': 'luna', 'resumen': 'luna', 'dinero': ''}, str(n)); ok('lugares: sin errores', not errs, str(errs[:2])); await ctx.close()

async def quieto(b):
    ctx, pg, errs = await nuevo(b, reduced_motion='reduce'); v = "document.getAnimations().filter(x => x.playState === 'running' && x.effect.getTiming().duration > 1).length"; r = [await pg.evaluate(v)]; await ve(pg, 'dinero', 60); await ve(pg, 'hoy', 40); r.append(await pg.evaluate(v)); f = await pg.evaluate("getComputedStyle(document.querySelector('.w-mes-pts')).clipPath"); ok('movimiento reducido: la galaxia sale completa y nada se anima', r == [0, 0] and f == 'none', f'{r} {f}'); await ctx.close()
    ctx, pg, errs = await nuevo(b, espera=2600); r = await pg.evaluate("document.getAnimations().filter(x => x.playState === 'running' && x.timeline === document.timeline).map(x => x.animationName)"); ok('en reposo: solo brilla el sol y titilan las estrellas', set(r) <= {'halo', 'vivo', 'titila', 'fugaz'}, str(r))
    # una imagen en una variable de CSS se vuelve a leer en cada cuadro al deslizar por el cielo: bajaba de 120 a 50 cuadros por segundo
    v = await pg.evaluate("[...document.querySelectorAll('style')].flatMap(s => [...s.textContent.matchAll(/(--[\\w-]+):[^;}]{0,200}data:image/g)].map(m => m[1]))"); ok('fluidez: ninguna imagen va adentro de una variable de CSS', v == [], str(v)); await ctx.close()

async def ida_y_vuelta(b):
    if not U_V9: return
    ctx, pg, errs = await nuevo(b, espera=700); await ve(pg, 'dinero', 400); await pg.click('#ojo'); await pg.wait_for_timeout(400); d11 = await pg.evaluate("localStorage.getItem('punto-datos')"); await ctx.close(); ctx, pg, e9 = await nuevo(b, d11, url=U_V9); d9 = json.loads(await pg.evaluate('JSON.stringify(PUNTO.datos)')); await ctx.close(); a = json.loads(d11); dif = [k for k in a if k != 't' and a[k] != d9.get(k)]; ok('v9: los datos abren en la versión anterior sin cambiar nada', not dif and not e9 and not errs, str(dif))
    ctx, pg, e11 = await nuevo(b, json.dumps(d9)); r = json.loads(await pg.evaluate('JSON.stringify(PUNTO.datos)')); await ctx.close(); ok('v9: y de regreso también', not [k for k in d9 if k != 't' and d9[k] != r.get(k)] and not e11)

async def main():
    async with async_playwright() as p:
        grupos = [paneles, arte, un_color, galaxia, lectura, lectura_angosta, lectura_ancha, espacio, lugares, quieto, ida_y_vuelta]; solo = os.environ.get('SOLO'); b = await p.chromium.launch(args=['--disable-lcd-text'])  # sin orillas de colores en las letras
        if solo: grupos = [g for g in grupos if g.__name__ in solo.split(',')]
        turno = asyncio.Semaphore(3)
        async def corre(g):
            async with turno:
                try: await asyncio.wait_for(g(b), 150)
                except Exception as e: ok(f'{g.__name__}: terminó', False, f'{type(e).__name__}: {str(e)[:300]}')
        await asyncio.gather(*[corre(g) for g in grupos]); await b.close()
    mal = [n for n, c in RES if not c]; print(f'\n{len(RES) - len(mal)}/{len(RES)} pruebas pasan'); sys.exit(1 if mal else 0)
asyncio.run(main())
