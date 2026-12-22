# DCAA — Dashboard Automatizado de Control de Asistencia y Ausentismos (Nettplus)

Sistema web para automatizar la consolidación de reportes de **Z-BioTime**, evaluar asistencia bajo turnos rotativos (incluidas salidas posteriores a medianoche), generar el resumen de nómina del corte **21–20** y proveer indicadores de gestión a **Desarrollo Organizacional (DO)**.

---

## 1. Stack tecnológico

| Componente | Tecnología |
| :--- | :--- |
| **Backend** | FastAPI + SQLAlchemy |
| **Base de datos** | PostgreSQL 16 |
| **Frontend** | React 19 + Vite |
| **Seguridad** | Argon2id + JWT + RBAC |
| **Roles** | RRHH / Contabilidad / DO |
| **Despliegue** | Docker Compose |

---

## 2. Arranque rápido

Requisitos: **Docker** y **Docker Compose**.

```bash
docker compose up -d --build
```

| Servicio | URL / Dirección |
| :--- | :--- |
| **Frontend** | `http://localhost:5173` |
| **API Docs (Swagger)** | `http://localhost:8000/docs` |
| **PostgreSQL** | `localhost:5433` |
| **Base de datos** | `dcaa_nettplus` |

---

## 3. Usuarios demo (seed automático)

| Rol | Correo | Usuario / Contraseña |
| :--- | :--- | :--- |
| **RRHH** | `rrhh@nettplus.ec` | `rrhhNettplus2026*` |
| **Contabilidad** | `contabilidad@nettplus.ec` | `contabilidadNettplus2026*` |
| **DO** | `tcordova@nettplus.ec` | `do_talentoNettplus2026*` |

> **Nota:** Credenciales solo para desarrollo/pruebas. Reemplazar antes de producción.

---

## 4. Estructura del proyecto

```text
DCAA/
├── backend/
│   ├── control/          # Controladores / endpoints (frontera/API)
│   ├── servicios/        # ETL y motor de evaluación
│   ├── entidad/          # Modelos SQLAlchemy
│   ├── base_datos.py
│   ├── seguridad.py
│   ├── main.py
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── estilos/      # tokens.css (paleta Nettplus)
│       ├── frontera/     # 10 vistas Bento
│       ├── api.js
│       └── App.jsx
├── scripts/
│   └── generar_archivos_prueba.py
├── docs/                 # ERS, resúmenes, auditoría
├── docker-compose.yml
└── README.md
```

| Directorio / Archivo | Responsabilidad |
| :--- | :--- |
| `backend/control/` | Endpoints de la API por módulo |
| `backend/servicios/importador_excel.py` | Importación y consolidación de Excel Z-BioTime |
| `backend/servicios/motor_evaluacion.py` | Evaluación de asistencia, atrasos, ausencias y HE |
| `backend/entidad/tablas.py` | Entidades y restricciones SQLAlchemy |
| `frontend/src/frontera/` | 10 vistas (RRHH, Contabilidad, DO) |
| `scripts/` | Generación de escenarios de prueba |
| `docs/` | Documentación técnica y auditoría |

---

## 5. Datos de prueba

```bash
python scripts/generar_archivos_prueba.py
```

Genera `archivos_pruebas/` con **4 escenarios**:

| Escenario | Descripción |
| :--- | :--- |
| **Limpio** | Información estructurada y sin inconsistencias |
| **Sucio** | Datos con errores e inconsistencias |
| **Inválidos** | Registros no válidos (columnas faltantes, vacíos, `.txt`) |
| **Incompleto** | Faltan tipos de reportes |

`archivos_pruebas/` está en `.gitignore` y no se versiona.

---

## 6. Reglas de negocio implementadas

### 6.1 Corte de nómina
Del día **21** del mes anterior al día **20** del mes actual.

### 6.2 Turnos rotativos y salidas post-medianoche
- Una salida después de `00:00` pertenece a la jornada del día anterior.
- Se evalúa contra el turno vigente del colaborador.
- Se soportan turnos que cruzan medianoche (`cruzaMedianoche`).

### 6.3 Solicitudes

| Estado | Tratamiento |
| :--- | :--- |
| **Aprobado** | Afecta cálculos |
| **Pendiente** | Genera alerta, no afecta cálculos |
| **Rechazado** | Se omite |
| **Revocar** | Se omite |

