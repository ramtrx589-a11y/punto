// Datos de demostración FICTICIOS para comparar la versión original y la mejorada con el mismo contenido.
// Nombres y cantidades inventados: no son datos de Valle. Todo se genera relativo a "hoy" para que siempre haya
// tareas próximas, gastos del mes y cumpleaños cercanos. Determinista: misma fecha, mismos datos.
import { pathToFileURL } from 'node:url'; // para que también se pueda correr en Windows
export function datosDemo(hoy = new Date()) {
  const h = new Date(hoy); h.setHours(0, 0, 0, 0);
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dia = n => { const d = new Date(h); d.setDate(d.getDate() + n); return iso(d); };
  let semilla = 7; const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
  let id = 0; const nid = p => `${p}${(++id).toString(36)}`;
  const movs = [];
  // 6 meses de gastos y entradas
  const gastos = [['Comida', 35, 140], ['Escuela', 20, 180], ['Salidas', 60, 260], ['Celular', 100, 100], ['Bici', 80, 450], ['Ropa', 150, 600], ['Regalos', 90, 350]];
  for (let k = -170; k <= 0; k++) {
    const f = dia(k);
    if (azar() < 0.55) { const [c, a, b] = gastos[Math.floor(azar() * (azar() < 0.6 ? 3 : gastos.length))]; movs.push({ id: nid('m'), tipo: 'salida', monto: Math.round(a + azar() * (b - a)), cuenta: azar() < 0.8 ? 'efectivo' : 'mama', categoria: c, nota: '', fecha: f, creado: 1 }); }
    if (new Date(f + 'T00:00').getDate() === 1) movs.push({ id: nid('m'), tipo: 'entrada', monto: 1900, cuenta: 'bienestar', categoria: 'Beca', nota: 'Beca del mes', fecha: f, creado: 1 });
    if (azar() < 0.07) movs.push({ id: nid('m'), tipo: 'entrada', monto: Math.round(300 + azar() * 900), cuenta: 'efectivo', categoria: azar() < 0.5 ? 'Trabajo' : 'Páginas web', nota: '', fecha: f, creado: 1 });
  }
  movs.push({ id: nid('m'), tipo: 'traspaso', monto: 800, cuenta: 'bienestar', destino: 'efectivo', nota: 'Retiro del cajero', fecha: dia(-4), creado: 1 });
  const metas = [{ id: 'meta1', nombre: 'Suspensión de la bici', objetivo: 4200, fecha: dia(95) }, { id: 'meta2', nombre: 'Audífonos', objetivo: 1500, fecha: null }];
  movs.push({ id: nid('m'), tipo: 'ahorro', monto: 1650, cuenta: 'bienestar', meta: 'meta1', nota: '', fecha: dia(-40), creado: 1 });
  movs.push({ id: nid('m'), tipo: 'ahorro', monto: 900, cuenta: 'bienestar', meta: 'meta1', nota: '', fecha: dia(-9), creado: 1 });
  movs.push({ id: nid('m'), tipo: 'ahorro', monto: 600, cuenta: 'efectivo', meta: 'meta2', nota: '', fecha: dia(-15), creado: 1 });
  const deudas = [{ id: 'd1', tipo: 'meDeben', quien: 'Diego', monto: 250, nota: 'Boletos del cine', fecha: dia(-12), limite: dia(2), creada: 1 },
    { id: 'd2', tipo: 'debo', quien: 'Tía Lupe', monto: 400, nota: 'Para la refacción', fecha: dia(-20), limite: dia(10), creada: 2 }];
  movs.push({ id: nid('m'), tipo: 'prestar', monto: 250, cuenta: 'efectivo', deuda: 'd1', nota: '', fecha: dia(-12), creado: 1 });
  movs.push({ id: nid('m'), tipo: 'prestamo', monto: 400, cuenta: 'efectivo', deuda: 'd2', nota: '', fecha: dia(-20), creado: 1 });
  movs.push({ id: nid('m'), tipo: 'pago', monto: 150, cuenta: 'efectivo', deuda: 'd2', nota: '', fecha: dia(-5), creado: 1 });
  const tareas = [
    ['Matemáticas', 'Ejercicios pág. 45, del 1 al 20', 'tarea', 1], ['Química', 'Segundo parcial', 'examen', 3], ['Inglés', 'Reading: unit 6', 'tarea', 0],
    ['Español', 'Ensayo sobre el cuento', 'tarea', 5], ['Ciencias', 'Reporte de la práctica', 'tarea', 9], ['Tecno', 'Maqueta de circuito', 'tarea', 12],
  ].map(([materia, texto, tipo, n], i) => ({ id: nid('t'), materia, texto, tipo, fecha: dia(n), hecha: false, hechaEn: null, creada: i + 1 }));
  for (let k = 1; k <= 14; k++) tareas.push({ id: nid('t'), materia: ['Matemáticas', 'Química', 'Inglés', 'Español'][k % 4], texto: `Actividad ${k}`, tipo: k % 5 ? 'tarea' : 'examen', fecha: dia(-k * 3), hecha: true, hechaEn: dia(-k * 3 - (k % 3 ? 1 : -1)), creada: 100 + k });
  const personas = [['Abuela Rosa', 2, 12, 1951, 'abuela', 'Plantas, rebozo'], ['Diego', 14, 0, 2009, 'compañero del salón', ''], ['Mariana', 27, 0, 2010, 'prima', 'Libros de dibujo'],
    ['Tío Beto', 63, 0, 1978, 'tío', ''], ['Papá', 120, 0, 1976, 'papá', 'Herramienta'], ['Sofi', 200, 0, 2012, 'hermana', '']]
    .map(([nombre, n, _x, anio, relacion, ideas]) => { const d = new Date(h); d.setDate(d.getDate() + n); return { id: nid('p'), nombre, dia: d.getDate(), mes: d.getMonth() + 1, anio, relacion, ideas }; });
  const horario = [];
  const clases = [['07:00', '07:50', 'Matemáticas'], ['07:50', '08:40', 'Química'], ['08:40', '09:30', 'Inglés'], ['10:00', '10:50', 'Español'], ['10:50', '11:40', 'Ciencias'], ['11:40', '12:30', 'Tecno']];
  for (let d = 1; d <= 5; d++) clases.forEach(([ini, fin, materia], i) => { if ((d + i) % 5 !== 4) horario.push({ id: nid('c'), materia, dia: d, ini, fin, salon: `Aula ${10 + i}` }); });
  const calificaciones = [['Matemáticas', 'Primer parcial', 82], ['Matemáticas', 'Tareas', 95], ['Química', 'Primer parcial', 58], ['Química', 'Laboratorio', 74],
    ['Inglés', 'Speaking', 91], ['Español', 'Ensayo', 88], ['Ciencias', 'Proyecto', 79], ['Tecno', 'Práctica', 97]]
    .map(([materia, nombre, valor], i) => ({ id: nid('k'), materia, nombre, valor, peso: null, fecha: dia(-30 + i * 3) }));
  const estudio = []; for (let k = -27; k <= 0; k++) if (azar() < 0.6) estudio.push({ id: nid('e'), fecha: dia(k), min: [25, 25, 50, 15, 45][Math.floor(azar() * 5)], materia: ['Matemáticas', 'Química', 'Inglés', null][Math.floor(azar() * 4)] });
  const fijos = [{ id: 'f1', tipo: 'salida', nombre: 'Recarga del celular', monto: 100, categoria: 'Celular', cuenta: 'efectivo', dia: Math.max(1, h.getDate() - 2), ultimo: null },
    { id: 'f2', tipo: 'entrada', nombre: 'Beca', monto: 1900, categoria: 'Beca', cuenta: 'bienestar', dia: 1, ultimo: iso(h).slice(0, 7) }];
  return {
    v: 1, t: Date.now(),
    ajustes: { moodle: 'https://moodlesanjose.sems.udg.mx/', pin: null, huella: null, ultimoRespaldo: dia(-3), bloqueoMin: 1, vibrar: true, letra: 'normal', oculto: false,
      nombre: 'Valle', escala: 100, aprobatoria: 60, enfoqueMin: 25, descansoMin: 5, temporizador: null,
      materias: ['Matemáticas', 'Ciencias', 'Química', 'Tutoría', 'Deportes', 'Tecno', 'Educación socioemocional', 'Español', 'Inglés'] },
    tareas, movs, metas, personas, deudas, pendientes: [{ id: 'pe1', texto: 'Comprar cadena para la bici', fecha: dia(1), hecha: false, hechaEn: null, creada: 1 }, { id: 'pe2', texto: 'Llevar la laptop a revisar', fecha: null, hecha: false, hechaEn: null, creada: 2 }],
    horario, calificaciones, fijos, estudio, presupuesto: { total: 2500 },
    cuentas: [{ id: 'efectivo', nombre: 'Efectivo', inicial: 1200 }, { id: 'bienestar', nombre: 'Tarjeta del Bienestar', inicial: 0 }, { id: 'mama', nombre: 'Con mi mamá', inicial: 3200 }],
    categorias: { salida: ['Comida', 'Escuela', 'Salidas', 'Ropa', 'Celular', 'Bici', 'Regalos', 'Otros'], entrada: ['Beca', 'Trabajo', 'Páginas web', 'Regalo', 'Otros'] },
  };
}
// node pruebas/datos-demo.mjs [AAAA-MM-DD] → imprime el JSON de ese día (lo usa prueba_v5.py)
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.stdout.write(JSON.stringify(datosDemo(process.argv[2] ? new Date(`${process.argv[2]}T12:00:00`) : new Date())));
