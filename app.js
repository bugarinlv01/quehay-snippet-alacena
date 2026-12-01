// Snippet "Mi alacena" — experimento de desempeño (Luis)
import { VERSION } from './config.js';
import * as db from './db.js';
import {
  TICKET, TICKET_T3, SITUACION_T2, CATEGORIAS, UNIDADES, CLICS_MINIMOS_T2,
  META_SEGUNDOS_T1, META_PRECISION_T1, META_ACIERTOS_T2, norm, calificarT1, calificarT2,
} from './experimento.js';
import { renderReporteIndividual, renderReporteComparativo } from './reporte.js';

const view = document.getElementById('view');
const uid = () => Math.random().toString(36).slice(2, 10);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => (Number.isInteger(Number(n)) ? Number(n) : Number(n).toFixed(1));

let S = null; // sesión en curso

if (!db.conectado) {
  document.getElementById('aviso').innerHTML =
    '⚠️ Modo prueba: falta configurar Supabase en config.js. Los datos solo se guardan en este navegador.';
  document.getElementById('aviso').hidden = false;
}

// ---------------- Router ----------------
function ruta() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  return { path: path || 'inicio', params: new URLSearchParams(qs || '') };
}

async function render() {
  const { path, params } = ruta();
  window.scrollTo(0, 0);
  if (path === 'reporte') return renderReporteComparativo(view, params.get('s'));
  if (path === 'resultado') return renderReporteIndividual(view, params.get('s'));
  if (S?.fase === 't1') return vistaT1();
  if (S?.fase === 't2') return vistaT2();
  if (S?.fase === 't3') return vistaT3();
  return vistaInicio();
}
window.addEventListener('hashchange', render);

// ---------------- Inicio + consentimiento ----------------
function vistaInicio() {
  view.innerHTML = `
    <h2>Prueba: Mi alacena</h2>
    <p class="sub">Parte de la app <strong>QuéHay</strong>. Vas a registrar compras y actualizar tu inventario. Son 3 tareas cortas; dura unos 10 a 15 minutos.</p>

    <div class="card">
      <strong>Antes de empezar</strong>
      <ul class="steps">
        <li>Hazlo tú solo(a), sin ayuda de nadie.</li>
        <li>Sigue las instrucciones de cada pantalla.</li>
        <li>No hay respuestas "buenas" o "malas" sobre ti: estamos evaluando la app, no a ti.</li>
      </ul>
    </div>

    <div class="card">
      <strong>Aviso de captura de datos</strong>
      <p class="meta" style="margin:6px 0 0">
        Esta prueba registra automáticamente lo que haces en la pantalla (productos que capturas, botones que tocas y tiempos)
        y lo guarda en una base de datos (Supabase) para un trabajo escolar del Tec de Monterrey.
        <strong>No se pide nombre completo, correo ni ningún dato personal</strong>; solo un código que tú eliges.
      </p>
    </div>

    <form id="f-inicio" class="card form">
      <div class="full">
        <label for="codigo">Código de participante</label>
        <input id="codigo" required maxlength="20" placeholder="Ej. GLORIA, PROFE, P3" />
      </div>
      <label class="full" style="display:flex;gap:8px;align-items:flex-start;font-size:.9rem;color:var(--ink)">
        <input id="acepto" type="checkbox" required style="width:auto;margin-top:3px" />
        Entiendo y acepto que se registren estos datos de uso.
      </label>
      <button class="btn full" type="submit">Empezar prueba</button>
    </form>

    <p class="meta" style="text-align:center"><a href="#/reporte">Ver reporte comparativo</a> · Versión ${VERSION}</p>
  `;

  view.querySelector('#f-inicio').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    btn.disabled = true; btn.textContent = 'Preparando…';
    const participante = view.querySelector('#codigo').value.trim().toUpperCase().slice(0, 20);
    S = {
      id: crypto.randomUUID(), participante, fase: 't1', inventario: [],
      t1: { inicio: Date.now(), correcciones: 0 }, t2: {},
    };
    try {
      await db.crearSesion({ id: S.id, participante, version: VERSION, inicio: new Date().toISOString(), completada: false });
      db.registrarEvento(S.id, 'consentimiento', { acepto: true });
      db.registrarEvento(S.id, 'inicio_t1');
      vistaT1();
    } catch (err) {
      console.error(err);
      btn.disabled = false; btn.textContent = 'Empezar prueba';
      alert('No se pudo conectar con la base de datos. Revisa tu internet e intenta de nuevo.');
      S = null;
    }
  });
}