### 6.4 Horas extras (HE)

```text
HE_finales = min(HE_aprobadas_solicitadas, HE_marcadas_despues_del_turno)
```

### 6.5 Colaboradores sin turno
Estado `SinTurno` (no `Ausente`), salvo vacaciones, permiso o feriado.

### 6.6 Feriados
Tabla `feriados` con CRUD desde DO. Si no hay turno/marcas/vacaciones/permisos, el estado es `Feriado`.

### 6.7 Altas de nuevos colaboradores
Colaboradores detectados en Excel sin registro formal quedan `PendienteAlta` hasta Alta formal en DO (excluidos de *headcount* y rotación).

---

## 7. Endpoints principales

### 7.1 Autenticación

| Método | Endpoint | Descripción |
| :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Login y JWT |

### 7.2 Importación y evaluación

| Método | Endpoint | Descripción |
| :--- | :--- | :--- |
| `POST` | `/api/v1/imports/preview` | Previsualización de Excel |
| `POST` | `/api/v1/imports/confirm` | Confirmación e importación atómica |
| `POST` | `/api/v1/imports/reevaluar` | Reevaluación por rango de fechas |

### 7.3 Dashboard y alertas (RRHH)

| Método | Endpoint | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/v1/dashboard/diario` | KPIs y detalle diario |
| `GET` | `/api/v1/dashboard/detalle/{cedula}` | Detalle y explicabilidad por colaborador |
| `GET` | `/api/v1/alerts` | Alertas operativas |

### 7.4 Nómina

| Método | Endpoint | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/v1/nomina/resumen` | Resumen corte 21–20 |
| `GET` | `/api/v1/nomina/export` | Exportación `.xlsx` / `.pdf` auditada |

### 7.5 Desarrollo Organizacional (DO)

| Método | Endpoint | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/v1/do/indicadores` | KPIs por corte/área |
| `GET/POST` | `/api/v1/do/movimientos` | Altas y bajas |
| `POST` | `/api/v1/do/movimientos/import` | Importación histórica `.xlsx`/`.csv` |
| `GET/POST/PUT` | `/api/v1/do/usuarios` | Gestión de usuarios |
| `GET/PUT` | `/api/v1/do/configuracion` | Tolerancia, regla HE, plantilla |
| `GET/POST/DELETE` | `/api/v1/do/feriados` | Gestión de feriados |

### 7.6 Plantillas

| Método | Endpoint | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/v1/templates/turnos` | Plantilla Excel de turnos |
| `GET` | `/api/v1/templates/vacaciones` | Plantilla Excel de vacaciones |

Métodos y parámetros adicionales disponibles en Swagger: `http://localhost:8000/docs`.

---

## 8. Seguridad y control de acceso

- **Argon2id** para hash de contraseñas.
- **JWT** con expiración (30 min), `sub`/`rol`/`exp`/`jti`/`sid`.
- Bloqueo **HTTP 423** tras 5 intentos fallidos (15 min).
- Inactividad de 15 min → cierre de sesión.
- **RBAC** por endpoint.

| Rol | Acceso funcional |
| :--- | :--- |
| **RRHH** | Importación, dashboard diario, detalle, historial |
| **Contabilidad** | Resumen de nómina, exportación |
| **DO** | Indicadores, altas/bajas, usuarios, configuración, feriados |

---

## 9. Documentación técnica

En `docs/`:
- ERS / resúmenes técnicos / auditoría.

---

## 10. Ejecución y verificación

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f
```

- **API Docs:** `http://localhost:8000/docs`
- **Frontend:** `http://localhost:5173`

Detener:

```bash
docker compose down
```

Detener y borrar volúmenes (⚠️ elimina datos de PostgreSQL):

```bash
docker compose down -v
```

---

## 11. Objetivo del sistema

Centralizar y automatizar el control de asistencia y ausentismos de **Nettplus**:

- Consolidar reportes de Z-BioTime.
- Evaluar asistencia bajo turnos rotativos.
- Gestionar jornadas que cruzan medianoche.
- Aplicar reglas de permisos, vacaciones, feriados y HE.
- Generar resúmenes confiables del corte 21–20.
- Proveer indicadores de gestión a DO.
- Garantizar trazabilidad, seguridad y RBAC.

---

**DCAA — Nettplus**  
*Dashboard Automatizado de Control de Asistencia y Ausentismos.*
