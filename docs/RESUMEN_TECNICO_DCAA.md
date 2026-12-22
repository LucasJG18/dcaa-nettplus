# Resumen Técnico DCAA — Nettplus
- **Fecha/hora de auditoría:** 2026-12-22 14:02 (-05:00)
- **Rama Git actual:** `feature/refinamiento-final-nettplus`
- **Último commit:** `d20ba46` (`feat: seguridad Argon2/423, ETL atomico con idZBioTime, motor HE min, DO corte 21-20, areas reales y pulido visual Nettplus`)
- **Estado working tree:** Sucio — `M docker-compose.yml`; archivos sin seguimiento: `#file: backend`, `REPORTE_ESTADO_DCAA.md`, `REPORTE_MUESTRAS.md`, `archivos/`, `auditar_dcaa.py`, `inspeccionar_muestras.py`, `smoke_test.sh`.

## 1. Estado general (semáforo: OK / Parcial / Pendiente)
- **Estado global:** **Parcial (listo para demo funcional con brechas acotadas)**
- **Seguridad y Autenticación:** **OK** (Argon2id + migración automática, JWT con `sub/rol/exp/jti/sid`, bloqueo HTTP `423` tras 5 intentos, inactividad 15 min, RBAC por endpoint).
- **ETL / Importador:** **Parcial** (`Marcaciones`, `Permiso`, `HoraExtra` operativos y atómicos; `ConsolidadoHoras` solo se analiza/cuenta sin persistir; `Turnos` y `Vacaciones` pendientes).
- **Motor de Evaluación y Nómina:** **OK** con observaciones menores (sin N+1, `min(aprobadas, marcadas)`, corte 21–20, export `.xlsx`/`.pdf` auditada con hash SHA-256; falta caso HE sin turno y catálogo de feriados).
- **Módulo DO:** **OK** (indicadores alineados al corte 21–20, `atrasosPorArea`, `historicoMensual`, movimientos con nombre/área, import histórico `.xlsx`/`.csv`, usuarios y configuración).
- **Frontend (10 vistas):** **OK** (todas conectadas a la API real sin mocks, paleta Nettplus `#243385`/`#73BE42`/`#FDEA18`, barra Corte 21–20, paginación/orden/buscador y drawer de explicabilidad).
- **Operación y Calidad:** **Parcial** (sin pruebas automatizadas `pytest`/`vitest`; frontend no está escuchando en `5173` al momento de la auditoría; `archivos/` no está en `.gitignore`).

## 2. Arquitectura y stack
| Componente | Tecnología | Ruta | Estado |
|---|---|---|---|
| Base de datos | PostgreSQL 16 (`postgres:16-alpine`), puerto host `5433` | `docker-compose.yml` (`dcaa_postgres`) | **OK** (puerto `5433` abierto) |
| Backend API | FastAPI + Uvicorn `--reload`, Python 3.12, SQLAlchemy, psycopg | `backend/` (`dcaa_backend`, puerto `8000`) | **OK** (`GET /api/health` → HTTP `200`) |
| Seguridad | `argon2-cffi`, `PyJWT` (`HS256`), tabla `sesiones` | `backend/seguridad.py` | **OK** |
| ETL Excel/CSV | `openpyxl`, `pandas`, `csv` | `backend/servicios/importador_excel.py` | **Parcial** (faltan `Turnos` y `Vacaciones`) |
| Motor Evaluación | Python puro + SQLAlchemy precargado en diccionarios | `backend/servicios/motor_evaluacion.py` | **OK** |
| Exportaciones | `openpyxl` (`.xlsx`) y `reportlab==4.2.5` (`.pdf`) | `backend/control/nomina_ctrl.py` | **OK** |
| Frontend SPA | React `19.3.1`, Vite `8.4.0`, Recharts `3.11.3` | `frontend/src/` (`dcaa_frontend`, puerto `5173`) | **Parcial** (puerto `5173` cerrado en esta auditoría) |
| Estilos / Tokens | CSS custom properties (paleta Nettplus) + estilos inline por vista | `frontend/src/estilos/tokens.css` | **OK** |

