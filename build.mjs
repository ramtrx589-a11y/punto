// Arma la app que se publica: una sola página con el estilo, el código y la fuente de puntos adentro,
// todo minificado, para que abra en una sola lectura. Uso: npm run build
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { transform } from 'esbuild';

const leer = f => readFileSync(new URL(f, import.meta.url), 'utf8');
// la letra de puntos y el arte propio (fuentes/arte.html) van adentro, para que abran sin internet
const TIPO = { woff2: 'font/woff2', webp: 'image/webp', svg: 'image/svg+xml' }, adentro = s => s.replace(/fuentes\/[\w-]+\.(woff2|webp|svg)/g, (f, ext) => `data:${TIPO[ext]};base64,${readFileSync(new URL(f, import.meta.url)).toString('base64')}`);
const css = (await transform(adentro(leer('src/app.css')), { loader: 'css', minify: true })).code.trim();
// el código vive en src/js/ dividido por tema; aquí se junta en orden dentro de una sola función (comparten variables)
const partes = readdirSync(new URL('src/js/', import.meta.url)).filter(f => f.endsWith('.js')).sort();
const fuenteJs = `// Punto: tareas de la prepa, dinero y cumpleaños. Todo se guarda en este celular, sin servidor.
(() => {
'use strict';
${leer('src/comun/agenda.js')}
${partes.map(f => `// ===== ${f} =====\n` + leer('src/js/' + f)).join('\n')}
})();`;
// huella del código para mostrarla en Ajustes (así se sabe qué versión tiene el celular)
const versionApp = createHash('sha256').update(fuenteJs).update(leer('src/app.css')).digest('hex').slice(0, 7);
const js = (await transform(fuenteJs.replace('__VERSION_APP__', versionApp), { loader: 'js', minify: true, target: 'es2020' })).code.trim();
const html = adentro(leer('src/index.html')).replace('/*CSS*/', () => css).replace('/*JS*/', () => js.replace(/<\/script/gi, '<\\/script'))
  .replace(/\n\s*/g, '\n');
writeFileSync(new URL('index.html', import.meta.url), html);
// el service worker lleva adentro el mismo módulo de agenda que la app, para que los avisos digan lo mismo que ves en Hoy
const sw = leer('src/sw.js').replace('/*AGENDA*/', () => leer('src/comun/agenda.js').replace(/^ {2}/gm, ''));
const huella = createHash('sha256').update(html).update(leer('manifest.webmanifest')).update(sw).digest('hex').slice(0, 10);
writeFileSync(new URL('sw.js', import.meta.url), sw.replace('__VERSION__', huella));
console.log(`index.html ${(html.length / 1024).toFixed(1)} KB · versión ${huella}`);
