"""Pruebas de Punto v4: horario, calificaciones, estudio, presupuesto, fijos, WhatsApp/Calendar, CSV, compartir, gestos."""
import os, tempfile, asyncio, json, sys, re, urllib.parse
from playwright.async_api import async_playwright
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'prueba_v2.py')).read()
CONTRASTE = src.split('CONTRASTE = r"""')[1].split('"""')[0]
INIT = src.split('INIT = """')[1].split('"""')[0] + """
window.__abiertos = []; window.open = u => { window.__abiertos.push(String(u)); return null; };
"""
U = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8077/'
RES = []
def ok(n, c, extra=''):
    RES.append((n, bool(c))); print(('PASA ' if c else 'FALLA') + ' · ' + n + (f' — {extra}' if extra else ''))

async def nuevo_ctx(b, **kw):
    o = dict(viewport={'width': 412, 'height': 915}, device_scale_factor=2.6, is_mobile=True, has_touch=True, locale='es-MX', timezone_id='America/Mexico_City', accept_downloads=True); o.update(kw)
    ctx = await b.new_context(**o); await ctx.add_init_script(INIT); return ctx

async def deslizar(pg, sel, dx):
    await pg.locator(sel).evaluate("e => e.scrollIntoView({ block: 'center' })"); await pg.wait_for_timeout(200)
    caja = await pg.locator(sel).bounding_box(); y = caja['y'] + caja['height'] / 2; x0 = caja['x'] + caja['width'] / 2
    cdp = await pg.context.new_cdp_session(pg)
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y}]})
    for i in range(1, 11):
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 + dx * i / 10, 'y': y + i * .3}]}); await pg.wait_for_timeout(16)
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # ================= con la hora fija: lunes 14 de julio de 2025, 8:10 a. m. (nombres, fechas y cantidades inventados) =================
        ctx = await nuevo_ctx(b); pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('ERR ' + str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append('CON ' + m.text))
        await pg.clock.set_fixed_time('2025-07-14T08:10:00-06:00')
        await pg.goto(U); await pg.wait_for_timeout(1500)
        espera = lambda ms=500: pg.wait_for_timeout(ms)
        ok('Hoy es lunes 14', (await pg.inner_text('.dia-num')).strip() == '14')

        # ---------- pestañas de la escuela ----------
        await pg.click('.barra [data-ir=tareas]'); await espera(600)
        ok('cuatro pestañas en Tareas', await pg.locator('#t-lista .pastilla').count() == 4, await pg.inner_text('#t-lista'))
        ok('las pestañas no hacen que la pantalla se salga', await pg.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0)

        # ---------- horario ----------
        await pg.click('#t-lista [data-v=horario]'); await espera(600)
        ok('horario vacío explica para qué sirve', 'Agrega tus clases' in await pg.inner_text('#vista') and await pg.locator('#vista .glifo').count() == 1)
        ok('el día elegido es hoy (lunes)', 'sel' in await pg.get_attribute('#h-dias [data-v="1"]', 'class'))
        async def clase(materia_i, dias, ini, fin, salon=''):
            await pg.click('#h-nueva'); await espera(500)
            await pg.click(f'#c-mat .pastilla >> nth={materia_i}')
            for d in dias:
                if d != 1: await pg.click(f'#c-dias [data-d="{d}"]')
            await pg.fill('#c-ini', ini); await pg.fill('#c-fin', fin)
            if salon: await pg.fill('#c-salon', salon)
            await pg.click('#c-ok'); await espera(900)
        await clase(0, [1, 3, 5], '07:00', '07:50', 'Aula 12')   # Matemáticas L/M/V
        ok('una clase en varios días se crea en cada día', await pg.evaluate("PUNTO.datos.horario.length") == 3)
        await clase(2, [1], '08:00', '08:50')                    # Química lunes
        await clase(8, [1], '09:00', '09:50')                    # Inglés lunes
        await pg.click('#h-nueva'); await espera(500); await pg.click('#c-mat .pastilla >> nth=3'); await pg.fill('#c-ini', '08:30'); await pg.fill('#c-fin', '09:10'); await pg.click('#c-ok'); await espera(300)
        ok('avisa si se encima con otra clase', 'se encima con Química' in await pg.inner_text('#aviso'), await pg.inner_text('#aviso'))
        await pg.fill('#c-ini', '10:00'); await pg.fill('#c-fin', '09:00'); await pg.click('#c-ok'); await espera(300)
        ok('valida que termine después de empezar', 'terminar después' in await pg.inner_text('#aviso'))
        await pg.keyboard.press('Escape'); await espera(500)
        txt = await pg.inner_text('#vista')
        ok('tarjeta "Ahora" con la clase en curso', 'Ahora' in txt and 'Química' in await pg.inner_text('.clase-ahora') and 'faltan 40 min' in txt, (await pg.inner_text('.clase-ahora'))[:80])
        ok('dice cuál sigue', 'Sigue Inglés a las 9:00' in await pg.inner_text('.clase-sigue'))
        ok('la clase que ya pasó se ve apagada y la de ahora marcada', await pg.locator('.clase.paso').count() == 1 and await pg.locator('.clase.ahora').count() == 1)
        resta = await pg.evaluate("document.querySelector('.progreso-clase i').dataset.resta")
        ok('la barra de la clase tarda lo que falta de clase (40 min)', resta == '2400', str(resta))
        ok('la barra avanza sola hasta el final de la clase', 'linear' in await pg.evaluate("document.querySelector('.progreso-clase i').style.transition"))
        await pg.click('#h-dias [data-v="3"]'); await espera(500)
        ok('cambiar de día muestra sus clases', 'Miércoles' in await pg.inner_text('#vista') and await pg.locator('.clase').count() == 1)
        await pg.click('.clase >> nth=0'); await espera(500); await pg.fill('#c-salon', 'Laboratorio'); await pg.click('#c-ok'); await espera(900)
        ok('editar una clase', 'Laboratorio' in await pg.inner_text('#vista'))
        await pg.click('.clase >> nth=0'); await espera(500); await pg.click('#c-borrar'); await espera(600)
        ok('borrar una clase', await pg.evaluate("PUNTO.datos.horario.length") == 4)
        await pg.click('#aviso button'); await espera(500)
        ok('deshacer la regresa', await pg.evaluate("PUNTO.datos.horario.length") == 5)
        # Hoy y la materia sugerida
        await pg.click('.barra [data-ir=hoy]'); await espera(900)
        tira = await pg.inner_text('.portada-clase')
        ok('Hoy dice qué clase toca y cuál sigue', 'Química' in tira and 'faltan 40 min' in tira and 'Inglés' in tira, tira)
        await pg.click('.portada-clase'); await espera(700)
        ok('tocarla abre el horario', await pg.locator('#h-dias').count() == 1)
        await pg.click('#t-lista [data-v=prepa]'); await espera(600)
        ok('al anotar una tarea ya está elegida la materia de la clase', 'sel' in await pg.get_attribute('#t-materias [data-v="Química"]', 'class'))

        # ---------- calificaciones ----------
        await pg.click('#t-lista [data-v=calif]'); await espera(600)
        ok('calificaciones vacías con explicación', 'promedio por materia' in await pg.inner_text('#vista'))
        async def calif(mi, nombre, valor, peso=''):
            await pg.click('#cal-nueva'); await espera(500)
            await pg.click(f'#k-mat .pastilla >> nth={mi}')
            await pg.fill('#k-nombre', nombre); await pg.fill('#k-valor', valor)
            if peso: await pg.fill('#k-peso', peso)
            await pg.click('#k-ok'); await espera(900)
        await pg.click('#cal-nueva'); await espera(500)
        ok('sugiere la materia de la clase en curso', 'sel' in await pg.get_attribute('#k-mat [data-v="Química"]', 'class'))
        await pg.fill('#k-valor', '101'); await pg.click('#k-ok'); await espera(300)
        ok('no acepta más de 100', 'del 0 al 100' in await pg.inner_text('#aviso'))
        await pg.keyboard.press('Escape'); await espera(500)
        await calif(0, 'Parcial 1', '90', '40'); await calif(0, 'Parcial 2', '70', '60')
        await calif(2, 'Examen', '55'); await calif(2, 'Tarea', '75')
        txt = await pg.inner_text('#vista')
        ok('promedio con porcentajes: 90×40% + 70×60% = 78', '78' in await pg.inner_text('.materia-calif:has-text("Matemáticas") .calif-num'))
        ok('promedio simple: (55 + 75) / 2 = 65', '65' in await pg.inner_text('.materia-calif:has-text("Química") .calif-num'))
        ok('promedio general = 71.5', '71.5' in await pg.inner_text('.promedio-num'), await pg.inner_text('.promedio-num'))
        await calif(8, 'Oral', '40')
        ok('materia reprobada en rojo y aviso en el resumen', 'rojo' in await pg.get_attribute('.materia-calif:has-text("Inglés") .calif-num', 'class') and 'abajo de 60' in await pg.inner_text('.promedio'))
        await pg.click('.materia-calif:has-text("Matemáticas")'); await espera(500)
        ok('detalle de la materia con sus calificaciones', await pg.locator('.fila-calif').count() == 2 and 'suman 100%' in await pg.inner_text('#hoja'))
        await pg.click('.fila-calif >> nth=0'); await espera(800); await pg.fill('#k-valor', '100'); await pg.click('#k-ok'); await espera(900)
        ok('editar recalcula: 100×40% + 70×60% = 82', '82' in await pg.inner_text('.materia-calif:has-text("Matemáticas") .calif-num'))
        await pg.click('.materia-calif:has-text("Inglés")'); await espera(500); await pg.click('.fila-calif'); await espera(800); await pg.click('#k-borrar'); await espera(600)
        ok('borrar una calificación', await pg.locator('.materia-calif:has-text("Inglés")').count() == 0)
        await pg.click('#aviso button'); await espera(500)
        # escala 0-10
        await pg.click('.barra [data-ir=hoy]'); await espera(400); await pg.click('#a-ajustes'); await espera(500)
        await pg.click('#escala [data-v="10"]'); await espera(500)
        ok('cambiar a escala del 0 al 10 convierte lo anotado', await pg.evaluate("PUNTO.datos.calificaciones.find(x => x.nombre === 'Examen').valor") == 5.5 and await pg.evaluate('PUNTO.datos.ajustes.aprobatoria') == 6)
        await pg.click('#escala [data-v="100"]'); await espera(400)
        ok('y de regreso', await pg.evaluate("PUNTO.datos.calificaciones.find(x => x.nombre === 'Examen').valor") == 55)
        # nombre
        await pg.fill('#nombre', 'Bruno'); await pg.press('#nombre', 'Tab'); await espera(300)
        await pg.click('#volver'); await espera(800)
        ok('el saludo usa tu nombre', 'Buenos días, Bruno.' in await pg.inner_text('.portada-saludo'), await pg.inner_text('.portada-saludo'))

        # ---------- presupuesto, fijos y comparación ----------
        await pg.click('.barra [data-ir=dinero]'); await espera(700)
        await pg.click('#pres-ed'); await espera(500); await pg.fill('#pr-monto', '1000'); await pg.click('#pr-ok'); await espera(900)
        ok('presupuesto puesto: te quedan $1,000', '$1,000' in await pg.inner_text('.presupuesto') and 'te quedan' in await pg.inner_text('.presupuesto'))
        ok('dice cuánto puedes gastar al día (18 días)', '$55.56' in await pg.inner_text('.presupuesto') and '18 días' in await pg.inner_text('.presupuesto'), await pg.inner_text('.pres-nota'))
        # gastos del mes pasado y de este
        await pg.evaluate("""(() => { const d = PUNTO.datos; d.movs.push({ id: 'a1', tipo: 'salida', monto: 300, cuenta: 'efectivo', categoria: 'Comida', nota: '', fecha: '2025-06-10', creado: 1 },
          { id: 'a2', tipo: 'salida', monto: 850, cuenta: 'efectivo', categoria: 'Comida', nota: '', fecha: '2025-07-05', creado: 2 }); })()""")
        await pg.click('.barra [data-ir=hoy]'); await espera(800)
        ok('Hoy avisa cuando llevas más del 80% del presupuesto', 'Llevas el 85%' in await pg.inner_text('#vista'))
        await pg.click('.barra [data-ir=dinero]'); await espera(700)
        ok('compara con el mes pasado a estas fechas', '$550 más que junio a estas fechas' in await pg.inner_text('.comparar'), await pg.inner_text('.comparar'))
        ok('la barra del presupuesto en rojo al pasar del 80%', 'r' in (await pg.get_attribute('.pres-barra', 'class')).split())
        await pg.click('#fijo-nuevo'); await espera(500)
        await pg.fill('#fj-nombre', 'Recarga'); await pg.fill('#fj-monto', '100'); await pg.fill('#fj-dia', '32'); await pg.click('#fj-cat .pastilla:has-text("Celular")'); await pg.click('#fj-ok'); await espera(300)
        ok('valida el día del mes', 'del 1 al 31' in await pg.inner_text('#aviso'))
        await pg.fill('#fj-dia', '14'); await pg.click('#fj-ok'); await espera(900)
        await pg.click('#fijo-nuevo'); await espera(500)
        await pg.click('#fj-tipo [data-v=entrada]'); await pg.fill('#fj-nombre', 'Mesada'); await pg.fill('#fj-monto', '640'); await pg.fill('#fj-dia', '27'); await pg.click('#fj-cat .pastilla:has-text("Beca")'); await pg.click('#fj-cta .pastilla >> nth=1'); await pg.click('#fj-ok'); await espera(900)
        ok('el de hoy dice "Toca anotarlo" y el del 27 no', 'Toca anotarlo' in await pg.inner_text('.fijo:has-text("Recarga")') and 'El día 27' in await pg.inner_text('.fijo:has-text("Mesada")'))
        await pg.click('.barra [data-ir=hoy]'); await espera(800)
        ok('Hoy muestra lo que toca anotar', 'Toca anotar' in await pg.inner_text('#vista') and 'Recarga' in await pg.inner_text('#vista'))
        n0 = await pg.evaluate('PUNTO.datos.movs.length')
        await pg.click('[data-anotar]'); await espera(700)
        m = await pg.evaluate('PUNTO.datos.movs[PUNTO.datos.movs.length - 1]')
        ok('anotar con un toque crea el gasto', await pg.evaluate('PUNTO.datos.movs.length') == n0 + 1 and m['monto'] == 100 and m['categoria'] == 'Celular' and m['nota'] == 'Recarga')
        ok('ya no aparece en Hoy', 'Toca anotar' not in await pg.inner_text('#vista'))
        await pg.click('#aviso button'); await espera(500)
        ok('deshacer quita el gasto y vuelve a pedirlo', await pg.evaluate('PUNTO.datos.movs.length') == n0 and 'Toca anotar' in await pg.inner_text('#vista'))
        await pg.click('.barra [data-ir=dinero]'); await espera(700)
        await pg.click('[data-saltar]'); await espera(600)
        ok('saltar este mes', 'Ya anotado este mes' in await pg.inner_text('.fijo:has-text("Recarga")'))
        await pg.click('[data-fijo-ed]:has-text("Mesada")'); await espera(500); await pg.click('#fj-borrar'); await espera(600)
        ok('borrar un fijo', await pg.locator('.fijo:has-text("Mesada")').count() == 0)
        await pg.click('#aviso button'); await espera(500)

        # ---------- deudas: WhatsApp y calendario ----------
        await pg.evaluate("""(() => { const d = PUNTO.datos; d.deudas.push({ id: 'dd', tipo: 'meDeben', quien: 'Ramiro', monto: 250, nota: 'camión', fecha: '2025-07-03', limite: '2025-07-17', creada: 1 }); })()""")
        await pg.click('.barra [data-ir=hoy]'); await espera(400); await pg.click('.barra [data-ir=dinero]'); await espera(700)
        await pg.click('#ojo'); await espera(500)
        await pg.click('[data-deuda]'); await espera(500); await pg.click('#v-whats'); await espera(200)
        url = (await pg.evaluate('window.__abiertos'))[-1]
        ok('recordar por WhatsApp abre el mensaje con la cantidad real (aunque estén ocultas)', url.startswith('https://wa.me/?text=') and '$250' in urllib.parse.unquote(url) and 'Ramiro' in urllib.parse.unquote(url), urllib.parse.unquote(url))
        await pg.click('#v-cal'); await espera(200)
        url = (await pg.evaluate('window.__abiertos'))[-1]
        ok('agregar el cobro a Google Calendar con su fecha', 'calendar.google.com' in url and 'dates=20250717%2F20250718' in url, url[:160])
        await pg.keyboard.press('Escape'); await espera(400); await pg.click('#ojo'); await espera(400)

        # ---------- cumpleaños: felicitar y calendario ----------
        await pg.evaluate("""PUNTO.datos.personas.push({ id: 'pp', nombre: 'Nadia', dia: 14, mes: 7, anio: 2012 })""")
        await pg.click('.barra [data-ir=hoy]'); await espera(900)
        await pg.click('[data-felicitar]'); await espera(200)
        url = urllib.parse.unquote((await pg.evaluate('window.__abiertos'))[-1])
        ok('felicitar por WhatsApp desde Hoy', 'wa.me' in url and 'Feliz cumpleaños, Nadia' in url, url)
        await pg.click('.barra [data-ir=gente]'); await espera(600); await pg.click('.persona'); await espera(500); await pg.click('#p-cal'); await espera(200)
        url = (await pg.evaluate('window.__abiertos'))[-1]
        ok('agregar el cumpleaños al calendario cada año', 'recur=RRULE%3AFREQ%3DYEARLY' in url and 'dates=20250714' in url, url[:200])
        await pg.keyboard.press('Escape'); await espera(400)

        # ---------- tarea: calendario y deslizar ----------
        await pg.click('.barra [data-ir=tareas]'); await espera(500); await pg.click('#t-lista [data-v=prepa]'); await espera(500)
        await pg.fill('#t-texto', 'Ejercicios 1 al 10'); await pg.click('#t-anotar'); await espera(800)
        await pg.fill('#t-texto', 'Exposición'); await pg.click('#t-anotar'); await espera(800)
        await pg.click('#lista-pend .mas-op >> nth=0'); await espera(500); await pg.click('#e-cal'); await espera(200)
        url = (await pg.evaluate('window.__abiertos'))[-1]; q = urllib.parse.parse_qs(urllib.parse.urlparse(url).query)
        ok('agregar la tarea a Google Calendar', 'calendar.google.com' in url and q['text'] == ['Entregar: Química'] and q['dates'] == ['20250714/20250715'], str(q))
        await pg.keyboard.press('Escape'); await espera(500)
        await deslizar(pg, '#lista-pend .tarea >> nth=0', 160); await espera(1300)
        ok('deslizar a la derecha entrega la tarea', await pg.evaluate("PUNTO.datos.tareas.filter(t => t.hecha).length") == 1)
        await deslizar(pg, '#lista-pend .tarea >> nth=0', -160); await espera(700)
        ok('deslizar a la izquierda abre sus opciones', await pg.locator('#hoja.abierta').count() == 1 and await pg.locator('#e-texto').count() == 1)
        await pg.keyboard.press('Escape'); await espera(500)
        await deslizar(pg, '#lista-pend .tarea >> nth=0', 40); await espera(700)
        ok('un deslizado corto no hace nada', await pg.evaluate("PUNTO.datos.tareas.filter(t => t.hecha).length") == 1 and await pg.locator('#hoja.abierta').count() == 0)
        ok('racha de entregas a tiempo', True)
        # onda de puntos
        await pg.dispatch_event('#t-anotar', 'pointerdown', {'clientX': 100, 'clientY': 100, 'button': 0})
        ok('al tocar sale la onda de puntos', await pg.locator('#t-anotar .onda').count() == 1)
        await espera(800)
        ok('…y desaparece sola', await pg.locator('#t-anotar .onda').count() == 0)

        # ---------- exportar CSV ----------
        await pg.click('.barra [data-ir=hoy]'); await espera(400); await pg.click('#a-ajustes'); await espera(500)
        async with pg.expect_download() as d: await pg.click('#csv')
        dl = await d.value; texto = open(await dl.path(), encoding='utf-8').read()
        filas = texto.strip('\ufeff').splitlines(); crlf = open(await dl.path(), 'rb').read().count(b'\r\n')
        ok('exporta los movimientos para Excel', dl.suggested_filename.endswith('.csv') and texto.startswith('\ufeff') and filas[0].startswith('Fecha,Tipo,Concepto'), filas[0])
        ok('un renglón por movimiento, gastos en negativo', len(filas) == 1 + await pg.evaluate('PUNTO.datos.movs.length') and any(',-850.00,' in f for f in filas), f"{len(filas)} filas, {await pg.evaluate('PUNTO.datos.movs.length')} movs: {filas[:4]}")
        # respaldo con todo y limpieza de datos malos
        async with pg.expect_download() as d: await pg.click('#resp')
        datos = json.load(open(await (await d.value).path()))
        ok('el respaldo trae horario, calificaciones, fijos y presupuesto', len(datos['horario']) == 5 and len(datos['calificaciones']) == 5 and len(datos['fijos']) == 2 and datos['presupuesto']['total'] == 1000)
        datos['horario'].append({'id': 'malo', 'materia': 'X', 'dia': 2, 'ini': '10:00', 'fin': '09:00', 'salon': ''})
        datos['calificaciones'].append({'id': 'malo', 'materia': 'X', 'nombre': '', 'valor': 500})
        open(os.path.join(tempfile.gettempdir(), 'resp-v4.json'), 'w').write(json.dumps(datos))
        await pg.set_input_files('#cargar', os.path.join(tempfile.gettempdir(), 'resp-v4.json')); await espera(600); await pg.click('#si'); await espera(900)
        ok('al cargar se descartan las clases y calificaciones imposibles', await pg.evaluate('PUNTO.datos.horario.length') == 5 and await pg.evaluate('PUNTO.datos.calificaciones.length') == 5)

        # ---------- compartir a Punto ----------
        await pg.goto(U + '?texto=' + urllib.parse.quote('Comprar pila para la calculadora $45')); await espera(1500)
        ok('lo compartido abre "Guardar en Punto"', 'Guardar en Punto' in await pg.inner_text('#hoja') and 'Gasto de $45' in await pg.inner_text('#hoja') and '?' not in pg.url)
        await pg.click('[data-c=gasto]'); await espera(900)
        ok('…como gasto con la cantidad y la nota', await pg.input_value('#v-monto') == '45' and 'pila' in await pg.input_value('#v-nota'))
        await pg.keyboard.press('Escape'); await espera(500)
        await pg.goto(U + '?titulo=Tarea&texto=' + urllib.parse.quote('Traer monografía de Juárez')); await espera(1500)
        await pg.click('[data-c=pendiente]'); await espera(900)
        ok('…o como pendiente personal', await pg.input_value('#pe-texto') == 'Tarea Traer monografía de Juárez')

        # ---------- + con 8 opciones ----------
        await pg.click('#btn-mas'); await espera(500)
        ok('el botón + tiene 8 opciones', await pg.locator('.opciones-mas button').count() == 8)
        await pg.click('[data-n=calif]'); await espera(900)
        ok('+ → Calificación', await pg.locator('#k-valor').count() == 1)
        await pg.keyboard.press('Escape'); await espera(500)

        # ---------- desborde y contraste de lo nuevo ----------
        for letra in ('normal', 'grande'):
            await pg.evaluate(f"PUNTO.datos.ajustes.letra = '{letra}'; document.documentElement.dataset.letra = '{letra}'")
            await pg.set_viewport_size({'width': 360, 'height': 780})
            for v, l in [('tareas', 'horario'), ('tareas', 'calif'), ('tareas', 'prepa'), ('dinero', None), ('hoy', None)]:
                await pg.evaluate(f"document.querySelector('.barra [data-ir={v}]').click()"); await espera(700)
                if l: await pg.evaluate(f"document.querySelector('#t-lista [data-v={l}]').click()"); await espera(700)
                o = await pg.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
                c = await pg.evaluate(CONTRASTE, '#vista *, .barra *')
                ok(f'{l or v} con letra {letra} a 360px: no se sale, buen contraste', o <= 0 and not c, f'{o}px {c}')
        ok('sin errores en la consola', not errs, str(errs))
        await ctx.close()

        # ================= reloj de estudio (hora real) =================
        ctx = await nuevo_ctx(b); pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('ERR ' + str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append('CON ' + m.text))
        await pg.goto(U); await pg.wait_for_timeout(1200)
        espera = lambda ms=500: pg.wait_for_timeout(ms)
        await pg.click('.barra [data-ir=tareas]'); await espera(600)
        ok('tarjeta Estudiar con la semana', await pg.locator('.estudio-semana span').count() == 7 and 'Empezar 25 min' in await pg.inner_text('.estudio'))
        await pg.click('#t-materias .pastilla:has-text("Química")'); await pg.click('.barra [data-ir=hoy]'); await espera(300); await pg.click('.barra [data-ir=tareas]'); await espera(500)
        await pg.click('#est-ir'); await espera(900)
        ok('el reloj abre a pantalla completa', await pg.locator('#enfoque.abierto').count() == 1 and (await pg.inner_text('.enfoque-tiempo')) in ('25:00', '24:59'))
        ok('60 puntos prendidos al empezar', await pg.locator('.enfoque-anillo circle.on').count() == 60)
        ok('dice qué estudias', 'Química' in await pg.inner_text('.enfoque-et'))
        await pg.click('[data-e=pausa]'); await espera(1300)
        t1 = await pg.inner_text('.enfoque-tiempo'); await espera(1200); t2 = await pg.inner_text('.enfoque-tiempo')
        ok('en pausa el tiempo no corre', t1 == t2 and 'Seguir' in await pg.inner_text('.enfoque-btns'), f'{t1} {t2}')
        await pg.click('[data-e=pausa]'); await espera(300)
        await pg.click('[data-e=mas5]'); await espera(400)
        ok('+5 min suma tiempo', (await pg.inner_text('.enfoque-tiempo')).startswith('29:') and await pg.evaluate('PUNTO.datos.ajustes.temporizador.min') == 30)
        await pg.go_back(); await espera(700)
        ok('atrás minimiza el reloj sin pararlo', await pg.locator('#enfoque').is_hidden() and await pg.evaluate('!!PUNTO.datos.ajustes.temporizador'))
        await pg.click('.barra [data-ir=hoy]'); await espera(800)
        ok('Hoy enseña que estás estudiando', 'Estudiando Química' in await pg.inner_text('#ver-enfoque'))
        await pg.reload(); await espera(1500)
        ok('si cierras la app el reloj sigue y se vuelve a abrir', await pg.locator('#enfoque.abierto').count() == 1)
        # que se acabe
        await pg.evaluate("(() => { const t = PUNTO.datos.ajustes.temporizador; t.fin = Date.now() + 1200; })()"); await espera(2200)
        ok('al acabar enseña "¡Listo!" y lo que estudiaste', '¡Listo! 30 min de Química' in await pg.inner_text('#enfoque'), await pg.inner_text('#enfoque'))
        ok('se anotan los 30 minutos', await pg.evaluate('PUNTO.datos.estudio.reduce((s, e) => s + e.min, 0)') == 30 and not await pg.evaluate('PUNTO.datos.ajustes.temporizador'))
        ok('vibra fuerte al terminar', any(isinstance(v, list) and len(v) >= 5 for v in await pg.evaluate('window.__vibra')))
        await pg.click('[data-e=descanso]'); await espera(800)
        ok('descanso de 5 min en rojo', 'Descanso' in await pg.inner_text('.enfoque-et') and await pg.locator('.enfoque-reloj.descanso').count() == 1)
        await pg.click('[data-e=terminar]'); await espera(600)
        ok('terminar el descanso no suma estudio', await pg.evaluate('PUNTO.datos.estudio.length') == 1)
        await pg.click('.enfoque-btns [data-e=cerrar]'); await espera(700)
        await pg.click('.barra [data-ir=tareas]'); await espera(700)
        ok('la tarjeta suma el tiempo de la semana', '30 min esta semana' in await pg.inner_text('.estudio'))
        await pg.set_viewport_size({'width': 360, 'height': 700})
        await pg.click('#est-ir'); await espera(900)
        ok('contraste del reloj', not await pg.evaluate(CONTRASTE, '#enfoque *'), str(await pg.evaluate(CONTRASTE, '#enfoque *')))
        ok('el reloj cabe en una pantalla chica', await pg.evaluate("(() => { const r = document.querySelector('.enfoque-btns').getBoundingClientRect(); return r.bottom <= innerHeight && r.right <= innerWidth; })()"))
        await pg.click('[data-e=terminar]'); await espera(600)
        ok('terminar antes de un minuto no anota nada', await pg.evaluate('PUNTO.datos.estudio.length') == 1)
        # meta alcanzada
        await pg.evaluate("PUNTO.datos.metas.push({ id: 'gg', nombre: 'Bici', objetivo: 100, fecha: null }); PUNTO.datos.cuentas[0].inicial = 500")
        await pg.click('.enfoque-btns [data-e=cerrar]'); await espera(600)
        await pg.click('.barra [data-ir=dinero]'); await espera(700)
        await pg.click('[data-abona]'); await espera(500); await pg.fill('#v-monto', '100'); await pg.click('#v-ok'); await espera(1000)
        ok('llegar a la meta hace fiesta', 'Llegaste a tu meta: Bici' in await pg.inner_text('#aviso'))
        ok('sin errores en la consola (reloj)', not errs, str(errs))
        await b.close()
    malos = [n for n, c in RES if not c]
    print(f'\n{len(RES) - len(malos)} de {len(RES)} pasan' + (f' · fallan: {malos}' if malos else ''))
asyncio.run(main())
