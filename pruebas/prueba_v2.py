"""Pruebas de Punto v2: flujos, errores corregidos, historial, datos, animaciones y accesibilidad básica."""
import os, tempfile, asyncio, json, sys
from playwright.async_api import async_playwright
U = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8077/'
RES = []
def ok(nombre, cond, extra=''):
    RES.append((nombre, bool(cond))); print(('PASA ' if cond else 'FALLA') + ' · ' + nombre + (f' — {extra}' if extra else ''))

INIT = """
window.__vibra = []; try { Object.defineProperty(navigator, 'vibrate', { value: p => { window.__vibra.push(p); return true; }, configurable: true }); } catch (e) {}
window.__inicio = Date.now();
"""
CONTRASTE = r"""(sel) => { const rgb = s => (s.match(/[\d.]+/g) || []).map(Number); const lum = ([r,g,b]) => { const f = c => { c/=255; return c <= .03928 ? c/12.92 : ((c+.055)/1.055)**2.4; }; return .2126*f(r)+.7152*f(g)+.0722*f(b); };
  const fondo = el => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; const v = rgb(c); if (c !== 'rgba(0, 0, 0, 0)' && (v[3] === undefined || v[3] > .5)) return v; } return [0,0,0]; };
  const out = []; document.querySelectorAll(sel).forEach(el => { if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return; const st = getComputedStyle(el); if (st.display === 'none' || st.visibility === 'hidden') return;
    let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity; if (op < .5) return;
    const a = lum(rgb(st.color)), b = lum(fondo(el)), cr = (Math.max(a,b)+.05)/(Math.min(a,b)+.05); if (cr < 4.5) out.push(el.tagName + '.' + el.className + ' "' + el.textContent.trim().slice(0,20) + '" ' + cr.toFixed(2)); }); return [...new Set(out)]; }"""

async def nuevo_ctx(b, **kw):
    o = dict(viewport={'width': 412, 'height': 915}, device_scale_factor=2.6, is_mobile=True, has_touch=True, locale='es-MX', timezone_id='America/Mexico_City', accept_downloads=True); o.update(kw)
    ctx = await b.new_context(**o); await ctx.add_init_script(INIT); return ctx

