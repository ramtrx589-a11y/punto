"""Prueba de cómo le llega una versión nueva de Punto a la app instalada (service worker real, perfil persistente).
Publica la versión actual ("A"), luego una copia con una marca ("B", como un push a GitHub Pages) y revisa que le llegue al
usuario: con PIN, sin PIN, sin interrumpir lo que está escribiendo, y el paso único de la v4 a la v5.
Necesita haber corrido `npm run build`. Uso: python pruebas/prueba_actualizacion.py"""
import asyncio, re
import base64, hashlib, http.server, json, os, shutil, socketserver, subprocess, sys, tempfile, threading
from playwright.async_api import async_playwright

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = []
def ok(nombre, cond, extra=''):
    RES.append((nombre, bool(cond))); print(('PASA ' if cond else 'FALLA') + ' · ' + nombre + (f' — {extra}' if extra else ''))

SITIO = tempfile.mkdtemp(prefix='punto-sitio-')
def publicar(marca=None, html=None, sw=None):
    """Copia lo compilado al "servidor" (como GitHub Pages). Con marca, cambia index.html y la versión de sw.js, como un push."""
    for f in os.listdir(SITIO):
        p = os.path.join(SITIO, f); shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
    for f in ['index.html', 'sw.js', 'manifest.webmanifest']: shutil.copy(os.path.join(RAIZ, f), SITIO)
    shutil.copytree(os.path.join(RAIZ, 'icons'), os.path.join(SITIO, 'icons'))
    if html is not None: open(os.path.join(SITIO, 'index.html'), 'w', encoding='utf-8').write(html)
    if sw is not None: open(os.path.join(SITIO, 'sw.js'), 'w', encoding='utf-8').write(sw)
    if marca:
        h = open(os.path.join(SITIO, 'index.html'), encoding='utf-8').read().replace('<title>Punto</title>', f'<title>Punto</title><meta name="marca" content="{marca}">', 1)
        for v in set(re.findall('"([0-9a-f]{7})"', h)): h = h.replace(v, 'bbbbbbb')  # el número de versión también cambia, como en una publicación de verdad
        open(os.path.join(SITIO, 'index.html'), 'w', encoding='utf-8').write(h)
        s = open(os.path.join(SITIO, 'sw.js'), encoding='utf-8').read()
        s = re.sub(r"const VERSION = 'punto-[^']+'", f"const VERSION = 'punto-{marca}'", s)
        open(os.path.join(SITIO, 'sw.js'), 'w', encoding='utf-8').write(s)

class Silencio(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'  # conexiones que se quedan abiertas: con una por archivo, en Windows a veces se atora
    def __init__(self, *a, **k): super().__init__(*a, directory=SITIO, **k)
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), Silencio); srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
U = f'http://127.0.0.1:{srv.server_address[1]}/'

def datos(con_pin):
    d = {'v': 1, 't': 1, 'ajustes': {'nombre': 'Valle'}, 'tareas': [], 'movs': [], 'personas': []}
    if con_pin:
        sal = base64.b64encode(os.urandom(16)).decode()
        d['ajustes']['pin'] = {'sal': sal, 'hash': base64.b64encode(hashlib.pbkdf2_hmac('sha256', b'1234', base64.b64decode(sal), 150000, 32)).decode()}
    return json.dumps(d)

