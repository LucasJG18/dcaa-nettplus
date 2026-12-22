DCAA — Dashboard Automatizado de Control de Asistencia y Ausentismos (Nettplus)

Sistema web desarrollado para automatizar la consolidación de reportes de Z-BioTime, evaluar la asistencia de colaboradores bajo esquemas de turnos rotativos (incluidas las salidas posteriores a medianoche), generar el resumen de nómina correspondiente al corte 21-20 y proporcionar indicadores de gestión para el área de Desarrollo Organizacional (DO).

1. Stack tecnológico
Componente	Tecnología
Backend	FastAPI + SQLAlchemy
Base de datos	PostgreSQL 16
Frontend	React 19 + Vite
Seguridad	Argon2id + JWT + RBAC
Roles de acceso	RRHH / Contabilidad / DO
Despliegue	Docker Compose
2. Arranque rápido
Requisitos previos
Docker
Docker Compose
Levantar el proyecto
bash
docker compose up -d --build

Servicios disponibles
Servicio	URL / Dirección
Frontend	http://localhost:5173
API Docs (Swagger)	http://localhost:8000/docs
PostgreSQL	localhost:5433
Base de datos	dcaa_nettplus
3. Usuarios demo

Los usuarios de prueba se generan automáticamente mediante el proceso de seed.

Rol	Correo	Usuario	Contraseña
RRHH	rrhh@nettplus.ec	rrhh	Nettplus2026*
Contabilidad	contabilidad@nettplus.ec	contabilidad	Nettplus2026*
DO	tcordova@nettplus.ec	do_talento	Nettplus2026*

Nota: Las credenciales anteriores son exclusivamente para ambientes de desarrollo y pruebas. Deben reemplazarse antes de desplegar el sistema en producción.

4. Estructura del proyecto
text
DCAA/
│
├── backend/
│   ├── control/
│   │   └── Controladores y endpoints (frontera/API)
│   │
│   ├── servicios/
│   │   ├── importador_excel.py
│   │   └── motor_evaluacion.py
│   │
│   └── entidad/
│       └── tablas.py
│
├── frontend/
│   └── src/
│       └── frontera/
│           └── 10 vistas Bento
│
├── scripts/
│   └── generar_archivos_prueba.py
│
├── docs/
│   ├── ERS
│   ├── Resúmenes
│   └── Auditoría
│
├── docker-compose.yml
└── README.md

Descripción de los módulos
Directorio / Archivo	Responsabilidad
backend/control/	Controladores y gestión de endpoints de la API.
backend/servicios/	Procesamiento ETL y lógica de negocio.
backend/servicios/importador_excel.py	Importación y consolidación de archivos Excel.
backend/servicios/motor_evaluacion.py	Motor de evaluación de asistencia y ausentismos.
backend/entidad/tablas.py	Definición de modelos y entidades SQLAlchemy.
frontend/src/frontera/	Interfaz de usuario con 10 vistas Bento.
scripts/	Herramientas auxiliares y generación de datos de prueba.
docs/	Documentación técnica, ERS, resúmenes y auditoría.
5. Datos de prueba

El proyecto incluye un generador de archivos Excel para probar distintos escenarios de importación y evaluación.

Ejecutar el generador
bash
python scripts/generar_archivos_prueba.py


El script crea automáticamente el directorio archivos_pruebas/ con cuatro escenarios:

Escenario	Descripción
Limpio	Información estructurada y sin inconsistencias.
Sucio	Información con errores e inconsistencias de datos.
Inválidos	Registros con información no válida.
Incompleto	Registros con campos o datos faltantes.

Nota: El directorio archivos_pruebas/ está ignorado por Git y no se incluye en el control de versiones.

6. Reglas de negocio implementadas
6.1. Corte de nómina

El sistema utiliza un período de nómina comprendido entre el día 21 del mes anterior y el día 20 del mes actual.

Ejemplo:

Inicio del corte: 21 de noviembre.
Fin del corte: 20 de diciembre.
Período evaluado: 21/11 al 20/12.
6.2. Turnos rotativos y salidas post-medianoche

Las jornadas laborales pueden extenderse más allá de las 00:00.

El sistema aplica las siguientes reglas:

Una salida registrada después de medianoche pertenece a la jornada laboral del día anterior.
La evaluación considera el turno asignado al colaborador.
Se contemplan horarios rotativos y jornadas que cruzan de un día a otro.
6.3. Gestión de solicitudes

Únicamente las solicitudes con estado Aprobado afectan los cálculos de asistencia.

Estado	Tratamiento
Aprobado	Afecta los cálculos de asistencia.
Pendiente	Genera alertas, sin afectar los cálculos.
Rechazado	Se omite de los cálculos.
Revocar	Se omite de los cálculos.
6.4. Horas extras (HE)

Las horas extras aprobadas se calculan considerando las horas efectivamente marcadas después del turno.

La regla aplicada es:

python
HE_aprobadas = min(
    HE_aprobadas_solicitadas,
    HE_marcadas_despues_del_turno
)


De esta manera, el sistema evita reconocer horas extras aprobadas que no tengan respaldo en las marcaciones de asistencia.