## 3. Base de datos
Definida en `backend/entidad/tablas.py` (11 entidades, `Base.metadata.create_all` en startup + `ALTER TABLE` seguro para `idZBioTime` en PostgreSQL):

| Tabla | Propósito | Campos críticos | Observaciones |
|---|---|---|---|
| `usuarios` | Cuentas de acceso por rol | `idUsuario`, `username` (unique), `passwordHash`, `rol`, `estadoCuenta`, `intentosFallidos`, `bloqueadoHasta` | Roles: `RRHH`, `Contabilidad`, `DO`. Seed automático si está vacía. |
| `sesiones` | Control de inactividad RS-05 | `idSesion` (PK), `idUsuario` (FK), `fechaInicio`, `ultimaActividad`, `activa` | Se invalida tras 15 min de inactividad. |
| `areas` | Catálogo de áreas/departamentos | `idArea`, `nombreArea` (unique), `activa` | Seed: `Operaciones`, `Soporte Técnico`, `Administración`. Departamentos numéricos se normalizan como `Departamento <id>`. |
| `colaboradores` | Padrón de personal | `idColaborador`, `idArea` (FK), `idZBioTime` (idx), `cedula` (unique, idx), `nombresCompletos`, `estadoRegistro`, `fechaIngreso`, `fechaSalida` | `idZBioTime` agregado vía `ALTER TABLE IF NOT EXISTS` en `main.py` para compatibilidad sin Alembic. |
| `cargas_archivo` | Bitácora/auditoría de cargas ETL | `idCarga`, `tipoReporte`, `nombreArchivo`, `fechaHoraCarga`, `registrosProcesados`, `estadoCarga` | Usada por `/api/v1/cargas/historial` y `ultimaCarga` del dashboard. |
| `turnos_asignados` | Turnos diarios por colaborador | `idColaborador` (FK), `fecha`, `codigoTurno`, `horaEntrada`, `horaSalida`, `cruzaMedianoche`, `esCambioAprobado` | `UniqueConstraint(idColaborador, fecha)` (impide coexistir turno base y cambio aprobado como filas separadas; se sobreescribe). |
| `marcaciones` | Jornadas emparejadas E/S | `idColaborador` (FK), `fechaJornada`, `horaEntradaReal`, `horaSalidaReal`, `esIncompleta` | `UniqueConstraint(idColaborador, fechaJornada)`. |
| `solicitudes_novedades` | Permisos, vacaciones, HE | `idColaborador` (FK), `tipoNovedad`, `fechaInicio`, `fechaFin`, `horas`, `estadoAprobacion` | **Sin `UniqueConstraint` en BD**; deduplicación solo a nivel de consulta en `importacion_ctrl.py`. |
| `registros_asistencia_evaluada` | Resultado diario evaluado | `idColaborador` (FK), `fecha`, `estadoAsistencia`, `minutosAtraso`, `horasExtrasAprobadas` | `UniqueConstraint(idColaborador, fecha)`. |
| `movimientos_personal` | Historial de altas y bajas | `idMovimiento`, `idColaborador` (FK), `tipoMovimiento`, `fechaEfectiva`, `observacion` | Alimenta rotación y bajas en módulo DO. |
| `configuracion_reglas` | Parámetros configurables | `toleranciaAtrasoMin`, `reglaHorasExtras`, `columnasPlantillaNomina` | Seed con tolerancia `5` min y regla `"Solo solicitudes Aprobado"`. |

