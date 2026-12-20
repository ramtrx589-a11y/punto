  // ---------- gráficas en SVG (sin librerías) ----------
  // Cada gráfica lleva un resumen en aria-label, una tabla en "Ver datos" y el valor de cada marca al tocarla (data-tip).
  const f1 = n => Math.round(n * 10) / 10;
  // efecto de un movimiento en el total de las cuentas (la misma regla que calculos())
  function efectoTotal(m, cuentas) {
    const en = k => cuentas.has(k);
    switch (m.tipo) {
      case 'entrada': case 'retiro': case 'prestamo': case 'cobro': return en(m.cuenta) ? m.monto : 0;
      case 'salida': case 'ahorro': case 'prestar': case 'pago': return en(m.cuenta) ? -m.monto : 0;
      case 'traspaso': return (en(m.destino) ? m.monto : 0) - (en(m.cuenta) ? m.monto : 0);
      default: return 0;
    }
  }
  // saldo total al cierre de cada uno de los últimos n días
  function saldoPorDia(n) {
    const h = hoyD(), dias = Array.from({ length: n }, (_, i) => iso(masDias(h, i - n + 1))), cuentas = new Set(D.cuentas.map(c => c.id));
    let base = D.cuentas.reduce((s, c) => s + (Number(c.inicial) || 0), 0); const porDia = new Map();
    for (const m of D.movs) { const e = efectoTotal(m, cuentas); if (!e) continue; if (m.fecha < dias[0]) base += e; else porDia.set(m.fecha, (porDia.get(m.fecha) || 0) + e); }
    let s = base; return dias.map(f => { s += porDia.get(f) || 0; return { f, v: Math.round(s * 100) / 100 }; });
  }
  // línea de puntos (estilo matriz): trazo punteado con extremos redondos y un punto rojo al final
  function lineaPuntos(vals, { w = 320, h = 64, clase = '', etiqueta = '' } = {}) {
    if (vals.length < 2) return '';
    const min = Math.min(...vals), max = Math.max(...vals), r = max - min || 1, x = i => (i * (w - 8)) / (vals.length - 1) + 4, y = v => h - 6 - ((v - min) * (h - 12)) / r;
    const d = vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
    return `<svg class="linea-pts ${clase}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="${esc(etiqueta)}"><path class="lp-base" d="${d}"/><path class="lp" d="${d}" pathLength="1"/>
      <circle class="lp-fin" cx="${x(vals.length - 1).toFixed(1)}" cy="${y(vals[vals.length - 1]).toFixed(1)}" r="4"/></svg>`;
  }
  // tabla de respaldo para lectores de pantalla y para ver los números exactos
  const tablaDatos = (cab, filas) => `<details class="datos"><summary>Ver datos</summary><table><thead><tr>${cab.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>
    <tbody>${filas.map(f => `<tr>${f.map((c, i) => i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`).join('')}</tr>`).join('')}</tbody></table></details>`;
  // globo con el valor de la marca tocada; se cierra al tocar fuera o con Esc
  function conectarTips(root = vista) {
    const quitar = () => { $$('.tip', root).forEach(t => t.remove()); $$('[data-tip].tocada', root).forEach(x => x.classList.remove('tocada')); };
    const mostrar = el => {
      quitar(); const caja = el.closest('.graf'); if (!caja) return;
      const r = el.getBoundingClientRect(), rc = caja.getBoundingClientRect(), t = document.createElement('div');
      t.className = 'tip'; t.setAttribute('role', 'status'); t.textContent = el.dataset.tip; caja.appendChild(t); el.classList.add('tocada');
      const ancho = t.offsetWidth, cx = r.left + r.width / 2 - rc.left;
      t.style.left = Math.max(0, Math.min(rc.width - ancho, cx - ancho / 2)) + 'px'; t.style.top = (r.top - rc.top - t.offsetHeight - 8) + 'px';
      t.style.setProperty('--flecha', (cx - Math.max(0, Math.min(rc.width - ancho, cx - ancho / 2))) + 'px');
    };
    root.addEventListener('click', e => { const el = e.target.closest('[data-tip]'); if (el && root.contains(el)) { vibra(4); mostrar(el); } else if (!e.target.closest('.tip')) quitar(); });
    root.addEventListener('focusin', e => { const el = e.target.closest('[data-tip]'); if (el) mostrar(el); });
    root.addEventListener('keydown', e => { if (e.key === 'Escape') quitar(); });
  }
  conectarTips(); // una sola vez: delega en #vista para todas las secciones
