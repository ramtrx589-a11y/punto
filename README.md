# Punto

App personal para el celular: tareas de la prepa, dinero (entradas, salidas y metas de ahorro) y cumpleaños.
Funciona sin internet y todo se guarda solo en el celular. Se instala desde Chrome con "Instalar app".

## Cómo está hecha

- `src/index.html`, `src/app.css`, `src/app.js`: el código que se edita.
- `src/sw.js`: el modo sin internet.
- `fuentes/doto-punto.woff2`: la fuente de puntos (Doto, licencia OFL en `fuentes/OFL-doto.txt`), recortada a los caracteres que usa la app.

## Cómo se publica un cambio

```
npm install        # solo la primera vez
npm run build      # arma index.html y sw.js
```

`npm run build` junta el estilo, el código y la fuente en un solo `index.html` minificado (así abre en una sola lectura)
y le pone a `sw.js` una versión nueva sacada del contenido. Al subir esos dos archivos a `main`, GitHub Pages publica
y la app del celular muestra "Hay una versión nueva de Punto" con el botón Actualizar.