## 4. API Backend
| Método | Ruta | Rol requerido | Estado | Observaciones |
|---|---|---|---|---|
| `GET` | `/api/health` | Público | **OK** | Responde `{"sistema":"DCAA Nettplus","estado":"Operativo"}`. |
| `POST` | `/api/auth/login` | Público | **OK** | Argon2id, bloqueo `423` al 5.º fallo, JWT 30 min (`sub/rol/exp/jti/sid`). |
| `POST` | `/api/v1/imports/preview` | `RRHH` | **OK** | Soporta `archivo` o `file`. Rechaza `.txt` con mensaje explicativo. |
| `POST` | `/api/v1/imports/confirm` | `RRHH` | **Parcial** | Transacción atómica con rollback y reevaluación acotada a 45 días. Rechaza `Turnos` (`400`); no soporta `Vacaciones`. |
| `POST` | `/api/v1/imports/reevaluar` | `RRHH` | **OK** | Reevalúa rango `desde`/`hasta` (`YYYY-MM-DD`). |
| `GET` | `/api/v1/employees` | `RRHH`, `Contabilidad`, `DO` | **OK** | Ordenado por `nombresCompletos`. |
| `GET` | `/api/v1/attendance` | `RRHH`, `Contabilidad`, `DO` | **OK** | Filtros `desde`, `hasta`, `cedula`, límite `500`. |
| `GET` | `/api/v1/alerts` | `RRHH`, `Contabilidad` | **OK** | Marcaciones incompletas, solicitudes `Pendiente` y `PendienteAlta` (límite 200 c/u). |
| `GET` | `/api/v1/dashboard/diario` | `RRHH` | **OK** | KPIs + filas filtrables por `fecha`, `idArea`, `estado`, `cedula`. |
| `GET` | `/api/v1/dashboard/detalle/{cedula}` | `RRHH` | **Parcial** | No devuelve `toleranciaAtrasoMin` en `evaluacion` (frontend cae a `?? 5`). |
| `GET` | `/api/v1/cargas/historial` | `RRHH`, `Contabilidad`, `DO` | **OK** | Últimas 100 cargas. |
| `GET` | `/api/v1/nomina/resumen` | `Contabilidad`, `DO` | **OK** | Corte 21–20, `area`, `diasTrabajados`, filtros `idArea`/`q`, `areasDisponibles`. |
| `GET` | `/api/v1/nomina/export` | `Contabilidad` | **OK** | Exporta `.xlsx` y `.pdf` con encabezado Nettplus, reglas, totales y hash SHA-256 (10 chars). |
| `GET` | `/api/v1/do/indicadores` | `DO` | **OK** | Corte 21–20 (`desde`/`hasta` opcionales), `tasaAtrasos`, `atrasosPorArea`, `historicoMensual` (6 cortes), `areasDisponibles`. |
| `GET` | `/api/v1/do/movimientos` | `DO` | **OK** | Join `Colaborador` + outerjoin `Area` → incluye `cedula`, `nombresCompletos`, `area`. |
| `POST` | `/api/v1/do/movimientos` | `DO` | **OK** | Registra Alta/Baja y actualiza `estadoRegistro` del colaborador. |
| `POST` | `/api/v1/do/movimientos/import` | `DO` | **OK** | Importa `.xlsx`/`.xls`/`.csv`, tolerante a filas inválidas, commit con rollback. |
| `GET/POST` | `/api/v1/do/usuarios` | `DO` | **OK** | Lista y crea usuarios con Argon2id. |
| `PUT` | `/api/v1/do/usuarios/{id_usuario}` | `DO` | **OK** | Actualiza rol y contraseña opcional. |
| `GET/PUT` | `/api/v1/do/configuracion` | `DO` | **OK** | Lee/actualiza `toleranciaAtrasoMin`, `reglaHorasExtras`, `columnasPlantillaNomina`. |

