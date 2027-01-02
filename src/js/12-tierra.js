  // ---------- LA TIERRA: gira de verdad atrás del horizonte ----------
  // Un solo lienzo WebGL, sin librerías, que se muda de pantalla en pantalla. Dibuja la mitad de arriba del planeta visto desde la órbita:
  // de día se ve la superficie, de noche se prenden las ciudades, y la orilla entre las dos sigue al sol del arco. Las nubes van por su cuenta.
  // Mapas: NASA (Blue Marble y Black Marble). Las nubes son propias. Mientras cargan (o si el celular no puede) queda la foto fija de abajo.
  const TIERRA = { ancho: .9, alto: .33, techo: .1, inclina: -4, lon: -97, razon: .4, nubes: 300 }; // medidas en anchos de lienzo; empieza con México al centro
  const VERTICE_T = `#version 300 es
out vec2 v; void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; v = q; gl_Position = vec4(q * 2. - 1., 0, 1); }`;
  const PLANETA_T = `#version 300 es
precision highp float; in vec2 v; out vec4 sale;
uniform sampler2D dia, noche, nubes; uniform vec4 forma; uniform vec3 sol; uniform vec2 giro; uniform float razon, inclina, alba, brillo, solx;
const float PI = 3.14159265, BANDA = 102.;
// longitud y latitud de un punto; du evita la raya que sale donde la vuelta se cierra
vec4 mapa(sampler2D t, vec3 p, float g){ float u = atan(p.x, p.z) / (2. * PI) + g, w = (90. - degrees(asin(clamp(p.y, -1., 1.)))) / BANDA, a = fract(u), b = fract(u + .5) - .5; return textureGrad(t, vec2(a, w), vec2(abs(dFdx(a)) < abs(dFdx(b)) ? dFdx(a) : dFdx(b), dFdx(w)) * .75, vec2(abs(dFdy(a)) < abs(dFdy(b)) ? dFdy(a) : dFdy(b), dFdy(w)) * .5); }
void main(){
  vec2 q = vec2((v.x - .5) / forma.x, (forma.z + forma.y - (1. - v.y) * razon) / -forma.y); q.y = -q.y;
  float r = length(q), px = fwidth(r), z = sqrt(max(0., 1. - r * r)), cubre = 1. - smoothstep(1. - px, 1. + px, r);
  vec3 n = vec3(q, z); float s = sin(inclina), c = cos(inclina); vec3 p = vec3(n.x, n.y * c + n.z * s, n.z * c - n.y * s);
  // luz: qué tan de frente le da el sol a este punto
  float l = dot(n, sol), luz = smoothstep(-.14, .86, l), borde = exp(-pow((l - .02) / .17, 2.));
  vec3 suelo = mapa(dia, p, giro.x).rgb; suelo *= suelo; float gris = dot(suelo, vec3(.3, .6, .1)); suelo = mix(vec3(gris), suelo, .95) * 2.3 + vec3(.004, .008, .016);
  float agua = smoothstep(.0, .05, suelo.b - suelo.r * 1.05), nube = mapa(nubes, p, giro.y).r, sombra = mapa(nubes, normalize(p + vec3(sol.x, .25, 0.) * -.012), giro.y).r;
  suelo = mix(suelo, vec3(.008, .03, .085) + suelo * .16, agua * .74); suelo *= 1. - .5 * sombra; vec3 h = normalize(sol + vec3(0., .35, 1.)); suelo += agua * (vec3(1., .93, .8) * pow(max(dot(n, h), 0.), 90.) * .1 + vec3(.3, .55, 1.) * pow(max(dot(n, h), 0.), 14.) * .02) * (1. - nube);
  vec3 color = mix(suelo, vec3(.93, .96, 1.), nube * .9) * luz; color = mix(color, color * vec3(1.5, .72, .42), borde * alba * .85);
  // de noche: las ciudades, tapadas en parte por las nubes, y apenas la luz de la luna
  float oscuro = 1. - smoothstep(-.1, .2, l), foco = mapa(noche, p, giro.x).r; foco *= foco; color += oscuro * (vec3(1., .7, .36) * foco * 3.4 * (1. - nube * .65) + (suelo * .09 + nube * .05) * vec3(.42, .56, 1.));
  // el aire: una orilla azul que se prende donde hay sol y se pone naranja donde está saliendo o metiéndose
  float rasante = pow(1. - z, 3.2), vive = smoothstep(-.32, .3, l), tibio = alba * exp(-pow((v.x - solx) / .34, 2.)); vec3 aire = mix(vec3(.2, .5, 1.), vec3(1., .46, .16), tibio * .85);
  color = mix(color, aire * (.12 + .95 * vive) , rasante * .72 * (.25 + .75 * vive)); color += aire * pow(1. - z, 9.) * (.1 + 1.15 * vive);
  float fuera = max(0., r - 1.) * forma.y, haz = (.1 + .9 * vive), gloria = exp(-pow((v.x - solx) / .16, 2.)) * brillo;
  vec3 cielo = aire * (exp(-fuera * 150.) * .95 + exp(-fuera * 34.) * .3) * haz + mix(vec3(1., .96, .88), vec3(1., .62, .3), alba) * gloria * exp(-fuera * 46.) * .55; cielo *= smoothstep(0., .075, (1. - v.y) * razon); color += mix(vec3(1., .96, .88), vec3(1., .62, .3), alba) * gloria * pow(1. - z, 7.) * .9;
  color = 1. - exp(-color * 1.8); cielo = 1. - exp(-cielo * 1.5); color = pow(color, vec3(.82)); cielo = pow(cielo, vec3(.9));
  float pie = 1. - smoothstep(razon * .56, razon * .985, (1. - v.y) * razon); sale = vec4(mix(cielo, color * pie, cubre), max(cubre, 0.)); sale.a = max(sale.a, max(cielo.r, max(cielo.g, cielo.b)) * (1. - cubre)); }`;
  function crearTierra(lienzo, imagenes, fuerte) {
    const g = lienzo.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: !fuerte }); if (!g) return null;
    const pieza = (tipo, texto) => { const s = g.createShader(tipo); g.shaderSource(s, texto); g.compileShader(s); return s; }, prog = g.createProgram(); g.attachShader(prog, pieza(g.VERTEX_SHADER, VERTICE_T)); g.attachShader(prog, pieza(g.FRAGMENT_SHADER, PLANETA_T)); g.linkProgram(prog);
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) { if (fuerte) console.log(g.getProgramInfoLog(prog), g.getShaderInfoLog(g.getAttachedShaders(prog)[1])); return null; }
    g.useProgram(prog); const u = n => g.getUniformLocation(prog, n), fino = g.getExtension('EXT_texture_filter_anisotropic');
    ['dia', 'noche', 'nubes'].forEach((n, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, i ? g.R8 : g.RGB8, i ? g.RED : g.RGB, g.UNSIGNED_BYTE, imagenes[i]); g.generateMipmap(g.TEXTURE_2D);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.REPEAT); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); if (fino) g.texParameterf(g.TEXTURE_2D, fino.TEXTURE_MAX_ANISOTROPY_EXT, 8); g.uniform1i(u(n), i); });
    const T = TIERRA, L = Object.fromEntries(['forma', 'sol', 'giro', 'razon', 'inclina', 'alba', 'brillo', 'solx'].map(n => [n, u(n)])); g.uniform4f(L.forma, T.ancho, T.alto, T.techo, 0); g.uniform1f(L.razon, T.razon); 
    // e: hacia dónde está el sol en grados (0 arriba, ±64 en el horizonte, 180 del otro lado), cuánto ha girado y cuánto de amanecer hay
    return { g, pinta(e) { const a = e.sol * Math.PI / 180, x = Math.sin(a) * .98, k = Math.cos(a), l = Math.hypot(x, .42, k); g.viewport(0, 0, lienzo.width, lienzo.height); g.uniform3f(L.sol, x / l, .42 * Math.max(-.3, Math.min(1, k + .5)) / l, k / l); g.uniform2f(L.giro, (T.lon + 180 - e.giro) / 360, (T.lon + 180 - e.giro * 1.22 + T.nubes) / 360); g.uniform1f(L.inclina, (T.inclina + e.cabeceo) * Math.PI / 180); g.uniform1f(L.alba, e.alba); g.uniform1f(L.brillo, e.brillo); g.uniform1f(L.solx, e.solx); g.drawArrays(g.TRIANGLES, 0, 3); } };
  }

  // De dónde viene la luz. Cada capa trae la suya: la app (la hora de verdad, o la que recorres con el dedo), el reloj de estudio y Tu año.
  // sol: 0 arriba, ±64 en el horizonte; de noche se va rápido al otro lado del planeta para que se prendan las ciudades
  function luzTierra(m, h) {
    const dia = m >= h.ini && m <= h.fin, noche = 1440 - h.fin + h.ini, va = ((m - h.fin + 1440) % 1440), cerca = Math.max(0, 1 - Math.min(Math.abs(m - h.ini), Math.abs(m - h.fin)) / 100), lejos = t => ARCO.lado + (180 - ARCO.lado) * (1 - Math.exp(-t / 45));
    return { sol: dia ? gradosSol(m, h) : va < noche / 2 ? lejos(va) : 360 - lejos(noche - va), alba: Math.min(1, cerca * 1.25), brillo: (dia ? .1 : 0) + .9 * cerca * cerca };
  }
  const luces = { app: null, reloj: null, anio: null }, MAPAS_T = ['dia', 'noche', 'nubes'], CAJA_T = 'punto-tierra-1', PASEO = -1.3; // PASEO: grados por segundo
  let tierra = null, lienzoT = null, casaT = null, giroT = 0, velT = 0, empujeT = 0, luzT = null, relojT = 0, cuadroT = 0, antesT = 0, seVeT = true, fallasT = 0, ojoT = null;
  // los mapas se guardan aparte de la versión: se bajan una sola vez y después abren sin internet
  async function mapaTierra(n) {
    const u = `fuentes/tierra-${n}.webp`; let caja = null, r = null; try { caja = await caches.open(CAJA_T); r = await caja.match(u); } catch (e) { /* sin memoria */ }
    if (!r) { r = await fetch(u); if (!r.ok) throw new Error(u); if (caja) caja.put(u, r.clone()).catch(() => {}); } return createImageBitmap(await r.blob());
  }
  async function prenderTierra() {
    if (tierra || lienzoT) return; const l = lienzoT = document.createElement('canvas'); l.className = 'tierra';
    try {
      const im = await Promise.all(MAPAS_T.map(mapaTierra)); tierra = crearTierra(l, im); im.forEach(x => x.close()); if (!tierra) throw new Error('sin 3D');
      l.addEventListener('webglcontextlost', e => { e.preventDefault(); if (casaT) casaT.classList.remove('viva'); ojoT.disconnect(); l.remove(); tierra = lienzoT = casaT = null; if (fallasT++ < 3) setTimeout(prenderTierra, 1500); });
      ojoT = new MutationObserver(ponerTierra); ['body', '#vista'].forEach(q => ojoT.observe($(q), { childList: true }));
      new IntersectionObserver(l => { seVeT = l[l.length - 1].isIntersecting; if (seVeT) moverTierra(); oirLadeo(); }).observe(l); ponerTierra();
    } catch (e) { if (lienzoT === l) lienzoT = null; tierra = null; } // se queda la foto fija
  }
  // el lienzo es uno solo: vive en la capa que se ve
  const capaTierra = () => ['#candado:not([hidden])', '#anio', '#enfoque:not([hidden])', '#vista'].map(q => $(`${q} .suelo:not(.lunar)`)).find(Boolean) || null;
  function ponerTierra() {
    if (!tierra) return; for (const q of ['#candado', '#enfoque']) { const e = $(q); if (e) ojoT.observe(e, { childList: true, attributes: true, attributeFilter: ['hidden'] }); } const casa = capaTierra(); if (casa === casaT && (!casa || lienzoT.parentNode === casa)) return; if (casaT && casaT !== casa) casaT.classList.remove('viva'); casaT = casa; if (!casa) return lienzoT.remove();
    const nueva = !lienzoT.isConnected && !antesT; casa.append(lienzoT); medirTierra(); if (!nueva) casa.classList.add('quieta-ya'); casa.classList.add('viva'); luzT = null; pintarTierra(); moverTierra();
  }
  function medirTierra() { if (!casaT) return; const w = Math.min(1440, Math.round(casaT.clientWidth * Math.min(2.25, devicePixelRatio || 1))), h = Math.round(w * TIERRA.razon); if (w && (lienzoT.width !== w || lienzoT.height !== h)) { lienzoT.width = w; lienzoT.height = h; } }
  function pintarTierra() {
    if (!tierra || !casaT || !lienzoT.width) return; const cual = casaT.closest('#anio') ? 'anio' : casaT.closest('#enfoque') ? 'reloj' : 'app', L = luces[cual]; if (!L) return;
    // en el reloj y en Tu año la luz llega de a poco; en Hoy va pegada al dedo
    if (!luzT || cual === 'app' || menosMov) luzT = { ...L }; else for (const k in L) luzT[k] += (L[k] - luzT[k]) * .07;
    tierra.pinta({ sol: luzT.sol, alba: luzT.alba, brillo: luzT.brillo, giro: giroT + (L.extra || 0) + ladeo.x * HONDO.gira, cabeceo: ladeo.y * HONDO.cabecea, solx: .5 + ladeo.x * HONDO.sol / casaT.clientWidth + Math.sin(Math.max(-90, Math.min(90, luzT.sol > 180 ? luzT.sol - 360 : luzT.sol)) * Math.PI / 180) * .46 });
  }
  // en reposo va a unos 30 cuadros por segundo; con el dedo encima o al cambiar de lugar, a 60: así el dedo siempre tiene prioridad
  function moverTierra() { if (cuadroT || !tierra) return; if (relojT) { if (cieloHora === null && Math.abs(empujeT) < 2) return; clearTimeout(relojT); relojT = 0; } else antesT = 0; cuadroT = requestAnimationFrame(pasoTierra); }
  function pasoTierra(t) {
    cuadroT = 0; if (!tierra || !casaT || !seVeT || document.hidden) return;
    if (antesT && t - antesT < 12) { cuadroT = requestAnimationFrame(pasoTierra); return; }
    const dt = antesT ? Math.min(.1, (t - antesT) / 1000) : 0; antesT = t; velT += (PASEO - velT) * Math.min(1, dt * 1.4); empujeT *= Math.exp(-dt * 2.6);
    if (!menosMov) giroT = (giroT + (velT + empujeT) * dt) % 360; pintarTierra(); if (menosMov) return;
    if (cieloHora !== null || Math.abs(empujeT) > 1.5) cuadroT = requestAnimationFrame(pasoTierra); else relojT = setTimeout(() => { relojT = 0; cuadroT = requestAnimationFrame(pasoTierra); }, 24);
  }
  // al cambiar de sección el planeta gira un poco más rápido, como si fueras a otro lugar
  const empujarTierra = lado => { if (menosMov) return; empujeT = 46 * lado; moverTierra(); };
  const alumbrar = (cual, luz) => { luces[cual] = luz; if (menosMov) pintarTierra(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) moverTierra(); });
  addEventListener('resize', () => { if (tierra && casaT) { medirTierra(); pintarTierra(); } });
