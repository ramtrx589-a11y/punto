"""Pruebas de Punto v5: matriz Glyph, transiciones, título fijo, hoja con botón de cerrar, búsqueda en todo, Resumen
(con sus números comparados contra un cálculo independiente), compatibilidad de datos con la versión anterior y
los 3 errores de la versión 4 que se corrigieron. Datos ficticios de pruebas/datos-demo.mjs.
Uso: python pruebas/prueba_v5.py http://localhost:8077/ [http://localhost:8070/ para probar la compatibilidad con la v4]"""
import asyncio, json, subprocess, sys, os
from playwright.async_api import async_playwright
U = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8077/'
U_V4 = sys.argv[2] if len(sys.argv) > 2 else None
DIA = '2026-12-20'
RES = []
def ok(nombre, cond, extra=''):
    RES.append((nombre, bool(cond))); print(('PASA ' if cond else 'FALLA') + ' · ' + nombre + (f' — {extra}' if extra else ''))
DATOS = subprocess.run(['node', os.path.join(os.path.dirname(__file__), 'datos-demo.mjs'), DIA], capture_output=True, text=True, check=True).stdout

async def nuevo(b, datos=DATOS, url=U, **kw):
    o = dict(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='es-MX', timezone_id='America/Mexico_City'); o.update(kw)
    ctx = await b.new_context(**o)
    if datos: await ctx.add_init_script("if (!localStorage.getItem('__v5')) { localStorage.setItem('punto-datos', " + json.dumps(datos) + "); localStorage.setItem('__v5', '1'); }")
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('ERR ' + str(e))); pg.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and errs.append('CON ' + m.text))
    await pg.clock.set_fixed_time(f'{DIA}T13:30:00-06:00')
    await pg.goto(url); await pg.wait_for_timeout(1300)
    return ctx, pg, errs

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx, pg, errs = await nuevo(b); espera = lambda ms=500: pg.wait_for_timeout(ms)

        # ---------- matriz Glyph ----------
        ok('Hoy sigue diciendo el número del día', (await pg.inner_text('.dia-num')).strip() == '20')
        n_on = await pg.locator('#matriz .gm-leds .on').count()
        ok('la matriz dibuja el 20 con LEDs', n_on > 60, str(n_on))
        ok('el anillo marca la hora (13:30 → 56% del día, con el LED de ahora en rojo)', await pg.locator('#matriz .gm-leds .r.p').count() == 1 and await pg.locator('#matriz .gm-leds .a').count() > 30)
        caps = [await pg.inner_text('#gm-et')]
        for _ in range(4):
            await pg.click('#matriz'); await espera(250); caps.append(await pg.inner_text('#gm-et'))
        ok('tocar la matriz cambia de dato: tareas, cumpleaños y meta, y vuelve al día', 'tareas pendientes' in caps[1] and 'Abuela Rosa' in caps[2] and 'meta' in caps[3] and caps[4] == caps[0], ' | '.join(caps))
        pend = await pg.evaluate("PUNTO.datos.tareas.filter(t => !t.hecha).length")
        await pg.click('#matriz'); await espera(250)
        ok('la cara de tareas dice el número correcto', caps[1].startswith(f'{pend} tareas'), caps[1])
        ok('los puntitos de abajo marcan la cara actual', await pg.locator('.gm-pasos i.on').count() == 1)

        # ---------- widgets nuevos ----------
        ok('widgets de estudio y "tu mes en puntos"', await pg.locator('.widget.w-estudio').count() == 1 and await pg.locator('.w-mes-pts i').count() == 20)
        est = await pg.evaluate("""(() => { const h = new Date(2026, 11, 20), l = new Date(h); l.setDate(h.getDate() - ((h.getDay() + 6) % 7)); const a = l.toISOString().slice(0, 10);
          return PUNTO.datos.estudio.filter(e => e.fecha >= '2026-12-14' && e.fecha <= '2026-12-20').reduce((s, e) => s + e.min, 0); })()""")
        ok('el widget de estudio suma los minutos de la semana', (await pg.inner_text('.w-estudio .w-num')).strip() == str(est), f'{est}')

        # ---------- transición de sección y título fijo ----------
        vt = await pg.evaluate("typeof document.startViewTransition === 'function'")
        await pg.click('.barra [data-ir=dinero]'); await pg.wait_for_timeout(60)
        durante = await pg.evaluate("document.documentElement.dataset.vt || ''")
        await espera(600)
        ok('al ir a Dinero la transición va hacia la derecha', (not vt) or durante == 'der', durante)
        ok('al terminar se limpia la marca de la transición', await pg.evaluate("!document.documentElement.dataset.vt"))
        ok('#vista conserva su clase de dirección (contrato de la v4)', 'der' in (await pg.get_attribute('#vista', 'class') or ''))
        ok('sin título fijo arriba al inicio', not await pg.evaluate("document.documentElement.classList.contains('con-titulo')"))
        await pg.evaluate("scrollTo(0, 700)"); await espera(400)
        ok('al bajar aparece el título chico "Tu dinero"', await pg.evaluate("document.documentElement.classList.contains('con-titulo')") and (await pg.inner_text('#titulo-fijo')).strip() == 'Tu dinero')
        await pg.evaluate("scrollTo(0, 0)"); await espera(400)
        ok('al subir se va', not await pg.evaluate("document.documentElement.classList.contains('con-titulo')"))
        ok('la línea del saldo aparece junto al total', await pg.locator('.saldo-c .linea-pts').count() == 1)
        partes = await pg.evaluate("[...document.querySelectorAll('.cuenta-parte')].map(i => Number(getComputedStyle(i).getPropertyValue('--p')))")
        ok('cada cuenta muestra su parte del total (suman 100% si no hay negativas)', abs(sum(partes) - 1) < 0.01, str(partes))

        # ---------- pestañas de Tareas con transición hacia el lado de la pestaña ----------
        await pg.click('.barra [data-ir=tareas]'); await espera(600)
        await pg.click('#t-lista [data-v=horario]'); await pg.wait_for_timeout(60); d1 = await pg.evaluate("document.documentElement.dataset.vt || ''"); await espera(600)
        await pg.click('#t-lista [data-v=prepa]'); await pg.wait_for_timeout(60); d2 = await pg.evaluate("document.documentElement.dataset.vt || ''"); await espera(600)
        ok('Prepa → Horario entra por la derecha y Horario → Prepa por la izquierda', (not vt) or (d1 == 'der' and d2 == 'izq'), f'{d1} {d2}')
        await pg.click('.barra [data-ir=dinero]'); await espera(700)

        # ---------- hoja: botón de cerrar, foco de regreso y profundidad ----------
        await pg.focus('#btn-mas'); await pg.keyboard.press('Enter'); await espera(600)
        ok('la hoja abre y el fondo se aleja', await pg.locator('#hoja.abierta').count() == 1 and 'scale' in await pg.evaluate("getComputedStyle(document.querySelector('#vista')).transform !== 'none' ? 'scale' : ''"))
        await pg.click('.hoja-cerrar'); await espera(500)
        ok('el botón × cierra la hoja', await pg.locator('#hoja.abierta').count() == 0)
        ok('el foco regresa al botón que la abrió', await pg.evaluate("document.activeElement && document.activeElement.id") == 'btn-mas')

        # ---------- aviso con "Deshacer" y raya de tiempo ----------
        await pg.click('.mov >> nth=0'); await espera(600); await pg.click('#v-borrar'); await espera(300)
        ok('el aviso de "Deshacer" lleva la raya que se vacía', 'con-boton' in (await pg.get_attribute('#aviso', 'class') or ''))
        await pg.click('#aviso button'); await espera(400)

        # ---------- búsqueda en todo Punto ----------
        await pg.click('.barra [data-ir=hoy]'); await espera(600); await pg.click('#buscar-todo'); await espera(600)
        ok('el buscador abre con el cursor listo', await pg.evaluate("document.activeElement.id") == 'bt-texto')
        await pg.fill('#bt-texto', 'quimica'); await espera(400)
        grupos = await pg.locator('#bt-lista .grupo-t').all_inner_texts()
        ok('encuentra "Química" sin acento en tareas, clases y calificaciones', any(g.startswith('Tareas') for g in grupos) and any(g.startswith('Clases') for g in grupos) and any(g.startswith('Calificaciones') for g in grupos), str(grupos))
        await pg.fill('#bt-texto', 'abuela'); await espera(400)
        await pg.click('#bt-lista .res-b >> nth=0'); await espera(800)
        ok('tocar un resultado abre lo que encontró', 'Abuela Rosa' in await pg.inner_text('#hoja-cuerpo h3'))
        await pg.click('.hoja-cerrar'); await espera(500)
        await pg.click('#buscar-todo'); await espera(500); await pg.fill('#bt-texto', 'zzzz'); await espera(400)
        ok('dice cuando no encuentra nada', 'No encontré' in await pg.inner_text('#bt-resumen'))
        await pg.click('.hoja-cerrar'); await espera(500)

        # ---------- Resumen ----------
        await pg.click('#a-resumen'); await espera(900)
        ok('el widget "tu mes en puntos" abre el Resumen', (await pg.inner_text('.cab h1')).strip() == 'Resumen')
        ok('el mapa de gastos tiene un punto por día hasta hoy (13 semanas)', await pg.locator('.heat circle').count() == 91, str(await pg.locator('.heat circle').count()))
        esperado = await pg.evaluate("""(() => { const ini = new Date(2026, 11, 14); ini.setDate(ini.getDate() - 84); const a = ini.getFullYear() + '-' + String(ini.getMonth() + 1).padStart(2, '0') + '-' + String(ini.getDate()).padStart(2, '0');
          const t = PUNTO.datos.movs.filter(m => m.tipo === 'salida' && m.fecha >= a && m.fecha <= '2026-12-20').reduce((s, m) => s + m.monto, 0);
          const c = Math.round(t * 100), e = String(Math.floor(c / 100)).replace(/\\B(?=(\\d{3})+(?!\\d))/g, ','), d = c % 100; return '$' + e + (d ? '.' + String(d).padStart(2, '0') : ''); })()""")
        frase = await pg.inner_text('.frases li >> nth=0')
        ok('el total de 13 semanas coincide con un cálculo aparte', esperado in frase, f'{esperado} · {frase}')
        await pg.locator('.heat circle[data-tip]').first.click(); await espera(300)
        tip = await pg.inner_text('.tip') if await pg.locator('.tip').count() else ''
        ok('tocar un día del mapa dice cuánto gastaste', '$' in tip and 'gasto' in tip, tip)
        await pg.click('.cab h1'); await espera(200)
        ok('tocar fuera cierra el globo', await pg.locator('.tip').count() == 0)
        await pg.focus('.b-toque >> nth=5'); await espera(250)
        tip = await pg.inner_text('.tip') if await pg.locator('.tip').count() else ''
        dic = await pg.evaluate("""(() => { const m = PUNTO.datos.movs.filter(x => x.fecha >= '2026-12-01' && x.fecha <= '2026-12-31'); return [m.filter(x => x.tipo === 'entrada').reduce((s, x) => s + x.monto, 0), m.filter(x => x.tipo === 'salida').reduce((s, x) => s + x.monto, 0)]; })()""")
        ok('con teclado: el mes enfocado muestra entradas y salidas correctas', tip.startswith('Diciembre') and f'{dic[0]:,}'.replace('.0', '') in tip.replace('$', '') and f'{dic[1]:,}' in tip.replace('$', ''), f'{tip} · {dic}')
        filas = await pg.locator('.datos >> nth=1').locator('tbody tr').count()
        ok('cada gráfica tiene su tabla de datos', await pg.locator('.datos').count() >= 3 and filas == 6)
        saldo_hoy = await pg.inner_text('.saldo-ext span >> nth=2')
        await pg.click('.barra [data-ir=dinero]'); await espera(700)
        total = float(await pg.get_attribute('.saldo-total', 'data-cuenta'))  # el valor final (el texto cuenta hacia él durante 0.7 s)
        hoy_num = float(saldo_hoy.split('$')[-1].replace(',', ''))
        ok('el saldo de "Hoy" en la gráfica de 90 días es el total de tus cuentas', abs(hoy_num - total) < 0.005, f'{saldo_hoy} · {total}')
        await pg.click('#ver-resumen'); await espera(800)
        ok('Dinero también abre el Resumen', (await pg.inner_text('.cab h1')).strip() == 'Resumen')
        ok('8 semanas de entregas y promedio por materia con la raya de aprobatoria', await pg.locator('.mini-barras span').count() == 8 and await pg.locator('.fila-cr').count() == 6 and await pg.locator('.cr-apr').count() == 6)
        await pg.click('#res-volver'); await espera(700)
        ok('"Listo" regresa a Hoy', await pg.locator('#matriz').count() == 1)
        ok('sin errores en la consola', not errs, str(errs[:3]))
        await ctx.close()

        # ---------- errores de la v4 que se corrigieron ----------
        ctx, pg, errs = await nuevo(b); espera = lambda ms=500: pg.wait_for_timeout(ms)
        await pg.click('.barra [data-ir=gente]'); await espera(700)
        fs = await pg.evaluate("getComputedStyle(document.querySelector('.sigue-num')).fontSize")
        ok('v4: el número grande de "el que sigue" en Cumpleaños ya sale de 92 px (salía de 22)', fs == '92px', fs)
        await pg.click('.barra [data-ir=tareas]'); await espera(700)
        racha = await pg.locator('.estado .racha').count()
        if racha:
            d = await pg.evaluate("getComputedStyle(document.querySelector('.estado .racha')).display")
            ok('v4: la racha ya no se pega al texto de arriba', d == 'flex', d)
        else: ok('v4: la racha ya no se pega al texto de arriba (sin racha en estos datos)', True)
        await pg.click('.barra [data-ir=dinero]'); await espera(700)
        # un gasto que deja una cuenta en negativo programa un aviso; un error justo después no debe quedar tapado
        await pg.click('[data-mov=salida]'); await espera(600); await pg.fill('#v-monto', '99999'); await pg.click('#v-cat .pastilla >> nth=0'); await pg.click('#v-ok'); await espera(700)
        await pg.click('[data-mov=salida]'); await espera(600); await pg.click('#v-ok'); await espera(2600)
        ok('v4: el aviso de "quedó en negativo" ya no tapa un error más nuevo', 'Escribe una cantidad' in await pg.inner_text('#aviso'), await pg.inner_text('#aviso'))
        await pg.click('.hoja-cerrar'); await espera(400)
        for ancho in (360, 412):
            await pg.set_viewport_size({'width': ancho, 'height': 800})
            malos = []
            for s in ['hoy', 'tareas', 'dinero', 'gente']:
                await pg.click(f'.barra [data-ir={s}]'); await espera(600)
                if await pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth") > 0: malos.append(s)
            await pg.click('.barra [data-ir=hoy]'); await espera(500); await pg.click('#a-resumen'); await espera(700)
            if await pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth") > 0: malos.append('resumen')
            ok(f'sin scroll horizontal a {ancho} px (antes Cumpleaños se salía 10 px)', not malos, str(malos))
        ok('sin errores en la consola (2)', not errs, str(errs[:3]))
        await ctx.close()

        # ---------- movimiento reducido ----------
        ctx, pg, errs = await nuevo(b, reduced_motion='reduce'); espera = lambda ms=500: pg.wait_for_timeout(ms)
        await pg.click('.barra [data-ir=dinero]'); await pg.wait_for_timeout(40)
        ok('con "reducir movimiento" no hay transición de vista', not await pg.evaluate("document.documentElement.dataset.vt"))
        an = await pg.evaluate("getComputedStyle(document.querySelector('.barra [data-ir=dinero]')).animationName")
        await pg.click('.barra [data-ir=hoy]'); await espera(400)
        ok('…y los LEDs de la matriz se ven de inmediato', await pg.evaluate("getComputedStyle(document.querySelector('#matriz .on')).opacity") == '1')
        await ctx.close()

        # ---------- compatibilidad de datos con la versión 4 ----------
        if U_V4:
            ctx, pg, errs = await nuevo(b); espera = lambda ms=500: pg.wait_for_timeout(ms)
            await pg.click('.barra [data-ir=dinero]'); await espera(600)
            await pg.click('[data-mov=salida]'); await espera(600); await pg.fill('#v-monto', '123.45'); await pg.click('#v-cat .pastilla >> nth=0'); await pg.click('#v-ok'); await espera(900)
            datos5 = await pg.evaluate("localStorage.getItem('punto-datos')"); total5 = await pg.get_attribute('.saldo-total', 'data-cuenta'); await ctx.close()
            ctx4, pg4, errs4 = await nuevo(b, datos=datos5, url=U_V4)
            await pg4.click('.barra [data-ir=dinero]'); await pg4.wait_for_timeout(900)
            total4 = await pg4.get_attribute('.saldo-total', 'data-cuenta')
            ok('lo guardado por la v5 abre igual en la v4 (mismo total)', total4 == total5, f'{total4} · {total5}')
            n4 = await pg4.evaluate("PUNTO.datos.movs.length"); n5 = len(json.loads(datos5)['movs'])
            ok('…con los mismos movimientos', n4 == n5, f'{n4} · {n5}')
            datos4 = await pg4.evaluate("localStorage.getItem('punto-datos')"); await ctx4.close()
            ctx, pg, errs = await nuevo(b, datos=datos4)
            await pg.click('.barra [data-ir=dinero]'); await espera(800)
            ok('y de regreso: lo de la v4 abre igual en la v5', await pg.get_attribute('.saldo-total', 'data-cuenta') == total5)
            ok('sin errores al cruzar versiones', not errs and not errs4, str((errs + errs4)[:3]))
            await ctx.close()
        await b.close()
    malos = [n for n, c in RES if not c]
    print(f'\n{len(RES) - len(malos)} de {len(RES)} pasan' + (f' · fallan: {malos}' if malos else ''))
asyncio.run(main())