## 5. Seguridad
- [x] **Argon2id:** `argon2.PasswordHasher()` en `backend/seguridad.py` (`generar_hash`/`verificar_hash`). Incluye migración automática en login desde MD5/SHA1/SHA256/texto plano vía `necesita_migracion()`.
- [x] **JWT:** Incluye `sub`, `rol`, `exp` (30 min), `jti` y `sid`; valida existencia de `jti` en `exigir_rol`.
- [x] **Bloqueo HTTP 423 (RS-02):** Al 5.º intento fallido consecutivo fija `bloqueadoHasta = now + 15 min` y responde `423`.
- [x] **Inactividad 15 min (RS-05):** `exigir_rol` valida `ahora - sesion.ultimaActividad <= 15 min`; si expira desactiva sesión y responde `401`.
- [x] **RBAC:** Todos los endpoints privados usan `Depends(exigir_rol(...))`. El rol `DO` ya no tiene vistas `RRHH` en su menú lateral.
- [x] **CORS:** `allow_origin_regex=r"http://.*:5173"` con `allow_credentials=True`, `allow_methods=["*"]`, `allow_headers=["*"]` (permite acceso por IP LAN).
- [ ] **Secretos (observación):** `docker-compose.yml` expone `JWT_SECRET: clave_secreta_dcaa_nettplus_2026` y `base_datos.py` conserva credenciales por defecto en código. Aceptable en entorno académico local, debe externalizarse a `.env` en despliegue.
- [x] **Logs:** No existen `print()` ni llamadas a `logging` que impriman contraseñas o tokens en `backend/`.

## 6. ETL e Importador
- **Marcaciones:** **OK.** Multi-hoja, detecta fila banner/metadata (`Id del Empleado:`, `Nombres:`, `Departamento:`), empareja entradas/salidas por jornada y asocia salidas post-medianoche (`hour < 6`) al día anterior.
- **Permiso:** **OK.** Extrae fechas/horas, código de pago, estado (`Aprobado`/`Pendiente`) y omite `Rechazado`/`Revocado`.
- **HoraExtra:** **OK.** Calcula horas y clasifica estado (`Aprobado`/`Pendiente`).
- **ConsolidadoHoras:** **Parcial.** Se detecta y parsea, pero `/confirm` solo contabiliza registros en `CargaArchivo` sin persistirlos en tabla propia.
- **Turnos:** **Pendiente.** Detectado por `_detectar_tipo_hoja`, pero `/confirm` retorna `400` ("pendiente de plantilla Excel estandarizada").
- **Vacaciones:** **Pendiente.** No se detecta ni parsea en `importador_excel.py` aunque el motor contempla `tipoNovedad == "Vacaciones"`.
- **Áreas y colaboradores:** `normalizar_area()` evita IDs numéricos crudos convirtiéndolos a `Departamento <id>` y vacíos a `Sin área`. `_get_or_create_colab()` busca primero por `idZBioTime` y luego por `cedula`.
- **Idempotencia y atomicidad:** Transacción única con `try/except` y `db.rollback()` en `/confirm` (`evaluar_rango(..., commit=False)` antes de `db.commit()`). `Marcacion` hace upsert por clave única; `SolicitudNovedad` deduplica por consulta (falta constraint físico en BD). Rango de reevaluación acotado a máximo 45 días.

## 7. Motor de Evaluación y Nómina
- **Optimización:** Precarga en diccionarios (`turnos`, `marcaciones`, `solicitudes`, `evaluaciones`) antes del bucle por colaborador/fecha — sin consultas N+1.
- **Prioridad de estados:** `Vacaciones` → `Permiso` → `SinTurno` (nunca `Ausente` sin turno) → `Incompleta` → `Atraso` (`diff > toleranciaAtrasoMin`) → `Presente` → `Ausente`.
- **Turno vigente / post-medianoche:** Prioriza `esCambioAprobado` si existe y contempla `cruzaMedianoche` al proyectar `salida_teorica` y `salida_real`.
- **Regla de Horas Extras:** `min(aprobadas, horas_marcadas)` cuando ambas `> 0`; de lo contrario `0.0`. Solo considera solicitudes con `estadoAprobacion == "Aprobado"`.
  - *Brecha detectada:* Si `turno is None` (ej. fin de semana/feriado sin turno asignado) aunque exista `HoraExtra` aprobada y marcación, `horas_marcadas` queda en `0.0` y el resultado es `0.0` HE.