// ---------------- Tarea 1 ----------------
function vistaT1() {
  view.innerHTML = `
    <div class="pill">Tarea 1 de 3</div>
    <h2>Registra tu compra</h2>
    <p class="sub">Acabas de llegar del súper con este ticket. <strong>Registra los 10 productos en Mi alacena</strong>
    con su cantidad, unidad y lugar donde lo guardas. Cuando termines, toca "Terminé".</p>

    ${ticketHTML(TICKET)}

    ${formulario()}
    <h3>Mi alacena <span id="contador"></span></h3>
    <div id="inv"></div>

    <div class="actions"><button class="btn" id="fin-t1">Terminé la tarea 1</button></div>
  `;
  conectarFormulario();
  pintarInventario({ fase: 't1' });

  view.querySelector('#fin-t1').addEventListener('click', async () => {
    if (S.inventario.length < TICKET.length &&
      !confirm(`Llevas ${S.inventario.length} de ${TICKET.length} productos. ¿Seguro que terminaste?`)) return;
    const seg = (Date.now() - S.t1.inicio) / 1000;
    const r = calificarT1(S.inventario);
    S.t1.resultado = { seg, ...r };
    db.registrarEvento(S.id, 'fin_t1', { segundos: seg, inventario: S.inventario });
    await db.actualizarSesion(S.id, {
      t1_segundos: Math.round(seg * 10) / 10,
      t1_campos_correctos: r.camposCorrectos, t1_campos_total: r.camposTotal,
      t1_precision: Math.round(r.precision * 1000) / 1000,
      t1_productos_correctos: r.productosCorrectos,
      t1_correcciones: S.t1.correcciones, t1_extras: r.extras.length,
    }).catch(console.error);
    iniciarT2();
  });
}

function ticketHTML(ticket) {
  return `
    <div class="card ticket">
      <div class="meta" style="font-weight:700;margin-bottom:6px">🧾 Ticket de compra</div>
      <table>
        <thead><tr><th>Producto</th><th>Cantidad</th><th>Dónde se guarda</th></tr></thead>
        <tbody>${ticket.map((t) => `<tr><td>${esc(t.nombre)}</td><td>${fmt(t.cantidad)} ${esc(t.unidad)}</td><td>${esc(t.categoria)}</td></tr>`).join('')}</tbody>
      </table>
    </div>`;
}

function formulario() {
  return `
    <form id="f-prod" class="card form" autocomplete="off">
      <div class="full">
        <label for="p-nombre">Producto</label>
        <input id="p-nombre" required placeholder="Ej. Huevos" />
      </div>
      <div>
        <label for="p-cat">Dónde está</label>
        <select id="p-cat">${CATEGORIAS.map((c) => `<option>${c}</option>`).join('')}</select>
      </div>
      <div>
        <label for="p-cant">Cantidad</label>
        <input id="p-cant" type="number" min="0" step="0.5" value="1" required />
      </div>
      <div>
        <label for="p-uni">Unidad</label>
        <select id="p-uni">${UNIDADES.map((u) => `<option>${u}</option>`).join('')}</select>
      </div>
      <button class="btn full" type="submit">+ Agregar a mi alacena</button>
    </form>`;
}

