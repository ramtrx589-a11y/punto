  // ---------- DINERO ----------
  let mesVer = null;
  function graficaMeses(h) {
    const meses = Array.from({ length: 6 }, (_, i) => new Date(h.getFullYear(), h.getMonth() - 5 + i, 1)), N = 8;
    const tot = meses.map(m => { const a = iso(m), b = iso(new Date(m.getFullYear(), m.getMonth() + 1, 0)); return D.movs.reduce((s, x) => s + (x.tipo === 'salida' && x.fecha >= a && x.fecha <= b ? x.monto : 0), 0); });
    const max = Math.max(...tot);
    return `<div class="grafica" role="group" aria-label="Lo que gastaste en los últimos 6 meses">${meses.map((m, c) => {
      const lleno = tot[c] > 0 ? Math.max(1, Math.round(N * tot[c] / max)) : 0, sel = m.getFullYear() === mesVer.getFullYear() && m.getMonth() === mesVer.getMonth();
      let pts = ''; for (let r = 0; r < N; r++) for (let q = 0; q < 2; q++) pts += N - r <= lleno ? `<i class="on" style="--k:${N - 1 - r};--c:${c}"></i>` : '<i></i>';
      return `<button class="col ${c === 5 ? 'actual' : ''} ${sel ? 'sel' : ''}" data-mes="${iso(m)}" aria-pressed="${sel}"><span class="pts" aria-hidden="true">${pts}</span><span>${MESES[m.getMonth()].slice(0, 3)}<span class="sr-only">${MESES[m.getMonth()].slice(3)}: gastaste ${pesos(tot[c])}</span></span></button>`;
    }).join('')}</div>`;
  }
  function vDinero() {
    const h = hoyD(); if (!mesVer) mesVer = new Date(h.getFullYear(), h.getMonth(), 1);
    const ini = iso(mesVer), fin = iso(new Date(mesVer.getFullYear(), mesVer.getMonth() + 1, 0));
    const delMes = D.movs.filter(m => m.fecha >= ini && m.fecha <= fin).sort((a, b) => cmp(b.fecha, a.fecha) || b.creado - a.creado);
    const ent = delMes.filter(m => m.tipo === 'entrada').reduce((s, m) => s + m.monto, 0), sal = delMes.filter(m => m.tipo === 'salida').reduce((s, m) => s + m.monto, 0);
    const porCat = {}; delMes.filter(m => m.tipo === 'salida').forEach(m => { porCat[m.categoria] = (porCat[m.categoria] || 0) + m.monto; });
    const cats = Object.entries(porCat).sort((a, b) => b[1] - a[1]), maxCat = cats.length ? cats[0][1] : 1;
    const esteMes = mesVer.getFullYear() === h.getFullYear() && mesVer.getMonth() === h.getMonth(), total = totalCuentas(), apartado = totalMetas();
    vista.innerHTML = `
      ${escena('mar', { titulo: 'Tu dinero', sub: 'Lo que tienes entre todas tus cuentas', botones: `<div class="cab-btns"><button class="icono-btn" id="buscar" aria-label="Buscar movimientos">${ICO.lupa}</button>${botonOjo()}</div>`,
        centro: `<div class="dot saldo-total" data-cuenta="${total}" data-fmt="pesos" data-clave="total">${pesos(total)}</div>`, que: 'Recorrer tu saldo de los últimos 30 días', ...lugarMar(saldoPorDia(30), D.ajustes.oculto), nota: D.ajustes.oculto ? 'Con las cantidades ocultas, el mar está en calma.' : 'Este mar de estrellas sube y baja con tu saldo de los últimos 30 días. El velero va en hoy.' })}
      <section class="tarjeta saldo-c">
        ${apartado ? `<p class="tenue" style="margin:0 0 14px">Además, ${pesos(apartado)} apartados en tus metas</p>` : ''}
        <div class="cuentas">${D.cuentas.map(c => { const v = saldo(c.id), parte = total > 0 && v > 0 ? v / total : 0; return `<div class="cuenta"><span>${esc(c.nombre)}</span><b class="${v < 0 ? 'rojo' : ''}">${pesos(v)}</b><i class="cuenta-parte" aria-hidden="true" style="--p:${parte.toFixed(3)}"></i></div>`; }).join('')}</div>
        <div class="tres" style="margin-top:14px"><button class="btn-chico" data-mov="salida"><span class="rojo">−</span> Gasto</button><button class="btn-chico" data-mov="entrada">+ Entrada</button><button class="btn-chico" data-mov="traspaso">⇄ Pasar</button></div>
      </section>
      ${tarjetaPresupuesto()}
      ${tarjetaLimites()}
      ${tarjetaDeudas()}
      ${tarjetaFijos()}
      <section class="tarjeta"><div class="mes-nav"><button class="icono-btn" id="mes-ant" aria-label="Mes anterior">${ICO.izq}</button><b>${MESES[mesVer.getMonth()]} ${mesVer.getFullYear()}</b><button class="icono-btn" id="mes-sig" aria-label="Mes siguiente" ${esteMes ? 'disabled style="opacity:.3"' : ''}>${ICO.der}</button></div>
        ${graficaMeses(h)}
        <div class="resumen"><div><span>Entró</span><b>${pesos(ent)}</b></div><div><span>Salió</span><b class="rojo">${pesos(sal)}</b></div></div>
        ${compararMes(mesVer)}
        ${cats.length ? `<h2>En qué se fue${Object.keys(D.limites).length ? '' : ' <button id="lim-poner">Poner límites</button>'}</h2>${cats.map(([c, v], i) => `<div class="cat"><div class="fila"><span>${esc(c)}</span><b>${pesos(v)}</b></div><div class="barrita ${i === 0 ? 'r' : ''}"><i data-ancho="${(100 * v / maxCat).toFixed(1)}%"${animar ? '' : ` style="width:${(100 * v / maxCat).toFixed(1)}%"`}></i></div></div>`).join('')}` : ''}
        <button class="btn sec btn-resumen" id="ver-resumen">Ver resumen y estadísticas</button>
        <h2 style="margin-top:18px">Movimientos</h2>
        ${delMes.length ? delMes.map(filaMov).join('') : D.movs.length ? `<p class="vacio">Sin movimientos en ${MESES[mesVer.getMonth()]}.</p>` : vacioGlifo('dinero', 'Anota tu primer gasto o entrada con el botón + de abajo.')}
      </section>
      <section class="tarjeta"><h2>Metas de ahorro <button id="nueva-meta">Nueva meta</button></h2>
        ${D.metas.length ? D.metas.map(m => { const a = ahorrado(m.id); return `<div class="meta" data-meta="${m.id}">${anillo(a / m.objetivo, pct(a, m.objetivo))}
          <div><b>${esc(m.nombre)}</b><br><span class="tenue">${pesos(a)} de ${pesos(m.objetivo)}</span><br><span class="tenue" style="font-size:14px">${ritmo(m)}</span>
          <div class="botones"><button class="btn-chico" data-abona="${m.id}">Apartar</button><button class="btn-chico" data-retira="${m.id}">Sacar</button><button class="btn-chico" data-edmeta="${m.id}">Editar</button></div></div></div>`; }).join('')
          : '<p class="vacio">Pon una meta (por ejemplo tu camioneta) y ve apartando dinero hacia ella.</p>'}
      </section>`;
    const verMes = d => { mesVer = d; vibra(5); refrescar(); };
    $('#pres-ed').onclick = hojaPresupuesto; conectarLimites(); conectarFijos();
    $$('[data-mov]').forEach(b => b.onclick = () => hojaMov({ tipo: b.dataset.mov }));
    $('#mes-ant').onclick = () => verMes(new Date(mesVer.getFullYear(), mesVer.getMonth() - 1, 1));
    $('#mes-sig').onclick = () => { if (!esteMes) verMes(new Date(mesVer.getFullYear(), mesVer.getMonth() + 1, 1)); };
    $$('.col').forEach(b => b.onclick = () => verMes(deIso(b.dataset.mes)));
    $('#nueva-meta').onclick = () => hojaMeta();
    $$('[data-abona]').forEach(b => b.onclick = () => hojaMov({ tipo: 'ahorro', meta: b.dataset.abona }));
    $$('[data-retira]').forEach(b => b.onclick = () => hojaMov({ tipo: 'retiro', meta: b.dataset.retira }));
    $$('[data-edmeta]').forEach(b => b.onclick = () => hojaMeta(D.metas.find(m => m.id === b.dataset.edmeta)));
    $$('.mov').forEach(b => b.onclick = () => abrirMovimiento(b.dataset.id));
    $$('[data-deuda]').forEach(b => b.onclick = () => { const x = D.deudas.find(y => y.id === b.dataset.deuda); if (x) hojaVerDeuda(x); });
    $$('[data-nueva-deuda]').forEach(b => b.onclick = () => hojaDeuda(null, b.dataset.nuevaDeuda));
    $('#buscar').onclick = hojaBuscar; $('#ver-resumen').onclick = () => ir('resumen'); conectarOjo();
  }
  const abrirMovimiento = id => { const m = D.movs.find(x => x.id === id); if (!m) return; const x = m.deuda && D.deudas.find(y => y.id === m.deuda); if (x) hojaVerDeuda(x); else hojaMov(m); };