- **Nómina (Corte 21–20):** Del 21 del mes anterior al 20 del mes actual. `_consolidar` devuelve `area`, `diasTrabajados` (`Presente`, `Atraso`, `Incompleta`, `Permiso`), `diasEvaluados`, `minutosAtraso`, `ausencias` y `horasExtras`. Orden por defecto: `horasExtras DESC, ausencias DESC, minutosAtraso DESC, nombres ASC`.
- **Exportación auditada:** `.xlsx` y `.pdf` incluyen encabezado textual `Nettplus`, rango de corte, fecha/hora, usuario que exporta, snapshot de `toleranciaAtrasoMin` y `reglaHorasExtras`, fila `TOTALES` y hash corto SHA-256 (`[:10]`).

## 8. Módulo DO
- **Indicadores (`GET /api/v1/do/indicadores`):** Alineado al corte 21–20 (acepta `desde`/`hasta`). Calcula `headcountActivo`, `tasaAtrasos`, `tasaAusentismo`, `horasExtrasTotales`, `tasaRotacion`, `bajasMes`, `atrasosPorArea`, `historicoMensual` (últimos 6 cortes) y `areasDisponibles`.
- **Movimientos (`GET/POST /api/v1/do/movimientos`):** Join con `Colaborador` y `Area` (`cedula`, `nombresCompletos`, `area`). Actualiza `estadoRegistro` (`Activo`/`Inactivo`).
- **Importación histórica (`POST /api/v1/do/movimientos/import`):** Soporta `.xlsx`/`.xls`/`.csv`, normaliza encabezados, crea áreas inexistentes y devuelve conteo de procesados + errores por fila.
- **Usuarios (`GET/POST/PUT /api/v1/do/usuarios`):** Gestión de cuentas por rol con Argon2id (sin endpoint de desactivación/borrado).
- **Configuración (`GET/PUT /api/v1/do/configuracion`):** Persiste tolerancia de atraso, regla de HE y columnas de plantilla de nómina.

## 9. Frontend
- **`api.js`:** URL dinámica respecto a `window.location.hostname` (evita fallo de `localhost` desde IP LAN), `Authorization: Bearer`, `descargarBlobApi` para descargas autenticadas.
- **`App.jsx`:** Orden lógico de menú (`RRHH`: Dashboard → Carga → Historial → Detalle; `Contabilidad`: Resumen nómina → Formato; `DO`: Indicadores → Altas/bajas → Usuarios → Configuración). Sin vistas RRHH en menú DO. Vista inicial por rol garantizada. Barra superior `Corte 21-20` con días restantes y última carga.
- **`tokens.css`:** Paleta oficial Nettplus (`#243385`, `#73BE42`, `#FDEA18`), degradado 330°, tablas con `sticky th` y `tabular-nums`.

