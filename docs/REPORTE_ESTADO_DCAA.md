# Reporte de Auditoría DCAA — Nettplus
Generado: 2026-12-15 09:29:24

## 1. Resumen de Archivos por Carpeta Principal

- **README.md/**: 1 archivos analizados, 9 líneas.
- **auditar_dcaa.py/**: 1 archivos analizados, 183 líneas.
- **backend/**: 10 archivos analizados, 782 líneas.
- **docker-compose.yml/**: 1 archivos analizados, 53 líneas.
- **frontend/**: 19 archivos analizados, 10202 líneas.

### Detalle de archivos de código (backend / frontend/src)

- `backend/base_datos.py` (19 líneas)
- `backend/control/auth_ctrl.py` (41 líneas)
- `backend/control/consulta_ctrl.py` (63 líneas)
- `backend/control/importacion_ctrl.py` (155 líneas)
- `backend/entidad/tablas.py` (105 líneas)
- `backend/main.py` (46 líneas)
- `backend/requirements.txt` (10 líneas)
- `backend/seguridad.py` (57 líneas)
- `backend/servicios/__init__.py` (0 líneas)
- `backend/servicios/importador_excel.py` (286 líneas)
- `frontend/src/App.jsx` (669 líneas)
- `frontend/src/api.js` (15 líneas)
- `frontend/src/estilos/tokens.css` (23 líneas)
- `frontend/src/frontera/VistaAltasBajas.jsx` (517 líneas)
- `frontend/src/frontera/VistaCargaReportes.jsx` (832 líneas)
- `frontend/src/frontera/VistaConfiguracionDO.jsx` (499 líneas)
- `frontend/src/frontera/VistaDashboardDiario.jsx` (798 líneas)
- `frontend/src/frontera/VistaDetalleColaborador.jsx` (546 líneas)
- `frontend/src/frontera/VistaHistorialCargas.jsx` (782 líneas)
- `frontend/src/frontera/VistaIndicadoresDO.jsx` (646 líneas)
- `frontend/src/frontera/VistaLogin.jsx` (729 líneas)
- `frontend/src/frontera/VistaResumenNomina.jsx` (649 líneas)
- `frontend/src/frontera/VistaUsuariosDO.jsx` (525 líneas)
- `frontend/src/main.jsx` (9 líneas)

## 2. Estado de Git y Ramas

### Ramas locales y remotas
```
* develop                                 63cb7de [origin/develop] Conectar login y carga de reportes con el backend real
  feature/etl-y-dashboards                89cb927 [origin/feature/etl-y-dashboards] feat(frontend): implementar 10 vistas bento y RBAC para RRHH, Contabilidad y DO
  main                                    17b50d3 [origin/main] feat: arquitectura base BCE, 11 entidades PostgreSQL, auth JWT/Argon2 y React
  remotes/origin/develop                  63cb7de Conectar login y carga de reportes con el backend real
  remotes/origin/feature/etl-y-dashboards 89cb927 feat(frontend): implementar 10 vistas bento y RBAC para RRHH, Contabilidad y DO
  remotes/origin/main                     17b50d3 feat: arquitectura base BCE, 11 entidades PostgreSQL, auth JWT/Argon2 y React
```
### Últimos commits por rama

**Rama `main`:**
```
17b50d3 (origin/main, main) feat: arquitectura base BCE, 11 entidades PostgreSQL, auth JWT/Argon2 y React
a85d227 chore: estructura inicial BCE y configuracion del repositorio
```
**Rama `develop`:**
```
63cb7de (HEAD -> develop, origin/develop) Conectar login y carga de reportes con el backend real
f605c62 Agregar importador de marcaciones, permisos y horas extras con vista previa
64b0694 Ignorar muestras y archivos locales en gitignore
d7cde46 Merge pull request #1 from LucasJG18/feature/etl-y-dashboards
89cb927 (origin/feature/etl-y-dashboards, feature/etl-y-dashboards) feat(frontend): implementar 10 vistas bento y RBAC para RRHH, Contabilidad y DO
17b50d3 (origin/main, main) feat: arquitectura base BCE, 11 entidades PostgreSQL, auth JWT/Argon2 y React
a85d227 chore: estructura inicial BCE y configuracion del repositorio
```
**Rama `feature/etl-y-dashboards`:**
```
89cb927 (origin/feature/etl-y-dashboards, feature/etl-y-dashboards) feat(frontend): implementar 10 vistas bento y RBAC para RRHH, Contabilidad y DO
17b50d3 (origin/main, main) feat: arquitectura base BCE, 11 entidades PostgreSQL, auth JWT/Argon2 y React
a85d227 chore: estructura inicial BCE y configuracion del repositorio
```
### Diff resumido `main..develop`
```
.gitignore                                        |   6 +
 backend/control/consulta_ctrl.py                  |  63 ++
 backend/control/importacion_ctrl.py               | 155 ++++
 backend/main.py                                   |   6 +-
 backend/servicios/__init__.py                     |   0
 backend/servicios/importador_excel.py             | 286 ++++++++
 frontend/public/logo-nettplus.png                 | Bin 0 -> 351968 bytes
 frontend/src/App.jsx                              | 703 ++++++++++++++++--
 frontend/src/estilos/tokens.css                   |  40 +-
 frontend/src/frontera/VistaAltasBajas.jsx         | 517 ++++++++++++++
 frontend/src/frontera/VistaCargaReportes.jsx      | 832 ++++++++++++++++++++++
 frontend/src/frontera/VistaConfiguracionDO.jsx    | 499 +++++++++++++
 frontend/src/frontera/VistaDashboardDiario.jsx    | 798 +++++++++++++++++++++
 frontend/src/frontera/VistaDetalleColaborador.jsx | 546 ++++++++++++++
 frontend/src/frontera/VistaHistorialCargas.jsx    | 782 ++++++++++++++++++++
 frontend/src/frontera/VistaIndicadoresDO.jsx      | 646 +++++++++++++++++
 frontend/src/frontera/VistaLogin.jsx              | 793 +++++++++++++++++++--
 frontend/src/frontera/VistaResumenNomina.jsx      | 649 +++++++++++++++++
 frontend/src/frontera/VistaUsuariosDO.jsx         | 525 ++++++++++++++
 19 files changed, 7692 insertions(+), 154 deletions(-)
```
### Diff resumido `develop..feature/etl-y-dashboards`
```
.gitignore                                   |   6 -
 backend/control/consulta_ctrl.py             |  63 ------
 backend/control/importacion_ctrl.py          | 155 ---------------
 backend/main.py                              |   6 +-
 backend/servicios/__init__.py                |   0
 backend/servicios/importador_excel.py        | 286 ---------------------------
 frontend/src/frontera/VistaCargaReportes.jsx |  97 ++++-----
 frontend/src/frontera/VistaLogin.jsx         |  41 +---
 8 files changed, 45 insertions(+), 609 deletions(-)
```
### Estado actual del working tree
```
M docker-compose.yml
?? auditar_dcaa.py
```

## 3. Backend: Endpoints y Tablas Detectadas

### Endpoints (@app / @router)

- `GET /api/health`  ← `backend/main.py`
- `POST /login`  ← `backend/control/auth_ctrl.py`
- `GET /employees`  ← `backend/control/consulta_ctrl.py`
- `GET /attendance`  ← `backend/control/consulta_ctrl.py`
- `GET /alerts`  ← `backend/control/consulta_ctrl.py`
- `POST /preview`  ← `backend/control/importacion_ctrl.py`
- `POST /confirm`  ← `backend/control/importacion_ctrl.py`

### Tablas / Modelos SQLAlchemy

- `Clase Base: LoginRequest`  ← `backend/control/auth_ctrl.py`
- `Clase Base: Area`  ← `backend/entidad/tablas.py`
- `Clase Base: CargaArchivo`  ← `backend/entidad/tablas.py`
- `Clase Base: Colaborador`  ← `backend/entidad/tablas.py`
- `Clase Base: ConfiguracionReglas`  ← `backend/entidad/tablas.py`
- `Clase Base: Marcacion`  ← `backend/entidad/tablas.py`
- `Clase Base: MovimientoPersonal`  ← `backend/entidad/tablas.py`
- `Clase Base: RegistroAsistenciaEvaluada`  ← `backend/entidad/tablas.py`
- `Clase Base: Sesion`  ← `backend/entidad/tablas.py`
- `Clase Base: SolicitudNovedad`  ← `backend/entidad/tablas.py`
- `Clase Base: TurnoAsignado`  ← `backend/entidad/tablas.py`
- `Clase Base: Usuario`  ← `backend/entidad/tablas.py`
- `areas`  ← `backend/entidad/tablas.py`
- `cargas_archivo`  ← `backend/entidad/tablas.py`
- `colaboradores`  ← `backend/entidad/tablas.py`
- `configuracion_reglas`  ← `backend/entidad/tablas.py`
- `marcaciones`  ← `backend/entidad/tablas.py`
- `movimientos_personal`  ← `backend/entidad/tablas.py`
- `registros_asistencia_evaluada`  ← `backend/entidad/tablas.py`
- `sesiones`  ← `backend/entidad/tablas.py`
- `solicitudes_novedades`  ← `backend/entidad/tablas.py`
- `turnos_asignados`  ← `backend/entidad/tablas.py`
- `usuarios`  ← `backend/entidad/tablas.py`

## 4. Frontend: Llamadas a API y Posibles Mocks

### Llamadas / Endpoints referenciados en JS/JSX

- `frontend/src/api.js:11` → `fetch(`${API_URL}${ruta}``
- `frontend/src/frontera/VistaCargaReportes.jsx:47` → `fetch(`${API}${ruta}``
- `frontend/src/frontera/VistaCargaReportes.jsx:164` → `/api/v1/imports/preview`
- `frontend/src/frontera/VistaCargaReportes.jsx:178` → `/api/v1/imports/confirm`
- `frontend/src/frontera/VistaLogin.jsx:83` → `fetch('http://localhost:8000/api/auth/login'`

### Posibles Mocks / TODOs en Frontend

- `frontend/src/frontera/VistaCargaReportes.jsx:7` → `ejemplo: 'marcaciones_oct.xlsx',`
- `frontend/src/frontera/VistaCargaReportes.jsx:13` → `ejemplo: 'permisos_oct.xlsx',`
- `frontend/src/frontera/VistaCargaReportes.jsx:19` → `ejemplo: 'extras_oct.xlsx',`
- `frontend/src/frontera/VistaCargaReportes.jsx:25` → `ejemplo: 'vacaciones_oct.xlsx',`
- `frontend/src/frontera/VistaCargaReportes.jsx:31` → `ejemplo: 'turnos_oct.xlsx',`
- `frontend/src/frontera/VistaCargaReportes.jsx:643` → `title={cargado ? item.nombre : `Ej. ${slot.ejemplo}`}`
- `frontend/src/frontera/VistaCargaReportes.jsx:660` → `Ej. {slot.ejemplo}`

## 5. Posibles TODOs / Stubs / Mocks en Python

- `auditar_dcaa.py:71` → `if re.search(r'\b(TODO|FIXME|NotImplemented|pass\s*#|mock|dummy|hardcode)\b', line, re.I):`
- `auditar_dcaa.py:90` → `if re.search(r'\b(TODO|FIXME|mock|dummy|hardcoded|datosQuemados|ejemplo)\b', line, re.I):`
- `auditar_dcaa.py:164` → `md.append("_Sin coincidencias de mock/TODO en frontend._")`
- `auditar_dcaa.py:180` → `print(f"   - Alertas TODO/Mock backend: {len(py_todos)} | frontend: {len(js_mocks)}")`