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
  - `08-copias` copias automáticas · `11-paneles` orden de los paneles y próximos 7 días · `25-necesito` calculadora de calificaciones
  - `26-traer-moodle` lee el calendario de Moodle (.ics) · `35-limites` límites por categoría y ritmo del mes · `52-avisos` avisos en el celular
  - `27-fotos` fotos en las tareas y su visor · `28-una-linea` anotar en una línea · `72-semana` la imagen de tu semana en puntos
  - `06-cielo` el cielo de Hoy · `09-paisajes` el paisaje de cada sección y los cuadros de Hoy · `73-anio` Tu año en Punto · `07-graficas` línea de puntos, tablas de datos y globos al tocar
  - `50-ajustes` ajustes y respaldo · `60-candado` PIN y huella · `70-resumen` estadísticas · `71-buscar` búsqueda en todo · `90-arranque` arranque y versión nueva
- `src/comun/agenda.js`: qué hay en cada día. Lo usan la app y `sw.js`, para que los avisos digan lo mismo que ves en Hoy.
- `src/app.css`: el estilo. `src/index.html`: la página base. `src/sw.js`: el modo sin internet y los avisos.
- `fuentes/doto-punto.woff2`: la fuente de puntos (Doto, licencia OFL en `fuentes/OFL-doto.txt`), recortada a los caracteres que usa la app.
- `fuentes/nube.webp` y `fuentes/via.webp`: las dos nebulosas (13 KB). Son propias: las dibuja `fuentes/texturas.html` con ruido, sin ninguna foto. `npm run build` las mete en la página.

## La galaxia (versión 10)

La app se ve desde el espacio. El fondo es la Vía Láctea en una capa fija (`body::before`), así que al bajar no se vuelve a pintar.
Cada tema tiene su color de nebulosa, igual en Hoy y en su sección (`--c-…` al principio de `app.css`; las tarjetas lo toman de `--tono`):

| Tema | Color |
|---|---|
| Tareas | azul |
| Personal | azul claro |
| Horario | celeste |
| Calificaciones y Estudio | lila y violeta |
| Dinero | turquesa |
| Cumpleaños | rosa |
| Meta | oro |

El rojo se queda para el sol, los exámenes y lo urgente. Cada cuadro de Hoy tiene la luz de su nebulosa de un lado (`--n1`, `--n2`) y sombra del lado del texto (`--n3`).
Si cambias un color, corre `SOLO=paneles,lectura python pruebas/prueba_v10.py`: mide en los pixeles que todo se siga leyendo.

«Tu mes, una galaxia»: cada estrella es un día, del centro (el día 1) hacia afuera; entre más brilla, más gastaste, y el aro marca hoy.

## Dónde quedan tus datos

- `localStorage` (`punto-datos`) e IndexedDB (`punto`, versión 1): tus datos. No subas esa versión: la app anterior ya no podría abrirlos.
- IndexedDB `punto-copias`: 14 copias del día y 6 de antes de reemplazar o borrar todo. Es otra base, así que una falla ahí no toca tus datos.
- IndexedDB `punto-fotos`: las fotos de tus tareas, a 1600 px y sin la ubicación que les pone la cámara. La tarea solo guarda sus nombres (`fotos`).
  Las que ya nadie usa se borran solas al día siguiente, menos las que todavía aparecen en una copia automática.
- IndexedDB `punto-avisos`: solo cuándo salió el último aviso.
- Lo nuevo de la versión 6 va en llaves nuevas (`limites`, `finales`, `moodle`, `ajustes.avisos`, `ajustes.paneles`). La versión 5 las conserva.
- El respaldo «Con fotos» las lleva en una llave aparte (`fotos`). Al cargarlo se pasan a su base y nunca se quedan entre tus datos.

Los avisos usan Periodic Background Sync: solo funcionan con Punto instalado desde Chrome, Chrome elige la hora y deja al menos 12 h entre uno y otro.

## Qué pasa al abrir

Para que abra rápido, lo primero que se dibuja es lo que cabe en la pantalla (el cielo y los cuadros), ya visible y con los números completos.
Las tarjetas de abajo entran justo después de ese primer dibujo (`trasDibujar` en `02-efectos`, `vHoy` en `10-hoy`).
El sol sube a su lugar con una sola rotación. En reposo solo se anima su brillo.
En Chrome 123 o más nuevo, `sw.js` registra una ruta fija: la página guardada se lee sin despertar antes el modo sin internet.

## El cielo de Hoy

El arco va de las 6:00 a las 19:30 y se estira si una clase empieza antes o acaba después. El sol va en la hora del celular y las partes gruesas
son las clases de hoy. De noche sale la luna con su fase, calculada con la vuelta promedio (se puede adelantar o atrasar medio día).
Las estrellas de en medio son las entregas de la semana: se prenden y se unen al entregarlas. Cada semana tiene su propio dibujo.
Deslizando el dedo se recorre el día; con teclado, las flechas mueven 15 min y Re Pág y Av Pág una hora. No cambia ningún dato.

## Un solo cielo para toda la app

Cada sección es un lugar distinto bajo el cielo de esa hora, con el sol o la luna en el mismo punto. Lo que se ve está hecho con tus datos:

| Sección | Lugar | Qué enseña |
|---|---|---|
| Tareas | estrellas | una por pendiente (hasta 16); mientras menos falta, más baja. Las de examen van en rojo |
| Personal | una base lunar | una casa por pendiente (hasta 12); se prende la luz al terminarlo |
| Horario | la órbita del día | las clases del día que elegiste |
| Calificaciones | montañas de otro planeta | una por materia (hasta 10); hay nieve desde la calificación con la que pasas |
| Dinero | un mar de estrellas | tu saldo de los últimos 30 días, con un velero solar en hoy; con las cantidades ocultas queda en calma |
| Cumpleaños | planetas | uno por persona (hasta 9); mientras menos falta, más grande y más abajo. El que sigue es rojo y trae anillo |
| Resumen | una ciudad | 14 días; una ventana prendida por entrega, pendiente o 25 min de estudio |
| Ajustes | las lunas | la fase de esta noche y de las seis que siguen, y cuándo es la llena |

