  // ---------- PRESUPUESTO DEL MES ----------
  function estadoPresupuesto() {
    const tot = D.presupuesto.total; if (!tot) return null;
    const h = hoyD(), ini = iso(new Date(h.getFullYear(), h.getMonth(), 1)), finMes = new Date(h.getFullYear(), h.getMonth() + 1, 0);
    const gastado = D.movs.reduce((s, m) => s + (m.tipo === 'salida' && m.fecha >= ini && m.fecha <= iso(finMes) ? m.monto : 0), 0);
    const diasRestan = finMes.getDate() - h.getDate() + 1, queda = Math.round((tot - gastado) * 100) / 100;
    return { tot, gastado, queda, pct: gastado / tot, diasRestan, alDia: queda > 0 ? queda / diasRestan : 0 };
  }
  function tarjetaPresupuesto() {
    const p = estadoPresupuesto(), mes = MESES[hoyD().getMonth()];
    if (!p) return `<section class="tarjeta presupuesto sin"><div><b>Presupuesto del mes</b><small>Pon un límite y te digo cuánto puedes gastar al día</small></div><button class="btn-chico" id="pres-ed">Poner</button></section>`;
    const pasado = p.queda < 0, w = `${Math.min(100, p.pct * 100).toFixed(1)}%`;
    return `<section class="tarjeta presupuesto"><h2>Presupuesto de ${mes} <button id="pres-ed">Cambiar</button></h2>
      <div class="pres-cifras"><b class="dot ${pasado ? 'rojo' : ''}" data-cuenta="${Math.abs(p.queda)}" data-fmt="pesos" data-clave="pres">${pesos(Math.abs(p.queda))}</b><span class="tenue">${pasado ? 'te pasaste' : `te quedan de ${pesos(p.tot)}`}</span></div>
      <div class="barrita pres-barra ${p.pct >= .8 ? 'r' : ''}"><i data-ancho="${w}"${animar ? '' : ` style="width:${w}"`}></i></div>
      <p class="tenue pres-nota">${pasado ? `Llevas ${pesos(p.gastado)} gastado este mes.` : `Puedes gastar <b>${pesos(p.alDia)}</b> al día por ${p.diasRestan} ${p.diasRestan === 1 ? 'día' : 'días'} más.`}</p>${graficaRitmo(p)}</section>`;
  }
  function hojaPresupuesto() {
    const p = D.presupuesto, mes = MESES[hoyD().getMonth()];
    abrirHoja(`<h3>Presupuesto del mes</h3><p class="tenue" style="margin:0">Cuánto quieres gastar como máximo cada mes. Solo cuentan los gastos, no los préstamos ni lo que apartas para tus metas.</p>
      <input class="campo monto" id="pr-monto" inputmode="decimal" placeholder="$0" value="${p.total || ''}" aria-label="Presupuesto del mes" autocomplete="off">
      <div class="acciones"><button class="btn" id="pr-ok">Guardar</button>${p.total ? '<button class="btn peligro" id="pr-quitar">Quitar presupuesto</button>' : ''}<button class="btn sec" id="pr-cat">Límites por categoría</button></div>`, c => {
      $('#pr-cat', c).onclick = () => { cerrarHoja(); setTimeout(() => hojaLimites(), 340); };
      setTimeout(() => { const i = $('#pr-monto', c); if (i && hojaAbierta) i.focus(); }, 420);
      $('#pr-ok', c).onclick = e => {
        const v = leerMonto($('#pr-monto', c).value); if (!(v > 0)) return error('Escribe una cantidad, por ejemplo 1500');
        p.total = v; guardar(); vibra(12); chispas(e.target); cerrarHoja(); aviso(`Presupuesto de ${mes}: ${pesos(v)}.`); setTimeout(refrescar, 320);
      };
      if (p.total) $('#pr-quitar', c).onclick = () => { const antes = p.total; p.total = null; guardar(); cerrarHoja(); refrescar(); aviso('Presupuesto quitado.', { texto: 'Deshacer', accion: () => { p.total = antes; guardar(); refrescar(); } }); };
    });
  }
  // lo que llevas este mes contra el mes pasado al mismo día (o el mes completo si ves un mes que ya pasó)
  function compararMes(mes) {
    const h = hoyD(), esteMes = mes.getFullYear() === h.getFullYear() && mes.getMonth() === h.getMonth();
    const ant = new Date(mes.getFullYear(), mes.getMonth() - 1, 1), largoAnt = new Date(ant.getFullYear(), ant.getMonth() + 1, 0).getDate();
    const hasta = esteMes ? h.getDate() : new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
    const suma = (d0, dia) => { const a = iso(d0), b = iso(new Date(d0.getFullYear(), d0.getMonth(), dia)); return D.movs.reduce((s, m) => s + (m.tipo === 'salida' && m.fecha >= a && m.fecha <= b ? m.monto : 0), 0); };
    const ahora = suma(mes, hasta), antes = suma(ant, esteMes ? Math.min(hasta, largoAnt) : largoAnt);
    if (!ahora && !antes) return '';
    const dif = ahora - antes, promedio = ahora / hasta, nombreAnt = MESES[ant.getMonth()];
    const frase = !antes ? `En ${nombreAnt} no anotaste gastos` : Math.abs(dif) < 1 ? `Igual que ${nombreAnt}${esteMes ? ' a estas fechas' : ''}`
      : `${pesos(Math.abs(dif))} ${dif < 0 ? 'menos' : 'más'} que ${nombreAnt}${esteMes ? ' a estas fechas' : ''}`;
    return `<p class="comparar ${dif > 0 && antes ? 'sube' : 'baja'}"><i aria-hidden="true">${dif > 0 && antes ? '▲' : '▼'}</i>${frase} · ${pesos(promedio)} al día</p>`;
  }
