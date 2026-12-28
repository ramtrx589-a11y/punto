  // ---------- LÍMITE POR CATEGORÍA ----------
  // «Comida: $600 al mes». Igual que el presupuesto, solo cuenta gastos del mes en curso.
  function gastoPorCategoria(mes = mesActual()) {
    const r = new Map(); D.movs.forEach(m => { if (m.tipo === 'salida' && m.fecha.slice(0, 7) === mes) r.set(m.categoria, (r.get(m.categoria) || 0) + m.monto); }); return r;
  }
  function estadoLimites() {
    const g = gastoPorCategoria();
    return Object.entries(D.limites).map(([cat, tope]) => { const gastado = Math.round((g.get(cat) || 0) * 100) / 100; return { cat, tope, gastado, queda: Math.round((tope - gastado) * 100) / 100, pct: gastado / tope }; }).sort((a, b) => b.pct - a.pct);
  }
  // medidor redondo de puntos, como el anillo del teléfono: se prende un punto por cada 1/24 gastado
  const PUNTOS_MED = 24;
  function medidor(p) {
    const n = p > 0 ? Math.max(1, Math.min(PUNTOS_MED, Math.round(p * PUNTOS_MED))) : 0; let s = '';
    for (let i = 0; i < PUNTOS_MED; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / PUNTOS_MED; s += `<circle class="${i < n ? `on${p >= 1 || (p >= .8 && i >= PUNTOS_MED * .8) ? ' r' : ''}` : ''}" cx="${(32 + 27 * Math.cos(a)).toFixed(1)}" cy="${(32 + 27 * Math.sin(a)).toFixed(1)}" r="2.7" style="--k:${i}"/>`; }
    return `<svg class="medidor" viewBox="0 0 64 64" aria-hidden="true">${s}<text x="32" y="37" text-anchor="middle">${p > 9.99 ? '999' : Math.round(p * 100)}%</text></svg>`;
  }
  const textoQueda = x => (x.queda < 0 ? `te pasaste por ${pesos(-x.queda)}` : x.queda === 0 ? 'ya no te queda nada' : `te quedan ${pesos(x.queda)}`);
  function tarjetaLimites() {
    const l = estadoLimites(); if (!l.length) return '';
    return `<section class="tarjeta" id="limites"><h2>Límites por categoría <button id="lim-ed">Cambiar</button></h2>
      <div class="limites">${l.map(x => `<button class="limite ${x.pct >= 1 ? 'lleno' : ''}" data-lim="${esc(x.cat)}">${medidor(x.pct)}<span><b>${esc(x.cat)}</b><small class="${x.queda < 0 ? 'rojo' : ''}">${textoQueda(x)}</small><small>de ${pesos(x.tope)}</small></span></button>`).join('')}</div></section>`;
  }
  function conectarLimites() {
    $$('#lim-ed, #lim-poner').forEach(b => b.onclick = () => hojaLimites());
    $$('[data-lim]').forEach(b => b.onclick = () => hojaLimites(b.dataset.lim));
  }
  function hojaLimites(foco) {
    const cats = [...new Set([...D.categorias.salida, ...Object.keys(D.limites)])], h = hoyD();
    // de ayuda: lo que gastaste en promedio en los 3 meses pasados (solo los meses en que anotaste algo)
    const meses = [1, 2, 3].map(i => iso(new Date(h.getFullYear(), h.getMonth() - i, 1)).slice(0, 7)).filter(m => D.movs.some(x => x.tipo === 'salida' && x.fecha.slice(0, 7) === m)), g = meses.map(gastoPorCategoria);
    const prom = c => (g.length ? g.reduce((s, x) => s + (x.get(c) || 0), 0) / g.length : 0);
    abrirHoja(`<h3>Límites por categoría</h3><p class="tenue">Cuánto quieres gastar como máximo al mes en cada una. Deja vacía la que no quieras limitar.</p>
      <div class="lim-lista">${cats.map((c, i) => { const p = prom(c); return `<label class="lim-fila" for="lim-${i}"><span>${esc(c)}${p >= 1 ? `<small>Gastas unos ${pesos(Math.round(p))} al mes</small>` : ''}</span><input class="campo" id="lim-${i}" data-cat="${esc(c)}" inputmode="decimal" placeholder="Sin límite" value="${D.limites[c] || ''}" autocomplete="off"></label>`; }).join('')}</div>
      <p class="tenue" id="lim-suma" role="status"></p>
      <div class="acciones"><button class="btn" id="lim-ok">Guardar</button></div>`, c => {
      const campos = $$('[data-cat]', c), suma = () => {
        const t = campos.reduce((s, i) => s + (leerMonto(i.value) || 0), 0), tot = D.presupuesto.total;
        $('#lim-suma', c).textContent = !t ? '' : tot ? `Suman ${pesos(t)} de tu presupuesto de ${pesos(tot)}${t > tot ? ': es más de lo que quieres gastar en total' : ''}.` : `Suman ${pesos(t)} al mes.`; };
      suma(); campos.forEach(i => i.oninput = suma);
      if (foco) setTimeout(() => { const i = campos.find(x => x.dataset.cat === foco); if (i && hojaAbierta) { i.focus({ preventScroll: true }); i.scrollIntoView({ block: 'center' }); } }, 420);
      $('#lim-ok', c).onclick = e => {
        const nuevo = {};
        for (const i of campos) { const s = i.value.trim(); if (!s) continue; const v = leerMonto(s); if (!(v >= 0)) { i.focus(); return error(`Revisa la cantidad de ${i.dataset.cat}.`); } if (v > 0) nuevo[i.dataset.cat] = v; }
        const antes = D.limites, n = Object.keys(nuevo).length; D.limites = nuevo; guardar(); vibra(12); if (n) chispas(e.target); cerrarHoja();
        aviso(n ? `${n === 1 ? 'Un límite guardado' : `${n} límites guardados`}.` : 'Sin límites por categoría.', { texto: 'Deshacer', accion: () => { D.limites = antes; guardar(); refrescar(); } });
        setTimeout(refrescar, 340);
      };
    });
  }
  // lo que queda de una categoría contando un gasto que se está escribiendo (m0: el que se edita, para no contarlo dos veces)
  function topeCon(cat, fecha, monto, m0) {
    const tope = D.limites[cat]; if (!tope || !fecha || fecha.slice(0, 7) !== mesActual()) return null;
    let gastado = gastoPorCategoria().get(cat) || 0; if (m0 && m0.id && m0.tipo === 'salida' && m0.categoria === cat && m0.fecha.slice(0, 7) === mesActual()) gastado -= m0.monto;
    gastado += monto > 0 ? monto : 0; return { cat, tope, gastado, queda: Math.round((tope - gastado) * 100) / 100, pct: gastado / tope };
  }
  // ritmo del mes: un punto por día con lo que llevas gastado, y hacia dónde vas si sigues igual
  function graficaRitmo(p) {
    const h = hoyD(), dias = new Date(h.getFullYear(), h.getMonth() + 1, 0).getDate(), d0 = h.getDate(), mes = mesActual(); if (!p || d0 < 3 || !p.gastado) return '';
    const porDia = Array(dias).fill(0); D.movs.forEach(m => { if (m.tipo === 'salida' && m.fecha.slice(0, 7) === mes) porDia[Number(m.fecha.slice(8)) - 1] += m.monto; });
    const fin = Math.round(p.gastado / d0 * dias), max = Math.max(p.tot, p.gastado, fin) * 1.04, W = 320, H = 92, x = i => 5 + (i * (W - 10)) / (dias - 1), y = v => H - 6 - (v * (H - 14)) / max; let s = 0, pts = '';
    for (let i = 0; i < dias; i++) { if (i < d0) s += porDia[i]; const v = i < d0 ? s : p.gastado + ((fin - p.gastado) * (i - d0 + 1)) / Math.max(1, dias - d0); pts += `<circle class="${i < d0 ? (v > p.tot ? 'r' : 'on') : 'va'}${i === d0 - 1 ? ' hoy' : ''}" cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${i === d0 - 1 ? 4.6 : 3}"/>`; }
    const texto = d0 === dias ? `Cerraste el mes en ${pesos(p.gastado)}.` : `A este ritmo terminas el mes en ${pesos(fin)}${fin > p.tot ? `, ${pesos(fin - p.tot)} arriba` : ''}.`;
    return `<svg class="ritmo" viewBox="0 0 ${W} ${H}" role="img" aria-label="Lo que llevas gastado cada día del mes contra tu presupuesto"><line x1="0" x2="${W}" y1="${y(p.tot).toFixed(1)}" y2="${y(p.tot).toFixed(1)}"/>${pts}</svg><p class="tenue pres-nota">${texto}</p>`;
  }