6.5. Colaboradores sin turno asignado

Cuando un colaborador no tiene un turno asignado, su estado de evaluación será:

SinTurno

No se clasificará automáticamente como Ausente.

Se consideran las excepciones correspondientes a:

Vacaciones.
Permisos.
Feriados.
6.6. Gestión de feriados

Los feriados se administran mediante una tabla específica denominada feriados.

Características:

Registro de feriados.
Consulta de feriados.
Actualización de información.
Eliminación de registros.
Administración mediante el módulo de Desarrollo Organizacional (DO).
6.7. Alta de nuevos colaboradores

Los colaboradores detectados en los archivos importados que todavía no cuentan con un registro formal quedan identificados con el estado:

PendienteAlta

Su incorporación definitiva requiere el proceso de Alta formal, gestionado desde el módulo de Desarrollo Organizacional.

7. Endpoints principales de la API
7.1. Autenticación
Método	Endpoint	Descripción
POST	/api/auth/login	Autenticación de usuarios y generación de JWT.
7.2. Importación y evaluación
Método	Endpoint	Descripción
POST	/api/v1/imports/preview	Previsualización de archivos importados.
POST	/api/v1/imports/confirm	Confirmación de la importación.
POST	/api/v1/imports/reevaluar	Reevaluación de registros importados.
7.3. Dashboard y alertas
Método	Endpoint	Descripción
GET	/api/v1/dashboard/diario	Consulta del dashboard diario de asistencia.
GET	/api/v1/dashboard/detalle/{cedula}	Consulta detallada de asistencia por colaborador.
GET	/api/v1/alerts	Consulta de alertas del sistema.
7.4. Nómina
Método	Endpoint	Descripción
GET	/api/v1/nomina/resumen	Generación del resumen de nómina del corte.
GET	/api/v1/nomina/export	Exportación de información de nómina.
7.5. Desarrollo Organizacional (DO)
Método	Endpoint	Descripción
GET	/api/v1/do/indicadores	Consulta de indicadores de gestión.
GET	/api/v1/do/movimientos	Consulta de movimientos de colaboradores.
GET	/api/v1/do/usuarios	Gestión y consulta de usuarios.
GET	/api/v1/do/configuracion	Consulta de configuración del sistema.
GET	/api/v1/do/feriados	Gestión y consulta de feriados.
7.6. Plantillas
Método	Endpoint	Descripción
GET	/api/v1/templates/turnos	Descarga o consulta de plantilla de turnos.
GET	/api/v1/templates/vacaciones	Descarga o consulta de plantilla de vacaciones.

Nota: Los endpoints se presentan conforme a la estructura funcional documentada. Los métodos HTTP adicionales para operaciones CRUD pueden consultarse en Swagger.

8. Seguridad y control de acceso

El sistema implementa mecanismos de seguridad para proteger la información de asistencia y nómina.

Tecnologías
Argon2id: Hash seguro de contraseñas.
JWT: Autenticación mediante tokens.
RBAC: Control de acceso basado en roles.
Roles del sistema
Rol	Área	Acceso funcional
RRHH	Recursos Humanos	Importación, asistencia y gestión operativa.
Contabilidad	Contabilidad	Consulta y procesamiento de información de nómina.
DO	Desarrollo Organizacional	Indicadores, movimientos, usuarios, configuración y feriados.

Los permisos específicos se administran mediante el modelo de control de acceso del backend.

9. Documentación técnica

La documentación complementaria se encuentra en el directorio:

text
docs/


Incluye:

ERS (Especificación de Requisitos de Software).
Resúmenes técnicos y funcionales.
Documentación de auditoría.
10. Ejecución y verificación

Para iniciar el sistema desde cero:

bash
# 1. Levantar los contenedores
docker compose up -d --build

# 2. Verificar los contenedores activos
docker compose ps

# 3. Consultar los logs
docker compose logs -f

# 4. Acceder a la documentación de la API
# http://localhost:8000/docs

# 5. Acceder al frontend
# http://localhost:5173


Para detener los servicios:

bash
docker compose down


Para detener los servicios y eliminar también los volúmenes:

bash
docker compose down -v


Advertencia: El último comando elimina los volúmenes asociados y puede provocar la pérdida de los datos almacenados en PostgreSQL.

11. Objetivo del sistema

El DCAA busca centralizar y automatizar el control de asistencia y ausentismos de Nettplus, reduciendo el procesamiento manual de reportes y mejorando la confiabilidad de los datos utilizados para nómina y gestión organizacional.

Sus principales objetivos son:

Automatizar la consolidación de reportes de Z-BioTime.
Estandarizar la evaluación de asistencia bajo turnos rotativos.
Gestionar correctamente las jornadas que cruzan la medianoche.
Aplicar reglas de negocio para permisos, vacaciones, feriados y horas extras.
Generar resúmenes confiables para el corte de nómina 21-20.
Proporcionar indicadores de gestión para Desarrollo Organizacional.
Garantizar trazabilidad, seguridad y control de acceso a la información.

DCAA — Nettplus

Dashboard Automatizado de Control de Asistencia y Ausentismos.
