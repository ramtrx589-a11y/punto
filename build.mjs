// Arma la app que se publica: una sola página con el estilo, el código y la fuente de puntos adentro,
// todo minificado, para que abra en una sola lectura. Uso: npm run build
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { transform } from 'esbuild';

const leer = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const fuente = readFileSync(new URL('fuentes/doto-punto.woff2', import.meta.url)).toString('base64');
const css = (await transform(leer('src/app.css').replace('url("fuentes/doto-punto.woff2")', `url(data:font/woff2;base64,${fuente})`), { loader: 'css', minify: true })).code.trim();
const js = (await transform(leer('src/app.js'), { loader: 'js', minify: true, target: 'es2020' })).code.trim();
const html = leer('src/index.html').replace('/*CSS*/', () => css).replace('/*JS*/', () => js.replace(/<\/script/gi, '<\\/script'))
  .replace(/\n\s*/g, '\n');
writeFileSync(new URL('index.html', import.meta.url), html);
const huella = createHash('sha256').update(html).update(leer('manifest.webmanifest')).update(leer('src/sw.js')).digest('hex').slice(0, 10);
writeFileSync(new URL('sw.js', import.meta.url), leer('src/sw.js').replace('__VERSION__', huella));
console.log(`index.html ${(html.length / 1024).toFixed(1)} KB · versión ${huella}`);
