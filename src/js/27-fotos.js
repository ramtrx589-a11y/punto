  // ---------- FOTOS EN LAS TAREAS ----------
  // Las fotos viven en su propia base ("punto-fotos"); la tarea solo guarda sus nombres (t.fotos). Así tus datos siguen
  // pesando lo mismo, abrir Punto no las lee y una versión anterior conserva la lista aunque no sepa enseñarlas.
  // Cada foto se achica a 1600 px antes de guardarla y se vuelve a escribir, con lo que pierde la ubicación que le pone la cámara.
  const LADO_FOTO = 1600, LADO_MINI = 240, HAY_FOTOS = 'punto-fotos-hay';
  let bdFotosP = null, eligiendoFoto = false, tFotos = [];
  let tElige = 0; addEventListener('focus', () => { clearTimeout(tElige); tElige = setTimeout(() => { eligiendoFoto = false; }, 4000); }); // por si el celular no avisa que cancelaste
  const bdFotos = () => bdFotosP || (bdFotosP = new Promise(ok => {
    try {
      const r = indexedDB.open('punto-fotos', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('fotos', { keyPath: 'id' });
      r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null);
    } catch (e) { ok(null); }
  }));
  const enFotos = hacer => bdFotos().then(b => new Promise(ok => {
    if (!b) return ok(false);
    try { const t = b.transaction('fotos', 'readwrite'); hacer(t.objectStore('fotos')); t.oncomplete = () => ok(true); t.onerror = t.onabort = () => ok(false); } catch (e) { ok(false); }
  }));
  const leerFotos = ids => bdFotos().then(b => (!b || !ids.length ? [] : new Promise(ok => {
    try { const t = b.transaction('fotos'), s = t.objectStore('fotos'), l = ids.map(id => s.get(id)); t.oncomplete = () => ok(l.map(q => q.result).filter(Boolean)); t.onerror = t.onabort = () => ok([]); } catch (e) { ok([]); }
  })));
  const hayFotos = () => { try { return !!localStorage.getItem(HAY_FOTOS); } catch (e) { return true; } };
  const marcarHayFotos = () => { try { localStorage.setItem(HAY_FOTOS, '1'); } catch (e) { /* sin espacio: se revisa siempre */ } };
  const idsFotos = d => (d.tareas || []).flatMap(t => t.fotos || []);

  // ---------- guardar una ----------
  async function guardarFoto(archivo) {
    const url = URL.createObjectURL(archivo), img = new Image();
    try {
      img.src = url; await img.decode().catch(() => { throw new Error('formato'); });
      const nw = img.naturalWidth, nh = img.naturalHeight, k = Math.min(1, LADO_FOTO / Math.max(nw, nh)), w = Math.max(1, Math.round(nw * k)), h = Math.max(1, Math.round(nh * k));
      const lienzo = (a, b, pinta) => { const c = document.createElement('canvas'); c.width = a; c.height = b; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, a, b); x.imageSmoothingQuality = 'high'; pinta(x); return c; };
      const jpg = (c, q) => new Promise((ok, mal) => c.toBlob(b => (b ? ok(b) : mal(new Error('formato'))), 'image/jpeg', q));
      const g = lienzo(w, h, x => x.drawImage(img, 0, 0, w, h)), m = Math.min(w, h), chica = lienzo(LADO_MINI, LADO_MINI, x => x.drawImage(g, (w - m) / 2, (h - m) / 2, m, m, 0, 0, LADO_MINI, LADO_MINI));
      const foto = { id: uid(), t: Date.now(), w, h, grande: await jpg(g, .82), chica: await jpg(chica, .8) };
      if (!(await enFotos(s => s.put(foto)))) throw new Error('espacio');
      marcarHayFotos(); miniURL.set(foto.id, URL.createObjectURL(foto.chica)); return foto.id;
    } finally { URL.revokeObjectURL(url); }
  }
  // ---------- miniaturas ----------
  const miniURL = new Map(); // id → dirección de la miniatura ya leída (null: esa foto no está en este celular)
  const mini = (id, i, n) => `<button type="button" class="foto${miniURL.get(id) ? ' ya' : miniURL.has(id) ? ' no-esta' : ''}" data-foto="${id}" aria-label="Ver foto ${i + 1} de ${n}">${miniURL.get(id) ? `<img src="${miniURL.get(id)}" alt="">` : ''}</button>`;
  async function pintarMinis(raiz) {
    const faltan = [...new Set($$('[data-foto]:not(.ya)', raiz).map(b => b.dataset.foto))].filter(id => !miniURL.has(id));
    if (faltan.length) { const hay = await leerFotos(faltan); hay.forEach(f => miniURL.set(f.id, URL.createObjectURL(f.chica))); faltan.forEach(id => { if (!miniURL.has(id)) miniURL.set(id, null); }); }
    $$('[data-foto]:not(.ya)', raiz).forEach(b => { const u = miniURL.get(b.dataset.foto); if (u) { b.innerHTML = `<img src="${u}" alt="">`; b.classList.add('ya', 'llega'); } else b.classList.add('no-esta'); });
  }
  const filaFotos = t => (t.fotos && t.fotos.length ? `<span class="fotos-fila">${t.fotos.slice(0, 4).map((id, i) => mini(id, i, t.fotos.length)).join('')}${t.fotos.length > 4 ? `<span class="tenue">+${t.fotos.length - 4}</span>` : ''}</span>` : '');

  // ---------- botones para tomar o elegir ----------
  // "Tomar foto" abre la cámara directo; "Elegir" abre tus fotos. Son dos porque Android ya no junta las dos opciones.
  const campoFotos = ids => `<div class="fotos">${fotosHtml(ids)}</div>`;
  const fotosHtml = ids => `${ids.map((id, i) => mini(id, i, ids.length)).join('')}<span class="fotos-mas"${ids.length >= MAX_FOTOS ? ' hidden' : ''}><label class="btn-chico">Tomar foto<input class="sr-only" type="file" accept="image/*" capture="environment"></label><label class="btn-chico">Elegir<input class="sr-only" type="file" accept="image/*" multiple></label></span>`;
  function conectarFotos(caja, ids, alCambiar = () => {}, quien = '') {
    const pintar = () => { caja.innerHTML = fotosHtml(ids); pintarMinis(caja); };
    pintarMinis(caja);
    caja.addEventListener('click', e => {
      if (e.target.matches('input[type=file]')) { clearTimeout(tElige); eligiendoFoto = true; return; }
      const b = e.target.closest('[data-foto]'); if (b) abrirVisor(ids, b.dataset.foto, b, () => { alCambiar(); if (caja.isConnected) pintar(); }, quien);
    });
    caja.addEventListener('cancel', () => { eligiendoFoto = false; }, true);
    caja.addEventListener('change', async e => {
      if (!e.target.matches('input[type=file]')) return; e.stopPropagation(); eligiendoFoto = false;
      const todos = [...e.target.files], caben = todos.slice(0, MAX_FOTOS - ids.length); if (!caben.length) return;
      const mas = $('.fotos-mas', caja); if (mas) { mas.classList.add('ocupado'); mas.insertAdjacentHTML('beforebegin', '<span class="foto espera" role="status"><span class="sr-only">Guardando la foto</span></span>'.repeat(caben.length)); }
      let mal = '';
      for (const a of caben) try { ids.push(await guardarFoto(a)); alCambiar(); } catch (x) { mal = x.message; }
      if (caja.isConnected) pintar(); vibra(10);
      if (mal) error(mal === 'espacio' ? 'No cupo la foto. Libera espacio en tu celular.' : 'No pude leer esa imagen. Prueba con otra foto.');
      else if (todos.length > caben.length) aviso(`Caben ${MAX_FOTOS} fotos por tarea. Guardé las primeras.`);
    });
  }

  // ---------- ver en grande ----------
  let visorAbierto = false, cerrarVisor = () => {};
  async function abrirVisor(ids, cual, desde, alCambiar, quien = '') {
    if (visorAbierto) return; const fotos = await leerFotos(ids); let i = fotos.findIndex(f => f.id === cual);
    if (i < 0) return aviso('Esa foto no está en este celular. Tal vez el respaldo se guardó sin fotos.');
    const v = document.createElement('div'), urls = fotos.map(f => URL.createObjectURL(f.grande)), tapados = [...document.body.children].filter(x => x.id !== 'aviso' && !x.inert);
    v.id = 'visor'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Fotos de la tarea');
    v.innerHTML = `<div class="visor-pista" tabindex="0" role="group" aria-label="Fotos. Flechas para moverte, Enter para acercar">${fotos.map((f, k) => `<div class="visor-hoja"><img src="${urls[k]}" width="${f.w}" height="${f.h}" alt="Foto ${k + 1}${quien ? ` de ${esc(quien)}` : ''}"></div>`).join('')}</div>
      <div class="visor-barra"><button class="icono-btn" data-v="cerrar" aria-label="Cerrar">${ICO.abajo}</button><span id="visor-n" role="status">${i + 1} de ${fotos.length}</span><span><button class="btn-chico" data-v="compartir">Compartir</button><button class="btn-chico" data-v="borrar">Borrar</button></span></div>`;
    document.body.append(v); tapados.forEach(x => { x.inert = true; }); visorAbierto = true; historial();
    const pista = $('.visor-pista', v), hojas = $$('.visor-hoja', v); pista.scrollLeft = i * pista.clientWidth; $('[data-v=cerrar]', v).focus({ preventScroll: true });
    // la foto sale de su miniatura: se ve de dónde viene
    if (!menosMov && desde && desde.isConnected) { const a = desde.getBoundingClientRect(), im = $('img', hojas[i]), b = im.getBoundingClientRect(), k = Math.max(a.width / b.width, a.height / b.height), sx = (b.width - a.width / k) / 2, sy = (b.height - a.height / k) / 2;
      if (b.width) im.animate([{ transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${k})`, clipPath: `inset(${sy}px ${sx}px round ${14 / k}px)` }, { transform: 'none', clipPath: 'inset(0px 0px round 0px)' }], { duration: 300, easing: 'cubic-bezier(.2,.9,.2,1)' }); }
    let ts = 0; pista.addEventListener('scroll', () => { clearTimeout(ts); ts = setTimeout(() => { i = Math.max(0, Math.min(fotos.length - 1, Math.round(pista.scrollLeft / pista.clientWidth))); $('#visor-n', v).textContent = `${i + 1} de ${fotos.length}`; }, 60); }, { passive: true });
    const acercar = (h, fx, fy) => { const on = h.classList.toggle('zoom'); pista.classList.toggle('quieto', on); if (on) { h.scrollLeft = fx * h.scrollWidth - h.clientWidth / 2; h.scrollTop = fy * h.scrollHeight - h.clientHeight / 2; } };
    const tecla = e => {
      if (e.key === 'Escape') { e.stopPropagation(); return cerrarVisor(); }
      if (e.key === 'Enter' && document.activeElement === pista) { e.preventDefault(); return acercar(hojas[i], .5, .5); }
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], z = $('.zoom', v); if (!d) return; e.preventDefault();
      if (z) z.scrollBy({ left: d[0] * 90, top: d[1] * 90 }); else if (d[0]) pista.scrollBy({ left: d[0] * pista.clientWidth, behavior: menosMov ? 'auto' : 'smooth' });
    };
    document.addEventListener('keydown', tecla, true);
    cerrarVisor = () => {
      if (!visorAbierto) return; visorAbierto = false; document.removeEventListener('keydown', tecla, true); tapados.forEach(x => { x.inert = false; }); v.classList.add('sale'); historial();
      const volver = desde && desde.isConnected ? desde : $(`[data-foto="${cual}"]`); if (volver) volver.focus({ preventScroll: true });
      setTimeout(() => { v.remove(); urls.forEach(u => URL.revokeObjectURL(u)); }, menosMov ? 0 : 220);
    };
    v.onclick = e => {
      const b = e.target.closest('[data-v]'), h = e.target.closest('.visor-hoja');
      if (!b) { // tocar la foto la acerca donde tocaste; otra vez, regresa (con dos dedos también se puede)
        if (!h || e.target.tagName !== 'IMG') return; const r = e.target.getBoundingClientRect(); return acercar(h, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      }
      if (b.dataset.v === 'cerrar') return cerrarVisor();
      if (b.dataset.v === 'compartir') return compartirArchivo(`punto-foto-${iso(new Date(fotos[i].t))}.jpg`, fotos[i].grande, 'image/jpeg', quien || 'Foto de Punto').catch(x => { if (x.name !== 'AbortError') aviso('No se pudo compartir.'); });
      const id = fotos[i].id, k = ids.indexOf(id); if (k < 0) return; ids.splice(k, 1); cerrarVisor(); vibra(8); alCambiar();
      aviso('Foto borrada.', { texto: 'Deshacer', accion: () => { ids.splice(Math.min(k, ids.length), 0, id); alCambiar(); } });
    };
  }

  // ---------- limpieza ----------
  // Borra las fotos que ya nadie usa: ni tus tareas, ni las copias automáticas (que aún pueden regresarlas), ni lo que estás escribiendo.
  // Si algo no se pudo leer, no borra nada.
  async function limpiarFotos() {
    if (!hayFotos()) return 0;
    const b = await bdFotos(), c = await bdCopias(); if (!b || !c) return 0;
    const todo = (base, tabla) => new Promise((ok, mal) => { const q = base.transaction(tabla).objectStore(tabla).getAll(); q.onsuccess = () => ok(q.result); q.onerror = () => mal(q.error); });
    try {
      const [fotos, copias] = await Promise.all([todo(b, 'fotos'), todo(c, 'copias')]), usadas = new Set([...idsFotos(D), ...copias.flatMap(x => idsFotos(x.datos || {})), ...tFotos]);
      const sobran = fotos.filter(f => !usadas.has(f.id) && Date.now() - f.t > 864e5); // las de hoy se quedan: tal vez vas a tocar "Deshacer" o sigues escribiendo
      if (sobran.length && !(await enFotos(s => sobran.forEach(f => s.delete(f.id))))) return 0;
      return sobran.length;
    } catch (e) { return 0; }
  }

  // ---------- respaldo ----------
  const aTexto = blob => new Promise((ok, mal) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = () => mal(l.error); l.readAsDataURL(blob); });
  const deTexto = s => { const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(s || '')); if (!m) return null; try { return new Blob([deB64(m[2])], { type: m[1] }); } catch (e) { return null; } };
  const pesoTxt = n => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} KB`);
  async function fotosParaRespaldo() {
    const r = {}; for (const f of await leerFotos([...new Set(idsFotos(D))])) r[f.id] = { t: f.t, w: f.w, h: f.h, grande: await aTexto(f.grande), chica: await aTexto(f.chica) };
    return r;
  }
  // mete las fotos de un respaldo; devuelve cuántas entraron, o -1 si no cupieron
  async function traerFotos(obj) {
    const l = Object.entries(obj && typeof obj === 'object' ? obj : {}).map(([id, f]) => f && { id: idOk(id), t: num(f.t) || Date.now(), w: num(f.w), h: num(f.h), grande: deTexto(f.grande), chica: deTexto(f.chica) }).filter(f => f && f.grande && f.chica);
    if (!l.length) return 0;
    if (!(await enFotos(s => l.forEach(f => s.put(f))))) return -1;
    marcarHayFotos(); l.forEach(f => { if (!miniURL.get(f.id)) miniURL.delete(f.id); }); return l.length;
  }
  const borrarFotos = () => (hayFotos() ? enFotos(s => s.clear()).then(ok => { if (ok) { miniURL.forEach(u => u && URL.revokeObjectURL(u)); miniURL.clear(); try { localStorage.removeItem(HAY_FOTOS); } catch (e) { /* nada */ } } return ok; }) : Promise.resolve(true));
  // Con fotos el archivo pesa bastante más, así que se elige. Sin fotos guardadas, ni se pregunta.
  async function hojaRespaldo() {
    const fotos = await leerFotos([...new Set(idsFotos(D))]); if (!fotos.length) return respaldar(false);
    const peso = fotos.reduce((n, f) => n + (f.grande.size + f.chica.size) * 4 / 3, 0), solo = new Blob([JSON.stringify(D)]).size;
    abrirHoja(`<h3>Guardar respaldo</h3><p class="tenue">Tienes ${fotos.length} ${fotos.length === 1 ? 'foto' : 'fotos'} en tus tareas. Con ellas el archivo pesa más; sin ellas, si cambias de celular se quedan atrás las fotos, pero no tus tareas.</p>
      <div class="acciones"><button class="btn" id="r-con">Con fotos (${pesoTxt(peso + solo)})</button><button class="btn sec" id="r-sin">Sin fotos (${pesoTxt(solo)})</button></div>`, c => {
      const va = con => async e => { e.target.disabled = true; await respaldar(con); cerrarHoja(); }; $('#r-con', c).onclick = va(true); $('#r-sin', c).onclick = va(false);
    });
  }