function conectarFormulario() {
  const f = view.querySelector('#f-prod');
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const nombre = f.querySelector('#p-nombre').value.trim();
    if (!nombre) return;
    const datos = {
      nombre,
      cantidad: Number(f.querySelector('#p-cant').value) || 0,
      unidad: f.querySelector('#p-uni').value,
      categoria: f.querySelector('#p-cat').value,
    };
    const existente = S.inventario.find((i) => norm(i.nombre) === norm(nombre));
    if (existente) existente.cantidad += datos.cantidad;
    else S.inventario.push({ id: uid(), ...datos });
    db.registrarEvento(S.id, 'agregar', { ...datos, sumado_a_existente: Boolean(existente), fase: S.fase });
    f.reset();
    f.querySelector('#p-nombre').focus();
    pintarInventario({ fase: S.fase });
  });
}

function pintarInventario({ fase }) {
  const cont = view.querySelector('#inv');
  const contador = view.querySelector('#contador');
  if (contador) contador.textContent = `(${S.inventario.length})`;
  if (!S.inventario.length) { cont.innerHTML = '<div class="card empty">Todavía no registras productos.</div>'; return; }

  cont.innerHTML = `<div class="card">${S.inventario.map((i) => `
    <div class="row" data-id="${i.id}">
      <div class="grow">
        <div class="name">${esc(i.nombre)}</div>
        <div class="meta">${esc(i.categoria)}</div>
      </div>
      <button class="btn-icon" data-act="menos" aria-label="Quitar uno">−</button>
      <span class="qty">${fmt(i.cantidad)} ${esc(i.unidad)}</span>
      <button class="btn-icon" data-act="mas" aria-label="Agregar uno">+</button>
      <button class="btn-del" data-act="borrar" aria-label="Eliminar">✕</button>
    </div>`).join('')}</div>`;

  cont.querySelectorAll('button[data-act]').forEach((b) => b.addEventListener('click', () => {
    const id = b.closest('.row').dataset.id;
    const it = S.inventario.find((x) => x.id === id);
    if (!it) return;
    const act = b.dataset.act;
    const antes = it.cantidad;
    if (act === 'mas') it.cantidad += 1;
    if (act === 'menos') it.cantidad = Math.max(0, it.cantidad - 1);
    if (act === 'borrar') S.inventario = S.inventario.filter((x) => x.id !== id);
    if (fase === 't2') S.t2.clics += 1;
    else S[fase].correcciones += 1;
    db.registrarEvento(S.id, act, { producto: it.nombre, antes, despues: act === 'borrar' ? null : it.cantidad, fase });
    pintarInventario({ fase });
  }));
}

// ---------------- Tarea 2 ----------------
function iniciarT2() {
  // Parte del inventario correcto del ticket, para que la tarea 2 no dependa de errores de la tarea 1
  S.inventario = TICKET.map((t) => ({ id: uid(), ...t }));
  S.t2 = { inicio: Date.now(), clics: 0, inicial: S.inventario.map((i) => ({ ...i })) };
  S.fase = 't2';
  db.registrarEvento(S.id, 'inicio_t2');
  vistaT2();
}

function vistaT2() {
  view.innerHTML = `
    <div class="pill">Tarea 2 de 3</div>
    <h2>Actualiza tu inventario</h2>
    <p class="sub">Pasaron unos días. Esta es tu alacena ahora. <strong>Actualízala para que refleje lo que pasó:</strong></p>
    <div class="card"><ol class="steps">${SITUACION_T2.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>
    <h3>Mi alacena</h3>
    <div id="inv"></div>
    <div class="actions"><button class="btn" id="fin-t2">Terminé la tarea 2</button></div>
  `;
  pintarInventario({ fase: 't2' });

  view.querySelector('#fin-t2').addEventListener('click', async (e) => {
    e.target.disabled = true; e.target.textContent = 'Guardando resultados…';
    const seg = (Date.now() - S.t2.inicio) / 1000;
    const r2 = calificarT2(S.t2.inicial, S.inventario);
    const r1 = S.t1.resultado;
    S.t2.resultado = { seg, ...r2 };
    db.registrarEvento(S.id, 'fin_t2', { segundos: seg, inventario: S.inventario });
    await db.actualizarSesion(S.id, {
      t2_segundos: Math.round(seg * 10) / 10,
      t2_aciertos: r2.aciertos, t2_total: r2.total,
      t2_clics: S.t2.clics, t2_clics_minimos: CLICS_MINIMOS_T2,
      t2_cambios_no_pedidos: r2.noPedidos.length,
    }).catch(console.error);
    iniciarT3();
  });
}

