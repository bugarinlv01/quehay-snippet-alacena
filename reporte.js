// Reportes automáticos calculados con los datos guardados en Supabase
import { VERSION } from './config.js';
import * as db from './db.js';
import { TICKET, TICKET_T3, META_SEGUNDOS_T1, META_PRECISION_T1, META_ACIERTOS_T2 } from './experimento.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (x) => `${Math.round(Number(x) * 100)}%`;
const seg = (x) => { const s = Math.round(Number(x)); return s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`; };
const prom = (arr) => (arr.length ? arr.reduce((a, b) => a + Number(b), 0) / arr.length : 0);
const cargando = (root) => { root.innerHTML = '<div class="card empty">Cargando datos…</div>'; };

function metricasHTML(s) {
  const ok1 = s.t1_segundos <= META_SEGUNDOS_T1;
  const ok2 = s.t1_precision >= META_PRECISION_T1;
  const ok3 = s.t2_aciertos >= META_ACIERTOS_T2;
  const fila = (nombre, valor, meta, ok) =>
    `<tr><td>${nombre}</td><td><strong>${valor}</strong></td><td>${meta}</td><td>${ok === null ? '—' : ok ? '✅' : '❌'}</td></tr>`;
  return `
    <table class="tabla">
      <thead><tr><th>Métrica</th><th>Resultado</th><th>Meta</th><th></th></tr></thead>
      <tbody>
        ${fila('Tiempo para registrar el ticket', seg(s.t1_segundos), `≤ ${seg(META_SEGUNDOS_T1)}`, ok1)}
        ${fila('Precisión del registro', `${pct(s.t1_precision)} (${s.t1_campos_correctos}/${s.t1_campos_total} campos)`, `≥ ${pct(META_PRECISION_T1)}`, ok2)}
        ${fila('Productos 100% correctos', `${s.t1_productos_correctos}/${TICKET.length}`, '—', null)}
        ${fila('Correcciones en tarea 1', s.t1_correcciones, '—', null)}
        ${fila('Productos de más', s.t1_extras, '—', null)}
        ${fila('Cambios correctos (tarea 2)', `${s.t2_aciertos}/${s.t2_total}`, `${META_ACIERTOS_T2}/${s.t2_total}`, ok3)}
        ${fila('Tiempo tarea 2', seg(s.t2_segundos), '—', null)}
        ${fila('Clics usados vs. mínimos', `${s.t2_clics} / ${s.t2_clics_minimos}`, '—', null)}
        ${fila('Cambios no pedidos', s.t2_cambios_no_pedidos, '—', null)}
        ${fila('Tiempo segundo ticket (tarea 3)', seg(s.t3_segundos), '—', null)}
        ${fila('Precisión tarea 3', `${pct(s.t3_precision)} (${s.t3_campos_correctos}/${s.t3_campos_total} campos)`, '—', null)}
        ${fila('Productos 100% correctos (tarea 3)', `${s.t3_productos_correctos}/${TICKET_T3.length}`, '—', null)}
        ${fila('Mejora de tiempo por producto (T1→T3)', pct(s.mejora_tiempo_por_producto), '—', null)}
      </tbody>
    </table>`;
}

export async function renderReporteIndividual(root, id) {
  cargando(root);
  try {
    const s = await db.leerSesion(id);
    if (!s) { root.innerHTML = '<div class="card empty">No se encontró esa sesión.</div>'; return; }
    const eventos = await db.contarEventos(id);
    const productos = s.detalle?.t1_por_producto || [];
    const cambios = s.detalle?.t2_por_cambio || [];

    root.innerHTML = `
      <h2>¡Gracias, ${esc(s.participante)}!</h2>
      <p class="sub">Este es tu reporte individual, calculado con los datos guardados de tu sesión.</p>
      <div class="card">
        <div class="row" style="padding:0;border:0">
          <div class="grow"><strong>Resultado frente a la hipótesis</strong>
            <div class="meta">Sesión ${esc(String(s.id).slice(0, 8))} · ${new Date(s.inicio).toLocaleString('es-MX')} · ${eventos} eventos registrados · ${esc(s.version)}</div>
          </div>
          <span class="badge ${s.cumple_hipotesis ? 'ok' : 'warn'}">${s.cumple_hipotesis ? 'Cumple' : 'No cumple'}</span>
        </div>
        ${metricasHTML(s)}
      </div>

      <h3>Detalle tarea 1 · producto por producto</h3>
      <div class="card">
        <table class="tabla">
          <thead><tr><th>Producto</th><th>Nombre</th><th>Cant.</th><th>Unidad</th><th>Lugar</th></tr></thead>
          <tbody>${productos.map((p) => `<tr><td>${esc(p.producto)}</td>${['nombre', 'cantidad', 'unidad', 'categoria'].map((k) => `<td>${p[k] ? '✅' : '❌'}</td>`).join('')}</tr>`).join('')}</tbody>
        </table>
      </div>

      <h3>Detalle tarea 2</h3>
      <div class="card">
        <table class="tabla">
          <thead><tr><th>Producto</th><th>Esperado</th><th>Quedó en</th><th></th></tr></thead>
          <tbody>${cambios.map((c) => `<tr><td>${esc(c.producto)}</td><td>${c.esperado}</td><td>${c.obtenido ?? 'borrado'}</td><td>${c.correcto ? '✅' : '❌'}</td></tr>`).join('')}</tbody>
        </table>
      </div>

      <h3>Detalle tarea 3 · producto por producto</h3>
      <div class="card">
        <table class="tabla">
          <thead><tr><th>Producto</th><th>Nombre</th><th>Cant.</th><th>Unidad</th><th>Lugar</th></tr></thead>
          <tbody>${(s.detalle?.t3_por_producto || []).map((p) => `<tr><td>${esc(p.producto)}</td>${['nombre', 'cantidad', 'unidad', 'categoria'].map((k) => `<td>${p[k] ? '✅' : '❌'}</td>`).join('')}</tr>`).join('')}</tbody>
        </table>
      </div>

      <div class="actions">
        <a class="btn" style="text-decoration:none" href="#/reporte?s=${esc(s.id)}">Comparar con otros participantes</a>
      </div>`;
  } catch (e) {
    console.error(e);
    root.innerHTML = '<div class="card empty">No se pudo cargar el reporte. Revisa tu conexión.</div>';
  }
}

export async function renderReporteComparativo(root, resaltar) {
  cargando(root);
  try {
    const ses = await db.leerSesiones(VERSION);
    if (!ses.length) {
      root.innerHTML = `<h2>Reporte comparativo</h2><div class="card empty">Aún no hay sesiones completas de ${esc(VERSION)}.</div>
        <p class="meta" style="text-align:center"><a href="#/">Volver al inicio</a></p>`;
      return;
    }
    const cumplen = ses.filter((s) => s.cumple_hipotesis).length;

    // precisión por producto (¿qué producto causa más errores?)
    const porProducto = [...TICKET.map((t) => ({ t, k: 't1_por_producto' })), ...TICKET_T3.map((t) => ({ t, k: 't3_por_producto' }))].map(({ t, k }) => {
      const regs = ses.map((s) => (s.detalle?.[k] || []).find((p) => p.producto === t.nombre)).filter(Boolean);
      return { producto: t.nombre, precision: prom(regs.map((r) => r.puntos / 4)) };
    }).sort((a, b) => a.precision - b.precision);

    root.innerHTML = `
      <h2>Reporte comparativo</h2>
      <p class="sub">${ses.length} sesiones completas · versión ${esc(VERSION)} · se actualiza solo con cada participante nuevo.</p>

      <div class="kpis">
        <div class="card kpi"><div class="meta">Tiempo promedio T1</div><strong>${seg(prom(ses.map((s) => s.t1_segundos)))}</strong><div class="meta">meta ≤ ${seg(META_SEGUNDOS_T1)}</div></div>
        <div class="card kpi"><div class="meta">Precisión promedio</div><strong>${pct(prom(ses.map((s) => s.t1_precision)))}</strong><div class="meta">meta ≥ ${pct(META_PRECISION_T1)}</div></div>
        <div class="card kpi"><div class="meta">Aciertos T2 promedio</div><strong>${prom(ses.map((s) => s.t2_aciertos)).toFixed(1)}/4</strong><div class="meta">meta 4/4</div></div>
        <div class="card kpi"><div class="meta">Precisión T3 promedio</div><strong>${pct(prom(ses.map((s) => s.t3_precision)))}</strong><div class="meta">segundo ticket</div></div>
        <div class="card kpi"><div class="meta">Mejora tiempo/producto</div><strong>${pct(prom(ses.map((s) => s.mejora_tiempo_por_producto)))}</strong><div class="meta">de T1 a T3</div></div>
        <div class="card kpi"><div class="meta">Cumplen hipótesis</div><strong>${cumplen}/${ses.length}</strong><div class="meta">${pct(cumplen / ses.length)}</div></div>
      </div>

      <h3>Participantes</h3>
      <div class="card" style="overflow-x:auto">
        <table class="tabla">
          <thead><tr><th>Código</th><th>Fecha</th><th>Tiempo T1</th><th>Precisión</th><th>Correcc.</th><th>T2</th><th>Clics T2</th><th>Precisión T3</th><th>Mejora</th><th>Hipótesis</th></tr></thead>
          <tbody>${ses.map((s) => `
            <tr class="${s.id === resaltar ? 'resaltada' : ''}">
              <td><a href="#/resultado?s=${esc(s.id)}">${esc(s.participante)}</a>${s.id === resaltar ? ' (tú)' : ''}</td>
              <td>${new Date(s.inicio).toLocaleDateString('es-MX')}</td>
              <td>${seg(s.t1_segundos)}</td>
              <td>${pct(s.t1_precision)}</td>
              <td>${s.t1_correcciones}</td>
              <td>${s.t2_aciertos}/${s.t2_total}</td>
              <td>${s.t2_clics}/${s.t2_clics_minimos}</td>
              <td>${pct(s.t3_precision)}</td>
              <td>${pct(s.mejora_tiempo_por_producto)}</td>
              <td>${s.cumple_hipotesis ? '✅' : '❌'}</td>
            </tr>`).join('')}</tbody>
        </table>
      </div>

      <h3>¿Qué productos se registran peor?</h3>
      <div class="card">
        ${porProducto.map((p) => `
          <div class="barra"><span>${esc(p.producto)}</span><div class="progress"><div style="width:${Math.round(p.precision * 100)}%"></div></div><span>${pct(p.precision)}</span></div>`).join('')}
      </div>

      <p class="meta" style="text-align:center"><a href="#/">Volver al inicio</a></p>`;
  } catch (e) {
    console.error(e);
    root.innerHTML = '<div class="card empty">No se pudo cargar el reporte. Revisa tu conexión.</div>';
  }
}
