  // ---------- WhatsApp, Google Calendar, archivos y "Compartir a Punto" ----------
  // WhatsApp: abre el chat que elijas con el mensaje ya escrito (no hace falta guardar números en la app)
  const abrirWhats = texto => abrirFuera('https://wa.me/?text=' + encodeURIComponent(texto));
  // Google Calendar: abre el evento de todo el día ya lleno; al guardarlo, el calendario te avisa con sus recordatorios
  function abrirCalendario({ titulo, fecha, detalles = '', anual = false }) {
    const ini = fecha.replace(/-/g, ''), fin = iso(masDias(deIso(fecha), 1)).replace(/-/g, '');
    const q = new URLSearchParams({ action: 'TEMPLATE', text: titulo, dates: `${ini}/${fin}`, details: detalles });
    if (anual) q.set('recur', 'RRULE:FREQ=YEARLY');
    abrirFuera('https://calendar.google.com/calendar/render?' + q.toString());
  }
  // guarda un archivo: en el celular abre "Compartir" (Drive, WhatsApp…); si no se puede, lo descarga
  async function compartirArchivo(nombre, contenido, tipo, titulo) {
    const blob = new Blob([contenido], { type: tipo }), archivo = new File([blob], nombre, { type: tipo });
    if (NATIVO) return archivoAndroid(nombre, blob, tipo === 'application/json');
    if (navigator.canShare && navigator.canShare({ files: [archivo] })) try { await navigator.share({ files: [archivo], title: titulo || nombre }); return; } catch (e) { if (e.name !== 'NotAllowedError') throw e; } // muy pesado para compartirlo: se descarga
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  // todos los movimientos en CSV para abrirlos en Excel o Google Sheets (el BOM hace que los acentos salgan bien)
  function movimientosCSV() {
    const col = v => { const t = String(v ?? ''); return /[",;\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
    const TIPO = { entrada: 'Entrada', salida: 'Gasto', traspaso: 'Traspaso', ahorro: 'Apartado a meta', retiro: 'Sacado de meta', prestar: 'Préstamo que diste', prestamo: 'Préstamo que te dieron', cobro: 'Te pagaron', pago: 'Pagaste' };
    const filas = [['Fecha', 'Tipo', 'Concepto', 'Categoría', 'Cuenta', 'Cuenta destino', 'Monto', 'Nota']];
    D.movs.slice().sort((a, b) => cmp(a.fecha, b.fecha) || a.creado - b.creado).forEach(m => {
      const signo = ['salida', 'ahorro', 'prestar', 'pago'].includes(m.tipo) ? -1 : 1;
      filas.push([m.fecha, TIPO[m.tipo] || m.tipo, tituloMov(m), m.categoria || '', m.cuenta ? nombreCuenta(m.cuenta) : '', m.destino ? nombreCuenta(m.destino) : '', (signo * m.monto).toFixed(2), m.nota || '']);
    });
    return '\ufeff' + filas.map(f => f.map(col).join(',')).join('\r\n');
  }
  async function exportarMovimientos() {
    if (!D.movs.length) return aviso('Todavía no tienes movimientos que exportar.');
    try { await compartirArchivo(`punto-movimientos-${hoyIso()}.csv`, movimientosCSV(), 'text/csv', 'Movimientos de Punto'); aviso('Listo. Ábrelo con Excel o Google Sheets.'); }
    catch (e) { if (e.name !== 'AbortError') aviso('No se pudo exportar.'); }
  }
  // "Compartir → Punto" desde otra app (WhatsApp, Chrome…): el texto llega aquí y eliges qué hacer con él
  function recibirCompartido(texto) {
    texto = String(texto || '').trim().slice(0, 300); if (!texto) return;
    const cantidad = (texto.match(/\$\s?(\d[\d,]*(?:\.\d{1,2})?)/) || [])[1];
    const r = entender(texto), hay = [r.materia, r.fecha && cuando(r.fecha), r.monto && pesosReal(r.monto), r.categoria, r.quien].filter(Boolean); // si trae datos claros, Punto ofrece llenarlos
    abrirHoja(`<h3>Guardar en Punto</h3><p class="compartido">${esc(texto)}</p>
      ${hay.length ? `<button class="btn-linea" id="c-linea"><span><b>${QUE.find(x => x[0] === r.que)[1]}</b><small>${esc(hay.join(' · '))}</small></span><span>Revisar</span></button>` : ''}
      <div class="opciones-mas entra"><button data-c="tarea"><span class="dot">✓</span>Tarea de la prepa</button><button data-c="pendiente"><span class="dot">○</span>Pendiente</button>
      <button data-c="gasto"><span class="dot rojo">−$</span>Gasto${cantidad ? ` de $${esc(cantidad)}` : ''}</button><button data-c="deuda"><span class="dot">⇄</span>Préstamo o deuda</button></div>`, c => {
      if ($('#c-linea', c)) $('#c-linea', c).onclick = () => { cerrarHoja(); setTimeout(() => hojaMas(texto), 340); };
      c.querySelector('.opciones-mas').onclick = e => {
        const b = e.target.closest('[data-c]'); if (!b) return; cerrarHoja();
        setTimeout(() => {
          if (b.dataset.c === 'tarea') { tLista = 'prepa'; tTexto = texto; nuevo('tarea'); }
          else if (b.dataset.c === 'pendiente') { peTexto = texto.slice(0, 200); nuevo('pendiente'); }
          else if (b.dataset.c === 'gasto') hojaMov({ tipo: 'salida', nota: texto.slice(0, 120), monto: cantidad ? leerMonto(cantidad) || '' : '' });
          else hojaDeuda();
        }, 340);
      };
    });
  }
