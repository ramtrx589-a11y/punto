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
  - `06-cielo` el cielo de Hoy · `12-tierra` el planeta que gira · `13-ladeo` el cielo que se mueve al inclinar el celular · `09-paisajes` el paisaje de cada sección y los cuadros de Hoy · `73-anio` Tu año en Punto · `07-graficas` línea de puntos, tablas de datos y globos al tocar
  - `50-ajustes` ajustes y respaldo · `60-candado` PIN y huella · `53-android` la conexión con la app de Android · `54-respaldo-solo` el respaldo de cada semana (solo en la app de Android) · `70-resumen` estadísticas · `71-buscar` búsqueda en todo · `90-arranque` arranque y versión nueva
- `src/comun/agenda.js`: qué hay en cada día. Lo usan la app y `sw.js`, para que los avisos digan lo mismo que ves en Hoy.
- `src/app.css`: el estilo. `src/index.html`: la página base. `src/sw.js`: el modo sin internet y los avisos.
- `fuentes/doto-punto.woff2`: la fuente de puntos (Doto, licencia OFL en `fuentes/OFL-doto.txt`), recortada a los caracteres que usa la app.
- `fuentes/arte.html`: dibuja los planetas, la superficie de la luna y la galaxia. Es arte propio: sale de ruido y de calcular la luz.
  Con `?solo=gigante` (o `mundos`, `suelo`, `galaxia`) dibuja una sola. `build.mjs` las mete adentro de `index.html`, así que abren sin internet.

## El diseño: negro, un punto rojo y el cielo de verdad (versión 12)

Los paneles, los textos y los botones son negro, blanco y gris con un solo color: el rojo (`--rojo-punto`; `--rojo` para texto). Marca hoy, lo que sigue o lo urgente, y nada más.
Todo el demás color está en el cielo: el azul del mar y del aire, el naranja de cuando sale o se mete el sol y las luces de las ciudades. `prueba_v11.py` lo revisa en los pixeles de todas las pantallas.

**Dónde estás.** Lo que está en el cielo (Hoy, Tareas, Horario, Dinero, Cumpleaños, el PIN, el reloj y Tu año) se ve desde la órbita, con la Tierra abajo.
Lo que se construye (`EN_LA_LUNA`: Personal, Calificaciones y Resumen) está parado en la luna, con la Tierra chiquita arriba.

**El planeta** (`12-tierra.js`) es un solo lienzo WebGL sin librerías que se muda de pantalla en pantalla:

- Gira despacio y da un empujón al cambiar de sección. Las nubes van por su cuenta. La luz sale del mismo arco que el sol de Hoy (`luzTierra`), así que de noche se prenden las ciudades.
- En reposo se dibuja a unos 30 cuadros por segundo y con el dedo encima a 60. Se detiene si no se ve, si la app está en segundo plano y con movimiento reducido.
- Al abrir está la foto fija (`tierra.webp`, viene adentro de `index.html`). Los mapas (270 KB) se piden después de dibujar la app y se guardan en su propia caja (`punto-tierra-1`), que las versiones nuevas no borran.
  Sin mapas, sin WebGL o si el celular lo dibuja sin tarjeta de video, se queda la foto fija.
- Si cambias los mapas, cambia también el número de la caja en `12-tierra.js` y en `src/sw.js`.

**Los cuadros de Hoy** llevan un letrero, un número, una línea de texto y un solo dibujo arriba a la derecha:

- «Cumpleaños» es la luna: se llena conforme se acerca el siguiente y ese día está llena.
- «Meta» es un eclipse: la corona encendida es justo lo que llevas ahorrado.
- «Estudio» es un pulsar: una línea por día de la semana, más alta entre más estudiaste; la roja es hoy.
- «Tu mes»: cada estrella es un día, del centro (el día 1) hacia afuera. Entre más brilla, más gastaste; la roja es la de más gasto y el aro es hoy.

No guardes imágenes en variables de CSS (`--algo: url(…)`): el navegador las vuelve a leer en cada cuadro al deslizar el dedo por el cielo y se traba.

