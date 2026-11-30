// Definición del experimento: ticket, tarea 2, reglas de calificación e hipótesis.

export const CATEGORIAS = ['Refri', 'Congelador', 'Alacena', 'Frutas y verduras', 'Limpieza', 'Higiene'];
export const UNIDADES = ['pz', 'kg', 'g', 'L', 'ml', 'paquete', 'bolsa', 'botella', 'lata'];

// Tarea 1: ticket de compra que el participante debe registrar
export const TICKET = [
  { nombre: 'Huevos', cantidad: 12, unidad: 'pz', categoria: 'Refri' },
  { nombre: 'Leche', cantidad: 2, unidad: 'L', categoria: 'Refri' },
  { nombre: 'Tortillas', cantidad: 1, unidad: 'kg', categoria: 'Refri' },
  { nombre: 'Pollo', cantidad: 1.5, unidad: 'kg', categoria: 'Congelador' },
  { nombre: 'Arroz', cantidad: 1, unidad: 'kg', categoria: 'Alacena' },
  { nombre: 'Atún', cantidad: 3, unidad: 'lata', categoria: 'Alacena' },
  { nombre: 'Jitomate', cantidad: 1, unidad: 'kg', categoria: 'Frutas y verduras' },
  { nombre: 'Aguacate', cantidad: 3, unidad: 'pz', categoria: 'Frutas y verduras' },
  { nombre: 'Cloro', cantidad: 1, unidad: 'botella', categoria: 'Limpieza' },
  { nombre: 'Papel de baño', cantidad: 4, unidad: 'pz', categoria: 'Higiene' },
];

// Tarea 2: parte del inventario correcto del ticket y pide estos cambios
export const SITUACION_T2 = [
  'Usaste 4 huevos para el desayuno.',
  'Se acabó la leche.',
  'Compraste 2 botellas más de cloro.',
  'Un aguacate se echó a perder y lo tiraste.',
];
export const ESPERADO_T2 = { Huevos: 8, Leche: 0, Cloro: 3, Aguacate: 2 };
export const CLICS_MINIMOS_T2 = 4 + 2 + 2 + 1; // usando los botones − / +

// Hipótesis
export const META_SEGUNDOS_T1 = 180;
export const META_PRECISION_T1 = 0.9;
export const META_ACIERTOS_T2 = 4;

// ---- comparación de nombres (misma lógica del IUP) ----
export const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const STOP = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'para', 'en']);
const variantes = (p) => { const v = new Set([p]); if (p.endsWith('es')) v.add(p.slice(0, -2)); if (p.endsWith('s')) v.add(p.slice(0, -1)); return v; };
const tokens = (t) => norm(t).split(/[^a-zñ0-9]+/).filter((x) => x && !STOP.has(x));
export function coincide(a, b) {
  const pa = tokens(a).map(variantes);
  const tb = tokens(b);
  return tb.length > 0 && tb.every((t) => { const vt = variantes(t); return pa.some((vp) => [...vt].some((x) => vp.has(x))); });
}

const igual = (a, b) => Math.abs(Number(a) - Number(b)) < 0.001;

// Califica la tarea 1 a partir del inventario final del participante
export function calificarT1(inventario) {
  const usados = new Set();
  const porProducto = TICKET.map((t) => {
    const it = inventario.find((i) => !usados.has(i.id) && coincide(i.nombre, t.nombre));
    if (it) usados.add(it.id);
    const campos = {
      nombre: Boolean(it),
      cantidad: Boolean(it) && igual(it.cantidad, t.cantidad),
      unidad: Boolean(it) && it.unidad === t.unidad,
      categoria: Boolean(it) && it.categoria === t.categoria,
    };
    const puntos = Object.values(campos).filter(Boolean).length;
    return { producto: t.nombre, ...campos, puntos, registrado: it ? { nombre: it.nombre, cantidad: it.cantidad, unidad: it.unidad, categoria: it.categoria } : null };
  });
  const camposCorrectos = porProducto.reduce((s, p) => s + p.puntos, 0);
  return {
    porProducto,
    camposCorrectos,
    camposTotal: TICKET.length * 4,
    precision: camposCorrectos / (TICKET.length * 4),
    productosCorrectos: porProducto.filter((p) => p.puntos === 4).length,
    extras: inventario.filter((i) => !usados.has(i.id)).map((i) => i.nombre),
  };
}

export function calificarT2(inicial, final) {
  const porCambio = Object.entries(ESPERADO_T2).map(([nombre, esperado]) => {
    const it = final.find((i) => coincide(i.nombre, nombre));
    return { producto: nombre, esperado, obtenido: it ? it.cantidad : null, correcto: Boolean(it) && igual(it.cantidad, esperado) };
  });
  const noPedidos = inicial.filter((i) => !(i.nombre in ESPERADO_T2)).filter((i) => {
    const f = final.find((x) => x.id === i.id);
    return !f || !igual(f.cantidad, i.cantidad);
  }).map((i) => i.nombre);
  return { porCambio, aciertos: porCambio.filter((c) => c.correcto).length, total: porCambio.length, noPedidos };
}