| Vista | Conectada a API | Paginación / Búsqueda / Orden | Mocks restantes | Observaciones |
|---|---|---|---|---|
| `VistaLogin.jsx` | **SÍ** (`POST /api/auth/login`) | N/A | Solo `DEMO_USERS` (autocompletado/metadatos) | Soporta email mapeado y username directo; manejo `423` y `401/403`. |
| `VistaDashboardDiario.jsx` | **SÍ** (`/dashboard/diario`, `/alerts`, `/dashboard/detalle/{cedula}`) | **SÍ** (buscador, selector filas, paginación, orden) | Ninguno | Incluye drawer `"¿Por qué este resultado?"` y badge post-medianoche. `toleranciaAtrasoMin` cae a `?? 5`. |
| `VistaCargaReportes.jsx` | **SÍ** (`/imports/preview`, `/imports/confirm`, `/employees`) | N/A | Ninguno | Usa `peticionApi` con `FormData`. Muestra `idsDesconocidos` desde `PendienteAlta`. |
| `VistaHistorialCargas.jsx` | **SÍ** (`/cargas/historial`) | **SÍ** (fechas, estado, paginación 6 filas) | Ninguno | Exporta CSV y modal de detalle. |
| `VistaDetalleColaborador.jsx` | **SÍ** (`/employees`, `/dashboard/detalle/{cedula}`, `/attendance`) | Selector + fecha + búsqueda global | Ninguno | Incluye sección `"¿Por qué este resultado?"`. `toleranciaAtrasoMin` cae a `?? 5`. |
| `VistaResumenNomina.jsx` | **SÍ** (`/nomina/resumen`, `/nomina/export`) | **SÍ** (buscador, área, paginación 10–50, orden) | Ninguno | Totales, tooltips `Días eval.` / `Días trab.`, modal de columnas conectado a export blob `.xlsx`/`.pdf`. |
| `VistaIndicadoresDO.jsx` | **SÍ** (`/do/indicadores`) | Filtros corte y área | Ninguno | Renderiza `tasaAtrasos`, `atrasosPorArea` y `historicoMensual` (SVG dinámico). |
| `VistaAltasBajas.jsx` | **SÍ** (`/do/movimientos`, `/do/movimientos/import`, `/employees`) | Pendientes clicables | Ninguno | Tabla con nombre, cédula y área; dropzone conectado a `/movimientos/import`. |
| `VistaUsuariosDO.jsx` | **SÍ** (`/do/usuarios`) | Buscador y filtro por rol | Ninguno | CRUD crear/editar (sin desactivar usuario en backend). |
| `VistaConfiguracionDO.jsx` | **SÍ** (`/do/configuracion`) | Reordenamiento drag/flechas | Ninguno | Persiste tolerancia, regla HE y columnas de plantilla. |

## 10. Trazabilidad ERS / Casos de Uso
| ID | Descripción resumida | Estado | Evidencia principal |
|---|---|---|---|
| **UC-001** | Autenticación, bloqueo 423, inactividad y RBAC | **Implementado** | `seguridad.py`, `auth_ctrl.py`, `VistaLogin.jsx` |
| **UC-002** | Carga y validación de reportes Excel Z-BioTime | **Parcial** | `importacion_ctrl.py`, `importador_excel.py`, `VistaCargaReportes.jsx` (faltan `Turnos` y `Vacaciones`) |
| **UC-003** | Evaluación automática de asistencia y HE | **Implementado** | `motor_evaluacion.py` (con brecha menor de HE sin turno y sin catálogo feriados) |
| **UC-004** | Dashboard diario RRHH y alertas | **Implementado** | `consulta_ctrl.py`, `VistaDashboardDiario.jsx` |
| **UC-005** | Detalle y explicabilidad por colaborador | **Implementado** | `consulta_ctrl.py`, `VistaDetalleColaborador.jsx`, drawer en `VistaDashboardDiario.jsx` |
| **UC-006** | Resumen de nómina corte 21–20 y exportación | **Implementado** | `nomina_ctrl.py`, `VistaResumenNomina.jsx` |
| **UC-007** | Indicadores estratégicos DO y rotación | **Implementado** | `do_ctrl.py`, `VistaIndicadoresDO.jsx` |
| **UC-008** | Administración DO (altas/bajas, usuarios, config) | **Implementado** | `do_ctrl.py`, `VistaAltasBajas.jsx`, `VistaUsuariosDO.jsx`, `VistaConfiguracionDO.jsx` |
| **OBJ-01** | Automatizar ingesta/normalización de Z-BioTime | **Parcial** | Faltan parsers de `Turnos` y `Vacaciones` y persistencia de `ConsolidadoHoras`. |
| **OBJ-02** | Evaluar asistencia, atrasos y HE con reglas trazables | **Implementado** | Motor optimizado, `toleranciaAtrasoMin`, `min(aprobadas, marcadas)`, drawer explicativo. |
| **OBJ-03** | Generar resumen y exportación auditable de nómina 21–20 | **Implementado** | `nomina_ctrl.py` + `VistaResumenNomina.jsx` (encabezado, reglas, totales, SHA-256). |
| **OBJ-04** | Proveer indicadores y gestión DO con control RBAC | **Implementado** | `do_ctrl.py` + 4 vistas DO sin acceso cruzado a rutas RRHH. |