**Imágenes de la NASA.** El día, la noche y la luna salen de imágenes públicas, preparadas con `fuentes/tierra.html` (ahí dice cuáles y cómo). Las nubes son propias.
Créditos: NASA Earth Observatory (Blue Marble: Next Generation) · Black Marble: NASA's Goddard Space Flight Center / NASA Earth Observatory, Joshua Stevens, con datos de Miguel Román · NASA's Scientific Visualization Studio (CGI Moon Kit). La NASA no patrocina ni avala esta app.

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
El sol sube a su lugar con una sola rotación. En reposo solo se animan su brillo, las estrellas y el planeta, que se enciende hasta que la app ya se dibujó.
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
| Calificaciones | montañas | una por materia (hasta 10); hay nieve desde la calificación con la que pasas |
| Dinero | una línea de luz sobre la Tierra | tu saldo de los últimos 30 días, con el punto rojo en hoy; con las cantidades ocultas queda en calma |
| Cumpleaños | planetas | uno por persona (hasta 9); mientras menos falta, más grande y más abajo. El que sigue es rojo y trae anillos |
| Resumen | una ciudad | 14 días; una ventana prendida por entrega, pendiente o 25 min de estudio |
| Ajustes | las lunas | la fase de esta noche y de las seis que siguen, y cuándo es la llena |

Deslizando el dedo sobre el dibujo se lee cada cosa abajo; con teclado, las flechas, Inicio, Fin y Escape. No cambia ningún dato.
La hora solo cambia cuánta luz hay en el horizonte (`cieloNegro`). La luz sale de donde está el sol y se pone roja cuando sale o se mete (`resplandor`).
Al inclinar el celular, el cielo tiene fondo: las estrellas lejanas se recorren más, las cercanas menos, el sol o la luna apenas, y la Tierra no se recorre, gira un poco (así siempre llega a las dos orillas). El centro es como lo traes agarrado y se acomoda solo; el temblor de la mano se ignora. El sensor solo se escucha con el cielo a la vista, no se usa si pediste menos movimiento y se apaga en Ajustes, en «Cielo con profundidad» (`13-ladeo`).
Los cuadros de Tareas, Cumpleaños, Dinero y Meta en Hoy llevan lo principal de esos lugares. El PIN y el reloj de estudio usan el mismo cielo: al estudiar, el sol empieza atrás del reloj y baja según el tiempo que llevas.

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
| Las estrellas del mes salen del centro hacia afuera | al entrar a Hoy | que los días van en ese orden | 800 ms |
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

Hasta la versión 11, como una de cada 10 veces Chrome cambiaba de versión sin que la app se enterara, o no dejaba entrar a la nueva, y había que abrirla otra vez.
Desde la 12 la app lo nota y se pone al día sola (`revisarVersion` y `usarNueva` en `90-arranque`), sin interrumpirte si estás escribiendo y con un seguro para no recargar en círculo.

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
python pruebas/prueba_v11.py http://localhost:8077/ [URL de la v9]  # un solo color en toda la app, los paneles, el arte, la luz sobre la superficie, la galaxia del mes, contraste en pixeles, compatibilidad con la v9
python pruebas/prueba_v12.py http://localhost:8077/ [URL de la v11] # el planeta: gira, luz a cada hora, foto fija de respaldo, sin internet, batería, que las versiones nuevas lleguen solas, contraste en pixeles, compatibilidad con la v11
python pruebas/prueba_v13.py http://localhost:8077/ [URL de la v12] # el cielo al inclinar el celular: fondo, centro, temblor, batería, de lado, compatibilidad con la v12
python pruebas/prueba_actualizacion.py   # que una versión nueva sí llegue a la app instalada (con y sin PIN); no necesita servidor
```

`prueba_v5.py` usa datos ficticios (`pruebas/datos-demo.mjs`, necesita Node). Si le pasas también la dirección de una copia de la versión 4,
comprueba que lo guardado en una versión abre igual en la otra.
