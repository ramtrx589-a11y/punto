  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const vista = $('#vista');
  const menosMov = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NUMERO_APP = 12; // el número que se lee en Ajustes: súbelo con cada versión grande
  const VERSION_APP = '__VERSION_APP__'; // build.mjs la cambia por la huella del código (se ve en Ajustes)

  // ---------- fechas (siempre en la hora del celular, nunca en UTC) ----------
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const deIso = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
  const hoyD = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const hoyIso = () => iso(hoyD());
  const masDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const difDias = (a, b) => Math.round((deIso(b) - deIso(a)) / 864e5);
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const DIAS_C = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const mayus = s => s[0].toUpperCase() + s.slice(1);
  const larga = d => `${mayus(DIAS[d.getDay()])} ${d.getDate()} de ${MESES[d.getMonth()]}`;
  function cuando(f) {
    const n = difDias(hoyIso(), f);
    if (n < 0) return n === -1 ? 'era ayer' : `hace ${-n} días`;
    if (n === 0) return 'hoy'; if (n === 1) return 'mañana';
    if (n < 7) return `${DIAS_C[deIso(f).getDay()]} ${deIso(f).getDate()}`;
    return `${deIso(f).getDate()} ${MESES[deIso(f).getMonth()].slice(0, 3)}`;
  }
  const saludoHora = () => { const h = new Date().getHours(); return h >= 5 && h < 12 ? 'Buenos días' : h >= 12 && h < 19 ? 'Buenas tardes' : 'Buenas noches'; };

  // ---------- dinero ----------
  // formato $1,234.50 hecho a mano: Intl.NumberFormat tarda en cargar sus datos al abrir la app en frío
  const pesosReal = n => {
    const c = Math.round(Math.abs(n) * 100), e = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ','), d = c % 100;
    return (n < 0 && c ? '-' : '') + '$' + e + (d ? '.' + String(d).padStart(2, '0') : '');
  };
  // con "ocultar cantidades" todo el dinero sale como $•••
  const pesos = n => (D && D.ajustes.oculto ? '$•••' : pesosReal(n));
  // comparar textos sin localeCompare (también carga datos de idioma); las fechas ISO se ordenan bien así
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  // acepta 150, 85.50, 85,50 (coma decimal del teclado), 1,250 y $1 250
  const leerMonto = s => {
    let t = String(s).replace(/[$\s]/g, '');
    t = /^\d+,\d{1,2}$/.test(t) ? t.replace(',', '.') : t.replace(/,/g, '');
    t = t.replace(/\.$/, '');
    return /^(\d+(\.\d{1,2})?|\.\d{1,2})$/.test(t) ? Number(t) : NaN;
  };