## 11. Hallazgos, deuda técnica y riesgos
- **P0 (Bloqueante / Funcional clave):**
  1. **Importación de `Turnos` pendiente:** `/api/v1/imports/confirm` rechaza `Turnos` con `400`; sin turnos reales la mayoría de jornadas pueden caer en `SinTurno` o no calcular atrasos/HE reales.
  2. **Importación de `Vacaciones` ausente:** `importador_excel.py` no detecta ni parsea hojas de vacaciones.
- **P1 (Importante antes de entrega):**
  3. **HE sin turno asignado da `0.0`:** en `motor_evaluacion.py` (línea 150), si `turno is None` en fin de semana/feriado con HE aprobada y marcación real, `horas_marcadas` no se calcula.
  4. **Falta `toleranciaAtrasoMin` en `/api/v1/dashboard/detalle/{cedula}`:** `consulta_ctrl.py` no envía ese campo y las vistas muestran `?? 5` fijo aunque DO modifique la tolerancia.
  5. **Servicio frontend (`5173`) no levantado** durante la auditoría (`HTTP 000`) y `docker-compose.yml` tiene cambios locales sin commitear.
  6. **Ausencia total de pruebas automatizadas** (`pytest` / `vitest`).
  7. **`ConsolidadoHoras` no persiste** sus filas en ninguna tabla de BD.
  8. **Sin catálogo de feriados** para distinguir días festivos de ausencias cuando exista turno base.
- **P2 (Deuda técnica / Higiene):**
  9. `.gitignore` no excluye `archivos/` ni `archivos_pruebas/`, y existe archivo suelto `#file: backend` en la raíz.
  10. `solicitudes_novedades` no tiene `UniqueConstraint` en PostgreSQL (solo check en aplicación).
  11. `turnos_asignados` tiene `UniqueConstraint(idColaborador, fecha)` que impide guardar turno original y cambio aprobado simultáneamente.
  12. `backend/requirements.txt` duplica `reportlab` (líneas 7 y 11).
  13. `backend/main.py` usa `@app.on_event("startup")` (deprecado en FastAPI moderno; migrar a `lifespan`).
  14. Secretos hardcodeados en `docker-compose.yml` / fallback de `base_datos.py` y `VITE_API_URL=http://localhost:8000` en Compose.
  15. Errores de ESLint preexistentes en frontend (`react-hooks/set-state-in-effect` / `react-hooks/purity` en `VistaLogin.jsx`).
  16. `ultimaCarga` en la barra superior de `App.jsx` no se precarga desde `/api/v1/cargas/historial` al iniciar sesión.
  17. No existe endpoint para activar/desactivar cuentas de usuario en `do_ctrl.py`.

## 12. Recomendaciones para cierre/entrega
1. **Plantillas y ETL pendientes:** Definir plantilla `.xlsx` estandarizada de `Turnos` (con `cruzaMedianoche` y `esCambioAprobado`) y parser de `Vacaciones`, además de persistir o documentar claramente el rol de `ConsolidadoHoras`.
2. **Ajustes rápidos de precisión:** Devolver `toleranciaAtrasoMin` en `/api/v1/dashboard/detalle/{cedula}`, manejar cálculo de HE cuando hay marcación + HE aprobada sin turno (feriado/fin de semana) y agregar catálogo de feriados si el alcance académico lo exige.
3. **Calidad y pruebas:** Agregar suite mínima `pytest` (login/423/RBAC, motor HE `min(aprobado, marcado)`, corte 21–20, atomicidad ETL) y resolver warnings/errores de `npm run lint`.
4. **Higiene del repositorio y demo:** Actualizar `.gitignore` (`archivos/`, `archivos_pruebas/`), eliminar el archivo accidental `#file: backend`, revisar y commitear `docker-compose.yml` si corresponde, quitar duplicado de `reportlab` en `requirements.txt` y levantar `dcaa_frontend` en `5173` antes de la presentación.