Deslizando el dedo sobre el dibujo se lee cada cosa abajo; con teclado, las flechas, Inicio, Fin y Escape. No cambia ningún dato.
Los colores salen de la hora (`cieloEspacio`: arriba se pierden en lo oscuro y en el horizonte queda la atmósfera). De día las montañas, las casas y el agua son más oscuras que el cielo, y de noche más claras, para que siempre se distingan.
Los cuadros de Tareas, Cumpleaños, Dinero y Meta en Hoy son ventanas a esos lugares. El PIN y el reloj de estudio usan el mismo cielo: al estudiar, el sol baja según el tiempo que llevas.

## Tu año en Punto

Sale en Hoy del 15 de diciembre al 15 de enero y siempre está en Resumen. Se calcula al abrirlo con lo que ya anotaste: no guarda nada, menos
`ajustes.anioVisto` si lo quitas de Hoy. No enseña dinero, y la imagen para compartir (1080 × 1920) tampoco lleva tu nombre ni tus materias.
Una entrega cuenta el día en que la marcaste, y el mes más pesado es el que tenía más tareas y exámenes con esa fecha.

## Anotar en una línea

`entender(texto)` en `28-una-linea` recibe «gasté 45 en comida» y devuelve qué es y lo que encontró. Son reglas que corren en el celular, sin internet.
Lo que el texto no dice no se inventa: Punto propone lo seguro (hoy, tu primera cuenta, tu próxima clase de esa materia) y lo marca aparte,
y lo que falta sale en rojo. Nunca guarda hasta que tocas el botón. Para dictar se usa el micrófono del teclado.
Desde la consola se puede probar con `PUNTO.entender('examen de química el viernes')`.

## Movimiento

Solo se anima `transform`, `opacity`, `clip-path` y `filter`. Con «reducir movimiento» activado en el celular, todo cambia al instante.

| Qué | Cuándo | Qué comunica | Duración |
|---|---|---|---|
| El cuadro de Hoy se transforma en su tarjeta | al tocarlo, y de regreso | de dónde salió lo que abriste | 420 ms |
| Marcador de «Próximos 7 días» | al elegir un día | qué día estás viendo | 420 ms |
| Paneles que se reacomodan | al subirlos, bajarlos u ocultarlos | cuál cambió de lugar | 300 ms |
| Regla de puntos de la calculadora | al mover la meta | qué tan lejos estás | 180–300 ms |
| Tarea nueva | al guardarla o traerla de Moodle | dónde quedó | 420 ms |
| La galaxia del mes se forma del centro hacia afuera | al entrar a Hoy | que los días van en ese orden | 800 ms |
| El sol sube a su hora | al entrar a Hoy | qué tanto va del día | 900 ms |
| El sol viaja a su lugar y sube el paisaje | al cambiar de sección | que es el mismo cielo en otro lugar | 320 ms |
| El sol se mete detrás del paisaje | al bajar la página | que dejas atrás el encabezado | va con tu dedo |
| El sol del reloj de estudio | mientras estudias | cuánto falta | lo que dure el rato |
| El cielo cambia de color | al deslizar el dedo, y al soltarlo | la hora que estás viendo | 350–900 ms al regresar |
| Pantallas de Tu año | al pasar a la siguiente | que avanzas o regresas | 340–900 ms |
| Puntos de la ficha de una línea | al escribir | qué entendió Punto, qué propone y qué falta | 200–350 ms |
| La foto sale de su miniatura | al tocarla | cuál abriste | 300 ms |
| La imagen de la semana se enciende | al abrirla o cambiar de semana | que es otra semana | 480 ms |
| Medidores de límites y ritmo del mes | al entrar a Dinero | cuánto llevas | 300–500 ms cada uno |

Mientras el sol viaja entre secciones no debe tener otra animación encima: el navegador recalcularía toda la página en cada cuadro.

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
python pruebas/prueba_v5.py http://localhost:8077/ [URL de la v4]   # transiciones, búsqueda, Resumen, compatibilidad con la v4
python pruebas/prueba_v6.py http://localhost:8077/ [URL de la v5]   # copias, calculadora, límites, Moodle, avisos, paneles, arranque, compatibilidad con la v5
python pruebas/prueba_v7.py http://localhost:8077/ [URL de la v6]   # una línea, fotos, respaldo con fotos, tu semana, compatibilidad con la v6
python pruebas/prueba_v8.py http://localhost:8077/ [URL de la v7]   # el cielo, las estrellas de la semana, Tu año, compatibilidad con la v7
python pruebas/prueba_v9.py http://localhost:8077/ [URL de la v8]   # el paisaje de cada sección contra tus datos, colores a cada hora, compatibilidad con la v8
python pruebas/prueba_v10.py http://localhost:8077/ [URL de la v9]  # los paneles y su color, la galaxia del mes, contraste en pixeles de todas las pantallas, compatibilidad con la v9
python pruebas/prueba_actualizacion.py   # que una versión nueva sí llegue a la app instalada (con y sin PIN); no necesita servidor
```

`prueba_v5.py` usa datos ficticios (`pruebas/datos-demo.mjs`, necesita Node). Si le pasas también la dirección de una copia de la versión 4,
comprueba que lo guardado en una versión abre igual en la otra.