async def toque_arrastre(pg, x, y0, y1, pasos=8, ms=16):
    cdp = await pg.context.new_cdp_session(pg)
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y0}]})
    for i in range(1, pasos + 1):
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y0 + (y1 - y0) * i / pasos}]}); await pg.wait_for_timeout(ms)
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await nuevo_ctx(b); pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('ERR ' + str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append('CON ' + m.text))
        await pg.goto(U); await pg.wait_for_timeout(1500)
        hoy = await pg.evaluate("(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); })()")
        ok('la primera visita no recarga la página sola', await pg.evaluate("performance.getEntriesByType('navigation')[0].type") == 'navigate' and await pg.evaluate('window.__inicio') > 0)
        await pg.wait_for_timeout(2500)
        ok('tras instalarse el modo sin internet sigue sin recargar', await pg.evaluate("performance.getEntriesByType('navigation')[0].type") == 'navigate')
        ok('Hoy: número del día en grande', (await pg.inner_text('.dia-num')).strip() == str(int(hoy[-2:])))
        ok('Hoy: dibujos vacíos y widgets', await pg.locator('.widget').count() >= 3)
        punto = await pg.evaluate("getComputedStyle(document.querySelector('.barra-punto')).getPropertyValue('--i').trim()")
        ok('punto rojo de la barra en Hoy', punto == '0', punto)

        # ---------- Tareas ----------
        await pg.click('.barra [data-ir=tareas]'); await pg.wait_for_timeout(600)
        ok('dirección de la animación (Hoy→Tareas entra por la derecha)', 'der' in (await pg.get_attribute('#vista', 'class') or ''))
        ok('lista vacía muestra el dibujo de puntos', await pg.locator('#lista-pend .glifo').count() == 1)
        # error 1: tocar "Otra fecha" ya no deja la fecha vacía
        await pg.click('#t-materias .pastilla >> nth=0'); await pg.fill('#t-texto', 'Prueba otra fecha')
        await pg.locator('#t-otra').dispatch_event('click'); await pg.wait_for_timeout(150)
        await pg.click('#t-anotar'); await pg.wait_for_timeout(700)
        t0 = await pg.evaluate("PUNTO.datos.tareas[0]")
        ok('tocar "Otra fecha" no rompe la fecha (error 1)', t0 and t0['fecha'] == hoy, str(t0 and t0['fecha']))
        # el texto escrito no se pierde al elegir fecha en el calendario
        await pg.fill('#t-texto', 'Texto que no se debe perder'); await pg.click('#t-materias .pastilla >> nth=2')
        otra = await pg.evaluate("(() => { const d = new Date(); d.setDate(d.getDate() + 12); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); })()")
        await pg.evaluate(f"(() => {{ const i = document.querySelector('#t-otra'); i.value = '{otra}'; i.dispatchEvent(new Event('change', {{ bubbles: true }})); }})()"); await pg.wait_for_timeout(300)
        ok('el texto se conserva al elegir otra fecha', await pg.input_value('#t-texto') == 'Texto que no se debe perder')
        ok('la etiqueta muestra la fecha elegida', 'sel' in (await pg.get_attribute('#t-fechas label', 'class')))
        ok('la materia elegida se conserva', 'sel' in (await pg.get_attribute('#t-materias .pastilla >> nth=2', 'class')))
        await pg.click('#t-tipo button[data-v=examen]'); await pg.click('#t-anotar'); await pg.wait_for_timeout(700)
        t1 = await pg.evaluate("PUNTO.datos.tareas[1]")
        ok('tarea con fecha del calendario', t1['fecha'] == otra and t1['tipo'] == 'examen', json.dumps(t1)[:90])
        ok('tras anotar no se repite la animación de entrada', 'entra' not in (await pg.get_attribute('#vista', 'class') or ''))
        ok('vibra al anotar', len(await pg.evaluate('window.__vibra')) > 0)
        # el texto se conserva tras editar materias
        await pg.fill('#t-texto', 'Sigue aquí'); await pg.click('#ed-materias'); await pg.wait_for_timeout(450)
        await pg.fill('#l-nuevo', 'Física'); await pg.click('#l-mas'); await pg.click('#l-ok'); await pg.wait_for_timeout(800)
        ok('el texto se conserva tras editar materias', await pg.input_value('#t-texto') == 'Sigue aquí')
        ok('materia nueva disponible', 'Física' in await pg.inner_text('#t-materias'))
        await pg.fill('#t-texto', '')
        # muchas tareas para probar que no se pierde el scroll al entregar
        await pg.evaluate("""(() => { const d = PUNTO.datos; for (let i = 0; i < 14; i++) d.tareas.push({ id: 'x' + i, materia: 'Inglés', texto: 'Relleno ' + i, tipo: 'tarea', fecha: d.tareas[0].fecha, hecha: false, creada: Date.now() + i }); })()""")
        await pg.click('.barra [data-ir=hoy]'); await pg.wait_for_timeout(400); await pg.click('.barra [data-ir=tareas]'); await pg.wait_for_timeout(700)
        ultima = pg.locator('#lista-pend .tarea').last; await ultima.scroll_into_view_if_needed(); await pg.wait_for_timeout(200)
        y0 = await pg.evaluate('scrollY'); await ultima.locator('.palomita').click(); await pg.wait_for_timeout(1300)
        y1 = await pg.evaluate('scrollY')
        ok('entregar una tarea no regresa la pantalla hasta arriba', y0 > 300 and abs(y1 - y0) < 140, f'{y0} → {y1}')
        # deshacer después de cambiar de sección no te jala de regreso
        await pg.locator('#lista-pend .tarea').last.locator('.palomita').click(); await pg.wait_for_timeout(200)
        await pg.click('.barra [data-ir=dinero]'); await pg.wait_for_timeout(900)
        ok('cambiar de sección justo después de entregar no te regresa a Tareas', await pg.locator('.barra [data-ir=dinero].activo').count() == 1)
        # el aviso escondido no bloquea toques
        await pg.wait_for_timeout(6500)
        bloquea = await pg.evaluate("(() => { const a = document.getElementById('aviso'), r = a.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!(e && e.closest('#aviso')) && getComputedStyle(a).pointerEvents !== 'none'; })()")
        ok('el aviso escondido no tapa lo que está debajo', not bloquea)

        # ---------- Dinero ----------
        ok('vacío de movimientos con dibujo', await pg.locator('#vista .glifo').count() == 1)
        await pg.click('[data-mov=entrada]'); await pg.wait_for_timeout(500)
        await pg.fill('#v-monto', '1900'); await pg.click('#v-cat .pastilla >> nth=0'); await pg.click('#v-cuenta .pastilla >> nth=1'); await pg.click('#v-ok'); await pg.wait_for_timeout(800)
        await pg.click('[data-mov=salida]'); await pg.wait_for_timeout(500)
        await pg.fill('#v-monto', '85,50'); await pg.click('#v-cat .pastilla >> nth=0'); await pg.click('#v-ok'); await pg.wait_for_timeout(800)
        m = await pg.evaluate("PUNTO.datos.movs.find(m => m.tipo === 'salida')")
        ok('"85,50" se guarda como 85.50 (error 3)', m and m['monto'] == 85.5, str(m and m['monto']))
        for txt, esperado in [('$1,250', 1250), ('1 250.5', 1250.5), ('12,5', 12.5), ('.5', .5), ('85.', 85)]:
            await pg.click('[data-mov=salida]'); await pg.wait_for_timeout(450); await pg.fill('#v-monto', txt); await pg.click('#v-cat .pastilla >> nth=1'); await pg.click('#v-ok'); await pg.wait_for_timeout(700)
            ult = await pg.evaluate("PUNTO.datos.movs[PUNTO.datos.movs.length - 1].monto")
            ok(f'monto "{txt}" → {esperado}', ult == esperado, str(ult))
        ok('gráfica de 6 meses, este mes en rojo', await pg.locator('.grafica .col').count() == 6 and await pg.locator('.grafica .col.actual .pts i.on').count() > 0)
        await pg.click('.grafica .col >> nth=4'); await pg.wait_for_timeout(500)
        ok('tocar una columna cambia de mes', await pg.locator('.grafica .col.sel >> nth=0').get_attribute('data-mes') == await pg.locator('.grafica .col >> nth=4').get_attribute('data-mes'))
        await pg.click('.grafica .col >> nth=5'); await pg.wait_for_timeout(400)
        # error 4: borrar una meta no cambia los saldos
        await pg.click('#nueva-meta'); await pg.wait_for_timeout(400); await pg.fill('#g-nombre', 'Bici nueva'); await pg.fill('#g-obj', '3000'); await pg.click('#g-ok'); await pg.wait_for_timeout(700)
        await pg.click('[data-abona]'); await pg.wait_for_timeout(450); await pg.fill('#v-monto', '200'); await pg.click('#v-cuenta .pastilla >> nth=1'); await pg.click('#v-ok'); await pg.wait_for_timeout(800)
        await pg.click('[data-retira]'); await pg.wait_for_timeout(450); await pg.fill('#v-monto', '200'); await pg.click('#v-cuenta .pastilla >> nth=0'); await pg.click('#v-ok'); await pg.wait_for_timeout(800)
        antes = await pg.evaluate("PUNTO.datos.cuentas.map(c => c.id)")
        saldos_antes = await pg.evaluate("[...document.querySelectorAll('.cuenta b')].map(b => b.textContent)")
        # sacar más de lo apartado no se permite; borrar el apartado tampoco si ya se sacó
        await pg.click('.mov:has-text("Apartado para")'); await pg.wait_for_timeout(450); await pg.click('#v-borrar'); await pg.wait_for_timeout(300)
        ok('no deja borrar un apartado que ya se sacó', 'Primero borra' in await pg.inner_text('#aviso'))
        await pg.click('.hoja-fondo', position={'x': 10, 'y': 10}); await pg.wait_for_timeout(500)
        await pg.click('[data-edmeta]'); await pg.wait_for_timeout(450); await pg.click('#g-borrar'); await pg.wait_for_timeout(800)
        saldos_desp = await pg.evaluate("[...document.querySelectorAll('.cuenta b')].map(b => b.textContent)")
        ok('borrar una meta no cambia los saldos (error 4)', saldos_antes == saldos_desp, f'{saldos_antes} / {saldos_desp}')
        ok('los movimientos de la meta borrada se quedan', await pg.evaluate("PUNTO.datos.movs.filter(m => m.meta).length") == 2 and 'meta borrada' in await pg.inner_text('#vista'))

        # ---------- historial (botón atrás) ----------
        await pg.click('[data-mov=salida]'); await pg.wait_for_timeout(500)
        await pg.go_back(); await pg.wait_for_timeout(600)
        ok('atrás cierra la hoja', await pg.locator('#hoja').is_hidden())
        ok('…y te deja en Dinero', await pg.locator('.barra [data-ir=dinero].activo').count() == 1)
        await pg.go_back(); await pg.wait_for_timeout(600)
        ok('atrás desde Dinero regresa a Hoy (error 6)', await pg.locator('.barra [data-ir=hoy].activo').count() == 1 and pg.url.startswith(U))
        await pg.click('.barra [data-ir=gente]'); await pg.wait_for_timeout(400); await pg.click('.barra [data-ir=tareas]'); await pg.wait_for_timeout(400)
        await pg.go_back(); await pg.wait_for_timeout(600)
        ok('entre secciones no se acumulan pasos: un atrás y estás en Hoy', await pg.locator('.barra [data-ir=hoy].activo').count() == 1)
        largo = await pg.evaluate('history.length')
        await pg.click('#btn-mas'); await pg.wait_for_timeout(450); await pg.click('[data-n=tarea]'); await pg.wait_for_timeout(900)
        ok('+ → Tarea abre Tareas con el cursor en el texto', await pg.evaluate("document.activeElement && document.activeElement.id") == 't-texto')
        await pg.evaluate('document.activeElement.blur()')
        await pg.go_back(); await pg.wait_for_timeout(600)
        ok('…y atrás regresa a Hoy', await pg.locator('.barra [data-ir=hoy].activo').count() == 1)

        # ---------- arrastrar la hoja para cerrarla ----------
        await pg.click('#btn-mas'); await pg.wait_for_timeout(500)
        caja = await pg.locator('.hoja-agarre').bounding_box()
        await toque_arrastre(pg, caja['x'] + caja['width'] / 2, caja['y'] + 10, caja['y'] + 40, pasos=4)
        await pg.wait_for_timeout(500)
        ok('un jalón corto no cierra la hoja', await pg.locator('#hoja.abierta').count() == 1)
        await toque_arrastre(pg, caja['x'] + caja['width'] / 2, caja['y'] + 10, caja['y'] + 260)
        await pg.wait_for_timeout(600)
        ok('arrastrar hacia abajo cierra la hoja', await pg.locator('#hoja').is_hidden())
        ok('…y el historial queda limpio', await pg.evaluate('history.state && history.state.p') in (0, None))

        # ---------- Cumpleaños ----------
        await pg.click('.barra [data-ir=gente]'); await pg.wait_for_timeout(500)
        ok('vacío de cumpleaños con dibujo', await pg.locator('#vista .glifo').count() == 1)
        en5 = await pg.evaluate("(() => { const d = new Date(); d.setDate(d.getDate() + 5); return [d.getDate(), d.getMonth() + 1]; })()")
        await pg.click('#nueva-p'); await pg.wait_for_timeout(400)
        await pg.fill('#p-nombre', 'Catalina'); await pg.fill('#p-dia', str(en5[0])); await pg.select_option('#p-mes', str(en5[1])); await pg.fill('#p-anio', '1956'); await pg.click('#p-ok'); await pg.wait_for_timeout(1500)
        ok('cumpleaños que sigue en grande', (await pg.inner_text('.sigue-num')).strip() == '5', await pg.inner_text('.sigue'))
        ok('tira de 31 días con el punto rojo en el 5', await pg.locator('.tira i').count() == 31 and await pg.locator('.tira i >> nth=5').get_attribute('class') == 'on sig')
        await pg.click('#nueva-p'); await pg.wait_for_timeout(400); await pg.fill('#p-nombre', 'X'); await pg.fill('#p-dia', '30'); await pg.select_option('#p-mes', '2'); await pg.click('#p-ok'); await pg.wait_for_timeout(300)
        ok('valida 30 de febrero', 'Febrero tiene días del 1 al 29' in await pg.inner_text('#aviso'))
        await pg.fill('#p-dia', '0'); await pg.select_option('#p-mes', '3'); await pg.click('#p-ok'); await pg.wait_for_timeout(300)
        ok('valida día 0', 'Marzo tiene días' in await pg.inner_text('#aviso'))
        await pg.click('.hoja-fondo', position={'x': 10, 'y': 10}); await pg.wait_for_timeout(500)

        # ---------- Hoy con datos ----------
        await pg.click('.barra [data-ir=hoy]'); await pg.wait_for_timeout(900)
        txt = await pg.inner_text('#vista')
        ok('widget de cumpleaños dice días y nombre', 'Catalina' in txt)
        ok('widget de tareas cuenta pendientes', (await pg.inner_text('.widget[data-va=tareas] .w-num')).strip() == str(await pg.evaluate("PUNTO.datos.tareas.filter(t => !t.hecha).length")))
        ok('saludo con lo importante del día', 'examen' in txt.lower() or 'tarea' in txt.lower(), (await pg.inner_text('.portada-saludo')))

        # ---------- Ajustes: Moodle y vibración ----------
        await pg.click('#a-ajustes'); await pg.wait_for_timeout(500)
        await pg.click('#moodle-ed'); await pg.wait_for_timeout(500)
        ok('Cambiar Moodle trae el link actual (error 2)', await pg.input_value('#m-url') == 'https://moodlesanjose.sems.udg.mx/')
        await pg.fill('#m-url', 'hola'); await pg.click('#m-ok'); await pg.wait_for_timeout(300)
        ok('valida el link', 'no parece válido' in await pg.inner_text('#aviso'))
        await pg.go_back(); await pg.wait_for_timeout(500)
        ok('cancelar no borra el link (error 2)', await pg.evaluate('PUNTO.datos.ajustes.moodle') == 'https://moodlesanjose.sems.udg.mx/')
        await pg.click('#vibrar'); await pg.wait_for_timeout(200)
        n = len(await pg.evaluate('window.__vibra')); await pg.click('.barra [data-ir=tareas]'); await pg.wait_for_timeout(300); await pg.click('.barra [data-ir=dinero]'); await pg.wait_for_timeout(300)
        ok('con vibración apagada ya no vibra', len(await pg.evaluate('window.__vibra')) == n)
        await pg.click('.barra [data-ir=hoy]'); await pg.wait_for_timeout(300); await pg.click('#a-ajustes'); await pg.wait_for_timeout(300); await pg.click('#vibrar')
        ok('interruptor accesible', await pg.get_attribute('#vibrar', 'aria-checked') == 'true')

        # ---------- persistencia, espejo y sin internet ----------
        await pg.reload(); await pg.wait_for_timeout(1200)
        ok('después de recargar siguen los datos', 'Catalina' in await pg.inner_text('#vista'))
        ok('copia rápida en localStorage igual a la base', await pg.evaluate("""(async () => { const r = indexedDB.open('punto', 1); await new Promise(o => r.onsuccess = o); const v = await new Promise(o => { const q = r.result.transaction('datos').objectStore('datos').get('todo'); q.onsuccess = () => o(q.result); });
             return JSON.stringify(v) === localStorage.getItem('punto-datos'); })()"""))
        await ctx.set_offline(True); await pg.reload(); await pg.wait_for_timeout(1200)
        ok('abre sin internet', 'Catalina' in await pg.inner_text('#vista'))
        await ctx.set_offline(False)

        # ---------- atajo del ícono ----------
        await pg.goto(U + '?nuevo=salida'); await pg.wait_for_timeout(1500)
        ok('atajo de gasto abre la hoja y limpia la dirección', await pg.locator('#hoja.abierta').count() == 1 and '?' not in pg.url)
        await pg.go_back(); await pg.wait_for_timeout(500)
        ok('atrás cierra la hoja del atajo', await pg.locator('#hoja').is_hidden())

        # ---------- desborde y contraste ----------
        for ancho in (360, 412):
            await pg.set_viewport_size({'width': ancho, 'height': 800}); await pg.goto(U); await pg.wait_for_timeout(1000)
            for v in ['hoy', 'tareas', 'dinero', 'gente']:
                await pg.click(f'.barra [data-ir={v}]'); await pg.wait_for_timeout(900)
                o = await pg.evaluate('document.documentElement.scrollWidth - innerWidth')
                c = await pg.evaluate(CONTRASTE, '#vista *, .barra *')
                ok(f'{v} a {ancho}px: nada se sale y buen contraste', o == 0 and not c, f'sale {o}px {c}')
        await pg.click('#btn-mas'); await pg.wait_for_timeout(600)
        ok('contraste de la hoja +', not await pg.evaluate(CONTRASTE, '#hoja *'))
        await pg.click('[data-n=salida]'); await pg.wait_for_timeout(900)
        ok('contraste de la hoja de gasto', not await pg.evaluate(CONTRASTE, '#hoja *'), str(await pg.evaluate(CONTRASTE, '#hoja *')))
        # teclado abierto: la barra se esconde
        await pg.focus('#v-monto'); await pg.set_viewport_size({'width': 360, 'height': 420}); await pg.wait_for_timeout(300)
        ok('con el teclado abierto se esconde la barra', await pg.evaluate("document.documentElement.classList.contains('teclado-abierto')"))
        await pg.set_viewport_size({'width': 360, 'height': 800}); await pg.wait_for_timeout(300)
        ok('al cerrar el teclado vuelve la barra', not await pg.evaluate("document.documentElement.classList.contains('teclado-abierto')"))
        await pg.go_back(); await pg.wait_for_timeout(500)

        # ---------- PIN ----------
        await pg.click('.barra [data-ir=hoy]'); await pg.wait_for_timeout(400); await pg.click('#a-ajustes'); await pg.wait_for_timeout(400); await pg.click('#pin'); await pg.wait_for_timeout(300)
        for d in '1234': await pg.click(f'#candado [data-n="{d}"]')
        await pg.wait_for_timeout(300)
        for d in '1234': await pg.click(f'#candado [data-n="{d}"]')
        await pg.wait_for_timeout(900)
        await pg.reload(); await pg.wait_for_timeout(900)
        ok('pide PIN al abrir, sin mostrar datos detrás', await pg.locator('#candado').is_visible() and await pg.evaluate("document.getElementById('vista').children.length") == 0)
        ok('contraste del candado', not await pg.evaluate(CONTRASTE, '#candado *'))
        for d in '9999': await pg.click(f'#candado [data-n="{d}"]')
        await pg.wait_for_timeout(1300); ok('PIN malo sigue bloqueado', await pg.locator('#candado').is_visible())
        for d in '1234': await pg.click(f'#candado [data-n="{d}"]')
        await pg.wait_for_timeout(1300); ok('PIN bueno abre', await pg.locator('#candado').is_hidden() and 'Catalina' in await pg.inner_text('#vista'))
        await pg.click('.barra [data-ir=dinero]'); await pg.wait_for_timeout(400); await pg.click('.barra [data-ir=hoy]'); await pg.wait_for_timeout(300)
        await pg.click('#bloquear'); await pg.wait_for_timeout(300)
        await pg.go_back(); await pg.wait_for_timeout(400)
        ok('con candado puesto, atrás no deja ver nada', await pg.locator('#candado').is_visible())
        await pg.goto(U); await pg.wait_for_timeout(900)
        for d in '1234': await pg.click(f'#candado [data-n="{d}"]')
        await pg.wait_for_timeout(1300)
        # respaldo y carga
        await pg.click('#a-ajustes'); await pg.wait_for_timeout(400)
        async with pg.expect_download() as d: await pg.click('#resp')
        dl = await d.value; ruta = await dl.path(); datos = json.load(open(ruta))
        ok('respaldo descargado con todo', dl.suggested_filename.startswith('punto-respaldo-') and len(datos['personas']) == 1 and datos['v'] == 1)
        await pg.set_input_files('#cargar', ruta); await pg.wait_for_timeout(600); await pg.click('#si'); await pg.wait_for_timeout(900)
        ok('cargar respaldo funciona y conserva el PIN', 'Catalina' in await pg.inner_text('#vista') and await pg.evaluate('!!PUNTO.datos.ajustes.pin'))
        ok('sin errores en la consola', not errs, str(errs))
        await ctx.close()

        # ---------- datos de la versión 1 (solo en IndexedDB) ----------
        ctx = await nuevo_ctx(b); pg = await ctx.new_page(); errs2 = []; pg.on('pageerror', lambda e: errs2.append(str(e)))
        await pg.goto(U); await pg.wait_for_timeout(1500)
        await pg.evaluate("""(async () => { localStorage.clear(); const r = indexedDB.open('punto', 1); await new Promise(o => r.onsuccess = o);
          const v1 = { v: 1, ajustes: { moodle: 'https://moodlesanjose.sems.udg.mx/', pin: null, huella: null, ultimoRespaldo: null, bloqueoMin: 1, materias: ['Matemáticas', 'Química'] },
            tareas: [{ id: 'a', materia: 'Química', texto: 'De la versión 1', tipo: 'tarea', fecha: '2026-12-20', hecha: false, creada: 1 }], movs: [{ id: 'b', tipo: 'entrada', monto: 1900, cuenta: 'bienestar', categoria: 'Beca', nota: '', fecha: '2026-12-01', creado: 1 }], metas: [], personas: [],
            cuentas: [{ id: 'efectivo', nombre: 'Efectivo', inicial: 120 }, { id: 'bienestar', nombre: 'Tarjeta del Bienestar', inicial: 0 }, { id: 'mama', nombre: 'Con mi mamá', inicial: 0 }],
            categorias: { salida: ['Comida'], entrada: ['Beca'] } };
          await new Promise(o => { const t = r.result.transaction('datos', 'readwrite'); t.objectStore('datos').put(v1, 'todo'); t.oncomplete = o; }); })()""")
        await pg.reload(); await pg.wait_for_timeout(1500)
        ok('pasa los datos de la versión 1', '$2,020' in await pg.inner_text('#vista'), (await pg.inner_text('.w-dinero')))
        ok('…y crea la copia rápida', await pg.evaluate("!!localStorage.getItem('punto-datos')"))
        ok('…y la vibración queda prendida por omisión', await pg.evaluate('PUNTO.datos.ajustes.vibrar') is True)
        # copia rápida vieja frente a base más nueva: gana la base
        await pg.evaluate("""(async () => { const c = JSON.parse(localStorage.getItem('punto-datos')); c.t = 5; c.tareas = []; localStorage.setItem('punto-datos', JSON.stringify(c));
          const r = indexedDB.open('punto', 1); await new Promise(o => r.onsuccess = o); const v = await new Promise(o => { const q = r.result.transaction('datos').objectStore('datos').get('todo'); q.onsuccess = () => o(q.result); });
          v.t = 10; v.tareas[0].texto = 'La base es más nueva'; await new Promise(o => { const t = r.result.transaction('datos', 'readwrite'); t.objectStore('datos').put(v, 'todo'); t.oncomplete = o; }); })()""")
        await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.click('.barra [data-ir=tareas]'); await pg.wait_for_timeout(500)
        ok('si la base es más nueva, gana la base', 'La base es más nueva' in await pg.inner_text('#lista-pend'))
        # al revés: la copia rápida más nueva actualiza la base
        await pg.evaluate("""(() => { const c = JSON.parse(localStorage.getItem('punto-datos')); c.t = Date.now() + 1e6; c.tareas[0].texto = 'La copia es más nueva'; localStorage.setItem('punto-datos', JSON.stringify(c)); })()""")
        await pg.reload(); await pg.wait_for_timeout(1500)
        base = await pg.evaluate("""(async () => { const r = indexedDB.open('punto', 1); await new Promise(o => r.onsuccess = o); return await new Promise(o => { const q = r.result.transaction('datos').objectStore('datos').get('todo'); q.onsuccess = () => o(q.result.tareas[0].texto); }); })()""")
        ok('si la copia rápida es más nueva, se guarda en la base', base == 'La copia es más nueva', base)
        ok('sin errores (migración)', not errs2, str(errs2))
        await ctx.close()

        # ---------- movimiento reducido ----------
        ctx = await nuevo_ctx(b, reduced_motion='reduce'); pg = await ctx.new_page(); await pg.goto(U); await pg.wait_for_timeout(500)
        op = await pg.evaluate("getComputedStyle(document.querySelector('.widget')).opacity")
        ok('con "reducir movimiento" todo se ve de inmediato', op == '1', op)
        await ctx.close(); await b.close()
    malos = [n for n, c in RES if not c]
    print(f'\n{len(RES) - len(malos)} de {len(RES)} pasan' + (f' · fallan: {malos}' if malos else ''))
asyncio.run(main())
