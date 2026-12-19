  // ---------- toques: onda de puntos y deslizar las tareas ----------
  // Onda de puntos que sale de donde tocas (estilo Nothing). Con body zoom (tamaño del texto) las medidas se dividen entre la escala.
  const CON_ONDA = '.btn, .btn-chico, .widget, .opciones-mas button, .cuenta, .deuda, .persona, .mov, .col, .icono-btn, .clase, .materia-calif, .fijo-info, .portada-clase';
  const ESCALA = { chica: .9, normal: 1, grande: 1.12 };
  document.addEventListener('pointerdown', e => {
    if (menosMov || e.button > 0) return;
    const el = e.target.closest(CON_ONDA); if (!el || el.disabled) return;
    const z = ESCALA[D.ajustes.letra] || 1, r = el.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2 / z, o = document.createElement('i');
    o.className = 'onda'; o.setAttribute('aria-hidden', 'true'); o.style.width = o.style.height = d + 'px';
    o.style.left = (e.clientX - r.left) / z - d / 2 + 'px'; o.style.top = (e.clientY - r.top) / z - d / 2 + 'px';
    el.appendChild(o); setTimeout(() => o.remove(), 700);
  }, { passive: true });

  // Deslizar una tarea o pendiente: a la derecha la entregas, a la izquierda abres sus opciones.
  (() => {
    const UMBRAL = 88;
    let fila = null, x0 = 0, y0 = 0, dx = 0, modo = null;
    vista.addEventListener('touchstart', e => {
      fila = null; modo = null; dx = 0;
      const f = e.target.closest('.tarea'); if (!f || e.touches.length !== 1 || e.target.closest('textarea, input, summary')) return;
      fila = f; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
    }, { passive: true });
    vista.addEventListener('touchmove', e => {
      if (!fila) return;
      const t = e.touches[0], ddx = t.clientX - x0, ddy = t.clientY - y0;
      if (!modo) {
        if (Math.abs(ddx) > 12 && Math.abs(ddx) > Math.abs(ddy) * 1.3) { modo = 'h'; fila.classList.add('desliza-fila'); }
        else { if (Math.abs(ddy) > 10) fila = null; return; }
      }
      if (e.cancelable) e.preventDefault();
      const lim = fila.offsetWidth * .55; dx = Math.max(-lim, Math.min(lim, ddx));
      fila.style.setProperty('--dx', dx + 'px'); fila.style.setProperty('--p', Math.min(1, Math.abs(dx) / UMBRAL).toFixed(2));
      fila.dataset.lado = dx >= 0 ? 'der' : 'izq';
      const listo = Math.abs(dx) >= UMBRAL;
      if (listo && !fila.classList.contains('listo')) vibra(8);
      fila.classList.toggle('listo', listo);
    }, { passive: false });
    const soltar = () => {
      const f = fila; fila = null; if (!f || modo !== 'h') return;
      f.classList.remove('desliza-fila', 'listo'); f.style.setProperty('--dx', '0px'); f.style.setProperty('--p', '0');
      if (dx >= UMBRAL) { const b = f.querySelector('.palomita'); if (b) b.click(); }
      else if (dx <= -UMBRAL) { const b = f.querySelector('.mas-op'); if (b) b.click(); }
    };
    vista.addEventListener('touchend', soltar); vista.addEventListener('touchcancel', soltar);
  })();
