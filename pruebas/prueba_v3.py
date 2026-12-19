"""Pruebas de Punto v3: deudas con abonos, buscar, ocultar cantidades, tamaño del texto y pendientes personales."""
import os, tempfile, asyncio, json, sys
from playwright.async_api import async_playwright
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'prueba_v2.py')).read()
CONTRASTE = src.split('CONTRASTE = r"""')[1].split('"""')[0]
INIT = src.split('INIT = """')[1].split('"""')[0]
U = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8077/'
RES = []
def ok(n, c, extra=''):
    RES.append((n, bool(c))); print(('PASA ' if c else 'FALLA') + ' · ' + n + (f' — {extra}' if extra else ''))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2.6, is_mobile=True, has_touch=True, locale='es-MX', timezone_id='America/Mexico_City', accept_downloads=True)
        await ctx.add_init_script(INIT)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('ERR ' + str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append('CON ' + m.text))
        await pg.goto(U); await pg.wait_for_timeout(1500)
        saldos = lambda: pg.evaluate("[...document.querySelectorAll('.cuenta b')].map(b => b.textContent)")
        espera = lambda ms=500: pg.wait_for_timeout(ms)

        # saldo inicial: 500 en Efectivo
        await pg.click('#a-ajustes'); await espera(400); await pg.click('[data-cta=efectivo]'); await espera(450); await pg.fill('#c-ini', '500'); await pg.click('#c-ok'); await espera(600)
        await pg.click('.barra [data-ir=dinero]'); await espera(700)
        ok('tarjeta de deudas vacía con explicación', 'Anota cuando le prestes' in await pg.inner_text('#deudas'))

        # ---------- me deben ----------
        await pg.click('[data-nueva-deuda=meDeben]'); await espera(500)
        ok('el formulario dice "¿Quién te debe?"', '¿Quién te debe?' in await pg.inner_text('#hoja'))
        await pg.fill('#d-quien', 'Toño'); await pg.fill('#d-monto', '200'); await pg.click('#d-cuenta .pastilla >> nth=0'); await pg.fill('#d-nota', 'para el camión')
        await pg.click('#d-ok'); await espera(900)
        s1 = await saldos()
        ok('prestar 200 de Efectivo baja el saldo a $300', s1[0] == '$300', str(s1))
        ok('aparece en deudas con "te debe"', 'Toño' in await pg.inner_text('#deudas') and 'te debe' in await pg.inner_text('#deudas'))
        ok('resumen: te deben $200', '$200' in await pg.inner_text('#deudas .resumen'))
        ok('el movimiento sale como "Le prestaste a Toño"', 'Le prestaste a Toño' in await pg.inner_text('#vista'))
        ok('prestar no cuenta como gasto del mes', '$0' in await pg.inner_text('.resumen >> nth=1'), await pg.inner_text('.resumen >> nth=1'))
        # abono parcial
        await pg.click('[data-deuda]'); await espera(500)
        ok('detalle muestra lo que falta en grande', (await pg.inner_text('.deuda-falta')).strip() == '$200')
        await pg.click('#v-pago'); await espera(800)
        await pg.fill('#a-monto', '250'); await pg.click('#a-ok'); await espera(300)
        ok('no deja cobrar más de lo que falta', 'Solo falta $200' in await pg.inner_text('#aviso'))
        await pg.fill('#a-monto', '50'); await pg.click('#a-ok'); await espera(900)
        s2 = await saldos()
        ok('el abono de 50 entra a Efectivo ($350)', s2[0] == '$350', str(s2))
        ok('falta $150 de $200', '$150' in await pg.inner_text('#deudas') and 'de $200' in await pg.inner_text('#deudas'))
        # editar con monto menor a lo pagado
        await pg.click('[data-deuda]'); await espera(500); await pg.click('#v-editar'); await espera(800)
        await pg.fill('#d-monto', '30'); await pg.click('#d-ok'); await espera(300)
        ok('no deja poner un monto menor a lo ya pagado', 'no puede ser menor' in await pg.inner_text('#aviso'))
        await pg.fill('#d-monto', '300'); await pg.click('#d-ok'); await espera(900)
        ok('editar el monto ajusta también el préstamo en la cuenta ($250)', (await saldos())[0] == '$250', str(await saldos()))
        # pagar todo
        await pg.click('[data-deuda]'); await espera(500); await pg.click('#v-pago'); await espera(800)
        await pg.click('#a-todo'); await pg.click('#a-ok'); await espera(900)
        ok('pagar todo la marca saldada', 'ya te pagó todo' in await pg.inner_text('#aviso') and 'Saldadas (1)' in await pg.inner_text('#deudas'))
        ok('al saldarse, Efectivo vuelve a $500', (await saldos())[0] == '$500', str(await saldos()))
        # quitar un pago desde el detalle
        await pg.click('#deudas summary'); await espera(300); await pg.click('#deudas details [data-deuda]'); await espera(500)
        await pg.click('[data-quita] >> nth=0'); await espera(500)
        ok('quitar un pago reabre la deuda', 'Falta' in await pg.inner_text('#hoja') and await pg.evaluate("PUNTO.datos.movs.filter(m => m.tipo === 'cobro').length") == 1)
        await pg.click('#aviso button'); await espera(600)
        ok('deshacer regresa el pago', await pg.evaluate("PUNTO.datos.movs.filter(m => m.tipo === 'cobro').length") == 2)
        await pg.go_back(); await espera(500)

        # ---------- debo, sin mover dinero, con fecha límite ----------
        ayer = await pg.evaluate("(() => { const d = new Date(); d.setDate(d.getDate() - 3); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); })()")
        manana = await pg.evaluate("(() => { const d = new Date(); d.setDate(d.getDate() + 1); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); })()")
        await pg.click('[data-nueva-deuda=debo]'); await espera(500)
        ok('el formulario dice "¿A quién le debes?"', '¿A quién le debes?' in await pg.inner_text('#hoja'))
        await pg.fill('#d-quien', 'Mi mamá'); await pg.fill('#d-monto', '80'); await pg.click('#d-cuenta .pastilla:has-text("No movió dinero")')
        await pg.fill('#d-nota', 'tacos'); await pg.fill('#d-limite', manana); await pg.click('#d-ok'); await espera(900)
        ok('deuda sin mover dinero no cambia saldos', (await saldos())[0] == '$500')
        ok('resumen: debes $80 en rojo', '$80' in await pg.inner_text('#deudas .resumen'))
        await pg.click('#deudas [data-deuda]:has-text("Mi mamá")'); await espera(500); await pg.click('#v-pago'); await espera(800)
        await pg.fill('#a-monto', '30'); await pg.click('#a-cuenta .pastilla >> nth=0'); await pg.click('#a-ok'); await espera(900)
        ok('pagarle 30 de Efectivo baja a $470', (await saldos())[0] == '$470', str(await saldos()))
        ok('el pago sale como "Le pagaste a Mi mamá"', 'Le pagaste a Mi mamá' in await pg.inner_text('#vista'))
        # una vencida
        await pg.click('[data-nueva-deuda=meDeben]'); await espera(500); await pg.fill('#d-quien', 'Beto'); await pg.fill('#d-monto', '100')
        await pg.fill('#d-fecha', await pg.evaluate("(() => { const d = new Date(); d.setDate(d.getDate() - 10); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); })()"))
        await pg.fill('#d-limite', ayer); await pg.click('#d-ok'); await espera(900)
        ok('la vencida sale en rojo con "Venció"', 'Venció' in await pg.inner_text('#deudas'))
        await pg.click('[data-nueva-deuda=meDeben]'); await espera(500); await pg.fill('#d-quien', 'X'); await pg.fill('#d-monto', '10'); await pg.fill('#d-limite', ayer)
        await pg.fill('#d-fecha', await pg.evaluate("(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); })()"))
        await pg.click('#d-ok'); await espera(300)
        ok('valida que pagar-antes no sea antes del préstamo', 'no puede ser antes' in await pg.inner_text('#aviso'))
        await pg.go_back(); await espera(500)
        # borrar deuda devuelve saldos, deshacer
        antes = await saldos()
        await pg.click('#deudas [data-deuda]:has-text("Beto")'); await espera(500); await pg.click('#v-borrar'); await espera(700)
        ok('borrar la deuda de Beto regresa los $100 que salieron de Efectivo', (await saldos())[0] == '$470', f'{antes} → {await saldos()}')
        await pg.click('#aviso button'); await espera(600)
        ok('deshacer la regresa', 'Beto' in await pg.inner_text('#deudas'))

        # ---------- Hoy ----------
        await pg.click('.barra [data-ir=hoy]'); await espera(900)
        hoytxt = await pg.inner_text('#vista')
        ok('Hoy avisa cobros y pagos que vencen', 'Cobros y pagos' in hoytxt and 'Beto te debe' in hoytxt and 'Le debes a Mi mamá' in hoytxt)
        ok('widget de dinero dice cuánto te deben y debes', 'te deben' in await pg.inner_text('.widget[data-va=dinero]') and 'debes $50' in await pg.inner_text('.widget[data-va=dinero]'))

        # ---------- buscar ----------
        await pg.click('.barra [data-ir=dinero]'); await espera(500)
        await pg.click('[data-mov=salida]'); await espera(450); await pg.fill('#v-monto', '45'); await pg.click('#v-cat .pastilla >> nth=0'); await pg.fill('#v-nota', 'Tacos al pastor con Ángel'); await pg.click('#v-ok'); await espera(800)
        await pg.click('#buscar'); await espera(500)
        ok('el buscador abre con el cursor listo', await pg.evaluate("document.activeElement.id") == 'b-texto')
        await pg.fill('#b-texto', 'angel tacos'); await espera(400)
        ok('busca sin acentos y con varias palabras', await pg.locator('#b-lista .mov').count() == 1 and 'gastaste $45' in await pg.inner_text('#b-resumen'))
        await pg.fill('#b-texto', 'toño'); await espera(400)
        ok('encuentra los movimientos de una persona', await pg.locator('#b-lista .mov').count() == 3, str(await pg.locator('#b-lista .mov').count()))
        await pg.fill('#b-texto', 'zzzz'); await espera(400)
        ok('dice cuando no encuentra nada', 'No encontré' in await pg.inner_text('#b-resumen'))
        await pg.fill('#b-texto', '45'); await espera(400)
        await pg.click('#b-lista .mov >> nth=0'); await espera(900)
        ok('tocar un resultado abre el movimiento', await pg.input_value('#v-monto') == '45')
        await pg.go_back(); await espera(500)

        # ---------- ocultar cantidades ----------
        await pg.click('#ojo'); await espera(700)
        txt = await pg.inner_text('#vista')
        ok('el ojo tapa todas las cantidades en Dinero', '$•••' in txt and '$470' not in txt and '$4' not in txt.replace('$•••', ''), txt[:120])
        await pg.click('.barra [data-ir=hoy]'); await espera(900)
        ok('…y en Hoy', '$•••' in await pg.inner_text('.w-dinero') and '$' not in (await pg.inner_text('#vista')).replace('$•••', ''))
        await pg.reload(); await espera(1200)
        ok('sigue oculto después de cerrar la app', '$•••' in await pg.inner_text('.w-dinero'))
        await pg.click('#ojo'); await espera(900)
        ok('el ojo las vuelve a mostrar', '$•••' not in await pg.inner_text('#vista'))

        # ---------- pendientes personales ----------
        await pg.click('#btn-mas'); await espera(500); await pg.click('[data-n=pendiente]'); await espera(900)
        ok('+ → Pendiente abre la lista personal con el cursor', await pg.evaluate("document.activeElement.id") == 'pe-texto' and 'sel' in await pg.get_attribute('#t-lista [data-v=personal]', 'class'))
        await pg.fill('#pe-texto', 'Comprar cadena para la bici'); await pg.click('#pe-anotar'); await espera(700)
        await pg.fill('#pe-texto', 'Ir por el uniforme'); await pg.click('#pe-fechas [data-v]:has-text("Mañana")'); await pg.press('#pe-texto', 'Enter'); await espera(700)
        filas = await pg.locator('#lista-personal .tarea').all_inner_texts()
        ok('los que tienen fecha van primero', len(filas) == 2 and 'uniforme' in filas[0], str(filas))
        ok('el segmento cuenta los pendientes', 'Personal · 2' in await pg.inner_text('#t-lista'))
        await pg.locator('#lista-personal .tarea >> nth=0').locator('.palomita').click(); await espera(1300)
        ok('marcar uno lo pasa a Hechos', 'Hechos (1)' in await pg.inner_text('#vista'))
        await pg.click('#t-lista [data-v=prepa]'); await espera(600)
        ok('el segmento regresa a tareas de la prepa', await pg.locator('#t-anotar').count() == 1)
        await pg.click('.barra [data-ir=hoy]'); await espera(800)
        ok('Hoy muestra tus pendientes', 'Comprar cadena' in await pg.inner_text('#vista'))
        await pg.click('[data-lista=personal]'); await espera(700)
        ok('"Ver todos" abre la lista personal', await pg.locator('#pe-anotar').count() == 1)
        await pg.click('summary:has-text("Hechos")'); await pg.click('#pe-limpiar'); await espera(600)
        ok('borrar los hechos', await pg.evaluate('PUNTO.datos.pendientes.length') == 1)
        await pg.click('#aviso button'); await espera(500)
        ok('deshacer los regresa', await pg.evaluate('PUNTO.datos.pendientes.length') == 2)
        await pg.click('#lista-personal .mas-op'); await espera(500); await pg.fill('#pe-e-texto', 'Comprar cadena y aceite'); await pg.click('#pe-e-ok'); await espera(600)
        ok('editar un pendiente', 'cadena y aceite' in await pg.inner_text('#lista-personal'))

        # ---------- tamaño del texto ----------
        for letra in ('chica', 'grande'):
            await pg.click('.barra [data-ir=hoy]'); await espera(400); await pg.click('#a-ajustes'); await espera(500)
            await pg.click(f'#letra [data-v={letra}]'); await espera(500)
            z = await pg.evaluate("getComputedStyle(document.body).zoom")
            ok(f'letra {letra} aplica la escala', z == ('0.9' if letra == 'chica' else '1.12'), z)
            await pg.set_viewport_size({'width': 360, 'height': 780})
            for v in ['hoy', 'tareas', 'dinero', 'gente']:
                await pg.click(f'.barra [data-ir={v}]'); await espera(800)
                o = await pg.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
                c = await pg.evaluate(CONTRASTE, '#vista *, .barra *')
                ok(f'{v} con letra {letra} a 360px: nada se sale, buen contraste', o <= 0 and not c, f'{o}px {c}')
            await pg.set_viewport_size({'width': 412, 'height': 915})
        await pg.reload(); await espera(1000)
        ok('el tamaño se queda al volver a abrir', await pg.evaluate("document.documentElement.dataset.letra") == 'grande')
        await pg.click('#btn-mas'); await espera(500); await pg.click('[data-n=deuda]'); await espera(900)
        ok('contraste del formulario de deuda', not await pg.evaluate(CONTRASTE, '#hoja *'), str(await pg.evaluate(CONTRASTE, '#hoja *')))
        ok('la hoja cabe a lo ancho con letra grande', await pg.evaluate("(() => { const p = document.querySelector('.hoja-panel'); return p.scrollWidth <= p.clientWidth; })()"))
        await pg.go_back(); await espera(400)
        await pg.click('#a-ajustes'); await espera(400); await pg.click('#letra [data-v=normal]'); await espera(300)

        # ---------- respaldo con todo ----------
        async with pg.expect_download() as d: await pg.click('#resp')
        dl = await d.value; datos = json.load(open(await dl.path()))
        ok('el respaldo trae deudas y pendientes', len(datos['deudas']) == 3 and len(datos['pendientes']) == 2)
        await pg.set_input_files('#cargar', await dl.path()); await espera(600)
        ok('al cargar dice cuántas deudas y pendientes trae', '3 deudas, 2 pendientes' in await pg.inner_text('#hoja'))
        await pg.click('#si'); await espera(900)
        await pg.click('.barra [data-ir=dinero]'); await espera(700)
        ok('saldos iguales después de cargar el respaldo', (await saldos())[0] == '$325', str(await saldos()))
        ok('sin errores en la consola', not errs, str(errs))
        await b.close()
    malos = [n for n, c in RES if not c]
    print(f'\n{len(RES) - len(malos)} de {len(RES)} pasan' + (f' · fallan: {malos}' if malos else ''))
asyncio.run(main())
