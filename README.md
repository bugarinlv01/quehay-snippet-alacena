# QuéHay · Snippet experimental "Mi alacena" (Luis)

Fragmento aislado del IUP **QuéHay** (https://quehay-iup.vercel.app) para un experimento de **Product Performance**.

## Experimento
- **Pregunta:** ¿una persona que nunca ha usado la app puede registrar su despensa de forma correcta, rápida y sin ayuda?
- **Tarea 1:** registrar los 10 productos de un ticket de compra (nombre, cantidad, unidad y lugar).
- **Tarea 2:** actualizar un inventario según 4 situaciones (usó, se acabó, compró, tiró).
- **Hipótesis:** el participante registra el ticket en ≤ 3 min con ≥ 90 % de precisión y hace 4/4 cambios correctos.
- **Versión evaluada:** `alacena-v1.0` (en `config.js`).

## Datos que se capturan (Supabase)
- `sesiones`: una fila por participante con tiempos, precisión, correcciones, aciertos, clics y si cumple la hipótesis.
- `eventos`: cada acción (agregar, +, −, borrar, inicio y fin de tarea) con hora exacta.
- No se guarda información personal: solo un código de participante elegido por la persona, con aviso y consentimiento previo.

## Reportes
- **Individual:** `/#/resultado?s=<id>` (aparece al terminar).
- **Comparativo:** `/#/reporte` (promedios, tabla de participantes y precisión por producto; se actualiza solo).

## Archivos
`index.html`, `styles.css`, `app.js` (flujo del experimento), `experimento.js` (ticket, tareas, calificación e hipótesis),
`reporte.js` (reportes), `db.js` (Supabase), `config.js` (credenciales y versión), `schema.sql` (tablas y políticas).
