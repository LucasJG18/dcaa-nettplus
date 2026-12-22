# Resumen de Implementación — Cierre de brechas P0/P1/P2 (DCAA Nettplus)

Fecha: 2026-12-22

## 1. Archivos creados y modificados

### Backend
- **Creado:** [plantillas_ctrl.py](file:///home/LumiineM/Desktop/dcaa-nettplus/backend/control/plantillas_ctrl.py) — router `/api/v1/templates` para descargar `plantilla_turnos.xlsx` y `plantilla_vacaciones.xlsx` (rol `RRHH`).
- **Modificado:** [tablas.py](file:///home/LumiineM/Desktop/dcaa-nettplus/backend/entidad/tablas.py) — agregadas entidades `Feriado` (`feriados`) y `ConsolidadoHorasMensual` (`consolidado_horas_mensual` con `UniqueConstraint(idColaborador, periodo)`).
- **Modificado:** [main.py](file:///home/LumiineM/Desktop/dcaa-nettplus/backend/main.py) — seed condicional de 4 feriados (`2026-11-02`, `2026-11-03`, `2026-12-25`, `2027-01-01`) y montaje de `plantillas_router`.
- **Modificado:** [importador_excel.py](file:///home/LumiineM/Desktop/dcaa-nettplus/backend/servicios/importador_excel.py) — soporte para `Vacaciones`, `Turnos` (`_parse_turnos`, `_parse_bool`), detección de permisos con código de pago "vacacion", extracción de `periodo` (`YYYY-MM`) en `ConsolidadoHoras`.
- **Modificado:** [importacion_ctrl.py](file:///home/LumiineM/Desktop/dcaa-nettplus/backend/control/importacion_ctrl.py) — habilitado `confirm` para `Turnos` (`_upsert_turno` respetando `esCambioAprobado`), `Vacaciones` y `ConsolidadoHoras` (`_upsert_consolidado`), manteniendo atomicidad y tope de 45 días.
- **Modificado:** [motor_evaluacion.py](file:///home/LumiineM/Desktop/dcaa-nettplus/backend/servicios/motor_evaluacion.py) — precarga de `Feriado`, estado `Feriado`, regla de HE sin turno (`min(aprobadas, salida - entrada)`), retorno de `feriados`.
- **Modificado:** [consulta_ctrl.py](file:///home/LumiineM/Desktop/dcaa-nettplus/backend/control/consulta_ctrl.py) — KPI `feriados` en `/dashboard/diario`; `toleranciaAtrasoMin` y `feriado` en `/dashboard/detalle/{cedula}`.
- **Modificado:** [do_ctrl.py](file:///home/LumiineM/Desktop/dcaa-nettplus/backend/control/do_ctrl.py) — CRUD de feriados (`GET/POST/DELETE /api/v1/do/feriados`).
- **Modificado:** [requirements.txt](file:///home/LumiineM/Desktop/dcaa-nettplus/backend/requirements.txt) — eliminado duplicado de `reportlab`; se mantiene `reportlab==4.2.5`.

### Frontend
- **Modificado:** [VistaCargaReportes.jsx](file:///home/LumiineM/Desktop/dcaa-nettplus/frontend/src/frontera/VistaCargaReportes.jsx) — botones autenticados para descargar plantillas de Turnos y Vacaciones (`descargarBlobApi`) + ayuda de columnas.
- **Modificado:** [VistaDashboardDiario.jsx](file:///home/LumiineM/Desktop/dcaa-nettplus/frontend/src/frontera/VistaDashboardDiario.jsx) — soporte de estado/badge/filtro `Feriado`, KPI `justificados` incluye `feriados` (`Permisos / Vac. / Fer.`), drawer `"¿Por qué este resultado?"` muestra tolerancia real y día feriado.
- **Modificado:** [VistaDetalleColaborador.jsx](file:///home/LumiineM/Desktop/dcaa-nettplus/frontend/src/frontera/VistaDetalleColaborador.jsx) — usa `toleranciaAtrasoMin` real del backend y muestra badge/novedad de feriado.
- **Modificado:** [VistaConfiguracionDO.jsx](file:///home/LumiineM/Desktop/dcaa-nettplus/frontend/src/frontera/VistaConfiguracionDO.jsx) — nueva tarjeta Bento `Feriados` (listar, agregar, eliminar).

### Higiene del repositorio
- **Modificado:** [.gitignore](file:///home/LumiineM/Desktop/dcaa-nettplus/.gitignore) — agregados `archivos/`, `archivos_pruebas/`, `#file: backend`, `REPORTE_*.md`, `smoke_test.sh`, `*.pyc`.
- **Eliminado:** archivo accidental `#file: backend` en la raíz.

---

## 2. Endpoints nuevos y cambios de contrato (solo campos añadidos)

### Nuevos endpoints
| Método | Ruta | Rol | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/templates/turnos` | `RRHH` | Descarga `plantilla_turnos.xlsx` |
| `GET` | `/api/v1/templates/vacaciones` | `RRHH` | Descarga `plantilla_vacaciones.xlsx` |
| `GET` | `/api/v1/do/feriados` | `DO` | Lista `[{"fecha":"YYYY-MM-DD","descripcion":str}]` |
| `POST` | `/api/v1/do/feriados` | `DO` | Crea feriado (`400` si duplicado o descripción vacía) |
| `DELETE` | `/api/v1/do/feriados/{fecha}` | `DO` | Elimina feriado (`404` si no existe) |

### Cambios aditivos en endpoints existentes
- `GET /api/v1/dashboard/diario`: agrega `kpis.feriados`.
- `GET /api/v1/dashboard/detalle/{cedula}`: agrega `toleranciaAtrasoMin` (raíz y dentro de `evaluacion`) y `feriado: { esFeriado, descripcion }`.
- `POST /api/v1/imports/confirm`: ya no rechaza `Turnos`; procesa `Turnos`, `Vacaciones` y `ConsolidadoHoras` (`evaluacion.feriados` añadido).

---

## 3. Reglas implementadas
- **Turnos:** `_upsert_turno` prioriza `esCambioAprobado=True` (un turno base no sobrescribe un cambio aprobado); infiere `cruzaMedianoche = horaSalida <= horaEntrada` si falta la columna.
- **Vacaciones:** detecta hojas con título `vacacion` y también mapea solicitudes de `Permiso` cuyo código de pago contenga `vacacion`.
- **Feriados:** si no hay marcación y la fecha está en `feriados` (sin vacaciones/permiso previo), el estado es `Feriado` (no `Ausente` ni `SinTurno`). Si hay marcación completa en feriado sin turno, se marca `Presente`.
- **HE sin turno:** con marcación completa y HE aprobada, si `turno is None`, calcula `horas_marcadas = salida - entrada` (sumando 1 día si `salida <= entrada`) y aplica `min(aprobadas, horas_marcadas)`.
- **Tolerancia en detalle:** `detalle/{cedula}` expone el valor real de `ConfiguracionReglas.toleranciaAtrasoMin` (en BD actual: `10` min).
- **ConsolidadoHoras:** extrae `periodo` (`YYYY-MM`) desde banner o nombre de hoja (español o ISO) y hace upsert en `consolidado_horas_mensual` sin disparar evaluación diaria.

---

## 4. Validaciones ejecutadas y resultados
1. **`PYTHONPYCACHEPREFIX=/tmp/dcaa-pycache python3 -m compileall -q backend/...`:** OK (exit code `0`).
2. **`docker compose restart backend && docker compose logs --tail=30 backend`:** OK (`Application startup complete` sin tracebacks).
3. **`cd frontend && npm run build`:** OK (`dist/assets/index-B_cUk4J3.js`, 139 ms).
4. **Smoke HTTP contra `http://localhost:8000`:**
   - Logins `rrhh`, `contabilidad`, `do_talento`: **OK**.
   - `GET /api/v1/templates/turnos` (`5107` bytes) y `/vacaciones` (`5110` bytes): **HTTP 200**, ZIP válido y `file` confirma `Microsoft Excel 2007+`.
   - `GET /api/v1/do/feriados`: **HTTP 200**, `4` feriados seed (`2026-11-02`, `2026-11-03`, `2026-12-25`, `2027-01-01`).
   - `POST /api/v1/do/feriados` (`2026-12-31`) y `DELETE /api/v1/do/feriados/2026-12-31`: **HTTP 200**, limpieza completa.
   - `GET /api/v1/dashboard/diario?fecha=2026-11-05`: **HTTP 200**, incluye `feriados: 0`.
   - `GET /api/v1/dashboard/detalle/1?fecha=2026-11-05`: **HTTP 200**, `toleranciaAtrasoMin: 10`, `feriado: {esFeriado: false, descripcion: null}`.
   - `GET /api/v1/dashboard/detalle/1?fecha=2026-11-02`: **HTTP 200**, `feriado: {esFeriado: true, descripcion: "Día de los Difuntos"}`.
   - `archivos_pruebas/escenario_1_limpio/`: no existe en este entorno, por lo que no se ejecutó preview sobre esas muestras.

---

## 5. Riesgos / limitaciones restantes
- **Sin pruebas automatizadas (`pytest`/`vitest`):** pospuesto para la siguiente iteración según alcance.
- **Reevaluación histórica de feriados:** los registros ya evaluados previamente para `2026-11-02`/`2026-11-03` no se reescribieron automáticamente (para no alterar datos existentes); se reflejarán al invocar `POST /api/v1/imports/reevaluar` o cargar un reporte de ese rango.
- **Servicio `dcaa_frontend` (`5173`):** verificar que esté levantado antes de la demo.
- **Higiene menor pendiente:** `docker-compose.yml` mantiene secretos de entorno local y `solicitudes_novedades` sigue deduplicando por consulta (sin `UniqueConstraint` en BD).
