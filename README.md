# Punto

App personal para el celular: tareas de la prepa, horario, calificaciones, tiempo de estudio, dinero (cuentas, deudas,
presupuesto, gastos fijos y metas), pendientes y cumpleaños. Funciona sin internet y todo se guarda solo en el celular.
Se instala desde Chrome con "Instalar app".

## Cómo está hecha

- `src/js/`: el código, dividido por tema. El número del nombre es el orden en que se junta:
  - `00-base` fechas y formatos · `01-datos` datos, guardado y cálculos de saldos · `02-efectos` avisos, vibración y animaciones
  - `03-navegacion` secciones, hojas de abajo y botón de atrás · `04-compartir` WhatsApp, Google Calendar, CSV y "Compartir a Punto"
  - `05-gestos` onda de puntos y deslizar tareas · `10-hoy` · `20-tareas` · `21-pendientes` · `22-horario` · `23-calificaciones`
  - `24-estudio` temporizador · `30-dinero` · `31-deudas` · `32-movimientos` · `33-presupuesto` · `34-fijos` · `40-cumples`
  - `06-matriz` la matriz Glyph de Hoy · `07-graficas` línea de puntos, tablas de datos y globos al tocar
  - `50-ajustes` ajustes y respaldo · `60-candado` PIN y huella · `70-resumen` estadísticas · `71-buscar` búsqueda en todo · `90-arranque` arranque y versión nueva
- `src/app.css`: el estilo. `src/index.html`: la página base. `src/sw.js`: el modo sin internet.
- `fuentes/doto-punto.woff2`: la fuente de puntos (Doto, licencia OFL en `fuentes/OFL-doto.txt`), recortada a los caracteres que usa la app.

## Cómo se publica un cambio

```
npm install        # solo la primera vez
npm run build      # arma index.html y sw.js
```

`npm run build` junta todos los archivos de `src/js/` dentro de una sola función, minifica, mete el estilo y la fuente
en un solo `index.html` (así abre en una sola lectura) y le pone a `sw.js` una versión nueva sacada del contenido.
Al subir los cambios a `main`, GitHub Pages publica. Desde la versión 5 la app se actualiza sola: al abrirla (también en la
pantalla del PIN) o al salir de ella si no estás escribiendo; mientras tanto queda una tarjeta en Hoy y el botón en Ajustes.

## Pruebas

Necesitan Python con Playwright (`pip install playwright` y `playwright install chromium`).

```
python -m http.server 8077          # en la carpeta del proyecto, en otra terminal
python pruebas/prueba_v2.py         # diseño, errores corregidos, botón de atrás, PIN, respaldo, sin internet
python pruebas/prueba_v3.py         # deudas, pendientes, buscar, ocultar cantidades, tamaño del texto
python pruebas/prueba_v4.py         # horario, calificaciones, estudio, presupuesto, fijos, WhatsApp, Calendar, CSV, gestos
python pruebas/prueba_v5.py http://localhost:8077/ [URL de la v4]   # matriz, transiciones, búsqueda, Resumen, compatibilidad con la v4
python pruebas/prueba_actualizacion.py   # que una versión nueva sí llegue a la app instalada (con y sin PIN); no necesita servidor
```

`prueba_v5.py` usa datos ficticios (`pruebas/datos-demo.mjs`, necesita Node). Si le pasas también la dirección de una copia de la versión 4,
comprueba que lo guardado en una versión abre igual en la otra.