async def main():
    async with async_playwright() as p:
        async def instalar(con_pin, html=None, sw=None):
            publicar(html=html, sw=sw); perfil = tempfile.mkdtemp(prefix='punto-perfil-')
            ctx = await p.chromium.launch_persistent_context(perfil, viewport={'width': 412, 'height': 915}, is_mobile=True, has_touch=True, locale='es-MX')
            pg = ctx.pages[0] if ctx.pages else await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(U); await pg.evaluate(f"localStorage.setItem('punto-datos', {json.dumps(datos(con_pin))})")
            await pg.reload(); await pg.wait_for_timeout(5000)           # el service worker se registra en reposo
            await pg.reload(); await pg.wait_for_timeout(1200)
            return ctx, pg, perfil, errs
        marca = lambda pg: pg.evaluate("document.querySelector('meta[name=marca]')?.content || 'A'")
        async def llega_b(pg, ms=9000):
            try: await pg.wait_for_function("document.querySelector('meta[name=marca]')?.content === 'B'", timeout=ms); return True
            except Exception: return False
        salir = "Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'))"

        # 1) Con PIN: la versión nueva se instala sola mientras está la pantalla del PIN (sin escribir nada)
        ctx, pg, perfil, errs = await instalar(True)
        ok('con PIN, la app instalada abre en la pantalla del candado', not await pg.evaluate("document.querySelector('#candado').hidden"))
        publicar('B'); await pg.goto(U)
        ok('con PIN: lo publicado llega solo al abrir, sin tocar nada', await llega_b(pg), await marca(pg))
        ok('…y vuelve a pedir el PIN (no se salta el candado)', await pg.evaluate("!document.querySelector('#candado').hidden"))
        ok('sin errores (1)', not errs, str(errs[:2])); await ctx.close()

        # 2) Sin PIN, usando la app: tarjeta fija en Hoy y se instala al salir de la app
        ctx, pg, perfil, errs = await instalar(False)
        await pg.wait_for_function("navigator.serviceWorker.controller !== null")
        await pg.wait_for_timeout(5000)  # que la app termine de registrarse con la versión A (si no, ella sola encuentra la B al registrarse)
        publicar('B'); await pg.click('#a-ajustes'); await pg.wait_for_timeout(600)
        ok('Ajustes muestra la versión instalada', bool(await pg.evaluate("/\\(([0-9a-f]{7})\\)/.test(document.querySelector('#vista').textContent)")))
        await pg.click('#buscar-version'); await pg.wait_for_timeout(4000)
        av = await pg.evaluate("""(() => { const a = document.querySelector('#aviso'), r = a.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { t: a.textContent, ver: a.classList.contains('ver'), tapado: !!e && !a.contains(e) }; })()""")
        ok('"Buscar" descarga la versión nueva y lo avisa sin que nada lo tape', 'versión nueva' in av['t'] and av['ver'] and not av['tapado'], str(av))
        ok('…y el botón de Ajustes cambia a "Actualizar"', (await pg.inner_text('#buscar-version')).strip() == 'Actualizar')
        await pg.click('.barra [data-ir=hoy]'); await pg.wait_for_timeout(700)
        ok('en Hoy queda una tarjeta fija para actualizar (no se va a los 6 s)', await pg.locator('.nueva-version #actualizar').count() == 1)
        await pg.wait_for_timeout(6500)
        ok('…y sigue ahí después de 6 s', await pg.locator('.nueva-version').count() == 1)
        # escribiendo un gasto, salir de la app NO recarga (no se pierde lo escrito)
        await pg.click('#btn-mas'); await pg.wait_for_timeout(500); await pg.click('[data-n=salida]'); await pg.wait_for_timeout(800); await pg.fill('#v-monto', '85.50')
        await pg.evaluate(salir); await pg.wait_for_timeout(2500)
        m, v = await marca(pg), (await pg.input_value('#v-monto') if await pg.locator('#v-monto').count() else '(sin hoja)')
        ok('si estás escribiendo, salir de la app no la recarga', m == 'A' and v == '85.50', f'{m} · {v}')
        await pg.click('.hoja-cerrar'); await pg.wait_for_timeout(600)
        await pg.evaluate(salir)
        ok('sin nada abierto, al salir de la app se instala en segundo plano', await llega_b(pg))
        ok('después de actualizar ya no sale la tarjeta', await pg.locator('.nueva-version').count() == 0)
        ok('sin errores (2)', not errs, str(errs[:2])); await ctx.close()

        # 3) "Actualizar ahora" en la tarjeta de Hoy
        ctx, pg, perfil, errs = await instalar(False)
        publicar('B'); await pg.click('#a-ajustes'); await pg.wait_for_timeout(500); await pg.click('#buscar-version'); await pg.wait_for_timeout(4000)
        await pg.click('.barra [data-ir=hoy]'); await pg.wait_for_timeout(600)
        if await pg.locator('#actualizar').count(): await pg.click('#actualizar')
        ok('"Actualizar ahora" instala la versión nueva', await llega_b(pg)); await ctx.close()

        # 4) De la versión 4 (la que tienes instalada) a esta: hace falta cerrar la app por completo UNA vez
        try:
            html4 = subprocess.run(['git', '-C', RAIZ, 'show', 'd53fe9b:index.html'], capture_output=True, text=True, check=True).stdout
            sw4 = subprocess.run(['git', '-C', RAIZ, 'show', 'd53fe9b:sw.js'], capture_output=True, text=True, check=True).stdout
        except Exception: html4 = None
        if html4:
            ctx, pg, perfil, errs = await instalar(True, html=html4, sw=sw4)
            publicar('B')  # la versión nueva (esta, con marca)
            await pg.goto(U); await pg.wait_for_timeout(6000)
            ok('v4 con PIN: abrir la app descarga la nueva pero no la aplica (el error que tenías)', await marca(pg) == 'A')
            await ctx.close()
            ctx = await p.chromium.launch_persistent_context(perfil, viewport={'width': 412, 'height': 915}, is_mobile=True, has_touch=True)
            pg = ctx.pages[0] if ctx.pages else await ctx.new_page(); await pg.goto(U); await pg.wait_for_timeout(2500)
            ok('…cerrarla por completo y abrirla otra vez instala la nueva (paso único)', await marca(pg) == 'B')
            await ctx.close()
    srv.shutdown(); shutil.rmtree(SITIO, ignore_errors=True)
    malos = [n for n, c in RES if not c]
    print(f'\n{len(RES) - len(malos)} de {len(RES)} pasan' + (f' · fallan: {malos}' if malos else ''))
asyncio.run(main())