// ---------------- Tarea 3 ----------------
function iniciarT3() {
  S.inventario = [];
  S.t3 = { inicio: Date.now(), correcciones: 0 };
  S.fase = 't3';
  db.registrarEvento(S.id, 'inicio_t3');
  vistaT3();
}

function vistaT3() {
  view.innerHTML = `
    <div class="pill">Tarea 3 de 3</div>
    <h2>Registra otra compra</h2>
    <p class="sub">Ahora te tocó hacer la despensa de la casa de tu familia, que está vacía. <strong>Registra los ${TICKET_T3.length} productos de este ticket</strong>
    con su cantidad, unidad y lugar. Cuando termines, toca "Terminé".</p>
    ${ticketHTML(TICKET_T3)}
    ${formulario()}
    <h3>Mi alacena <span id="contador"></span></h3>
    <div id="inv"></div>
    <div class="actions"><button class="btn" id="fin-t3">Terminé la tarea 3</button></div>
  `;
  conectarFormulario();
  pintarInventario({ fase: 't3' });

  view.querySelector('#fin-t3').addEventListener('click', async (e) => {
    if (S.inventario.length < TICKET_T3.length &&
      !confirm(`Llevas ${S.inventario.length} de ${TICKET_T3.length} productos. ¿Seguro que terminaste?`)) return;
    e.target.disabled = true; e.target.textContent = 'Guardando resultados…';
    const seg = (Date.now() - S.t3.inicio) / 1000;
    const r3 = calificarT1(S.inventario, TICKET_T3);
    const r1 = S.t1.resultado;
    const r2 = S.t2.resultado;
    const cumple = r1.seg <= META_SEGUNDOS_T1 && r1.precision >= META_PRECISION_T1 && r2.aciertos >= META_ACIERTOS_T2;
    const spp1 = r1.seg / TICKET.length;
    const spp3 = seg / TICKET_T3.length;
    db.registrarEvento(S.id, 'fin_t3', { segundos: seg, inventario: S.inventario });
    try {
      await db.actualizarSesion(S.id, {
        t3_segundos: Math.round(seg * 10) / 10,
        t3_campos_correctos: r3.camposCorrectos, t3_campos_total: r3.camposTotal,
        t3_precision: Math.round(r3.precision * 1000) / 1000,
        t3_productos_correctos: r3.productosCorrectos,
        t3_correcciones: S.t3.correcciones, t3_extras: r3.extras.length,
        mejora_tiempo_por_producto: Math.round(((spp1 - spp3) / spp1) * 1000) / 1000,
        cumple_hipotesis: cumple,
        completada: true,
        fin: new Date().toISOString(),
        detalle: {
          t1_por_producto: r1.porProducto, t1_extras: r1.extras,
          t2_por_cambio: r2.porCambio, t2_no_pedidos: r2.noPedidos,
          t3_por_producto: r3.porProducto, t3_extras: r3.extras,
        },
      });
      const id = S.id;
      S = null;
      location.hash = `#/resultado?s=${id}`;
    } catch (err) {
      console.error(err);
      e.target.disabled = false; e.target.textContent = 'Reintentar guardar';
      alert('No se pudieron guardar los resultados. Revisa tu internet y vuelve a tocar el botón.');
    }
  });
}

render();
