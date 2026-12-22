"""Genera archivos Excel de prueba (.xlsx) y README_PRUEBAS.md para DCAA Nettplus.

Ejecutar desde la raíz del proyecto `dcaa-nettplus`:
    python scripts/generar_archivos_prueba.py
"""

from datetime import date, timedelta
from pathlib import Path
import re
import shutil
import sys
import textwrap

from openpyxl import Workbook
from openpyxl.cell.cell import MergedCell
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

# ==============================================================================
# Configuración general
# ==============================================================================
BASE_DIR = Path("archivos_pruebas")
DIR_ESC1 = BASE_DIR / "escenario_1_limpio"
DIR_ESC2 = BASE_DIR / "escenario_2_sucio"
DIR_ESC3 = BASE_DIR / "escenario_3_invalidos"
DIR_ESC4 = BASE_DIR / "escenario_4_incompleto"
DIR_ESC4A = DIR_ESC4 / "escenario_4_solo_3"
DIR_ESC4B = DIR_ESC4 / "escenario_4b_solo_marcaciones"

EMPRESA = "Nettplus"
FECHA_INICIO = date(2026, 10, 21)
FECHA_FIN = date(2026, 11, 20)

EMPLEADOS = [
    {
        "id": 9001,
        "cedula": "1799999001",
        "nombre_completo": "Ana Torres",
        "nombres": "Ana",
        "apellidos": "Torres",
        "departamento": "RRHH",
        "id_departamento": 2,
        "id_cargo": 101,
    },
    {
        "id": 9002,
        "cedula": "1799999002",
        "nombre_completo": "Luis Pérez",
        "nombres": "Luis",
        "apellidos": "Pérez",
        "departamento": "LOGISTICA",
        "id_departamento": 6,
        "id_cargo": 102,
    },
    {
        "id": 9003,
        "cedula": "1799999003",
        "nombre_completo": "María Gómez",
        "nombres": "María",
        "apellidos": "Gómez",
        "departamento": "PLANTA EXTERNA",
        "id_departamento": 7,
        "id_cargo": 103,
    },
    {
        "id": 9004,
        "cedula": "1799999004",
        "nombre_completo": "Carlos Ruiz",
        "nombres": "Carlos",
        "apellidos": "Ruiz",
        "departamento": "CONTABILIDAD",
        "id_departamento": 15,
        "id_cargo": 104,
    },
    {
        "id": 9005,
        "cedula": "1799999005",
        "nombre_completo": "Sofía Díaz",
        "nombres": "Sofía",
        "apellidos": "Díaz",
        "departamento": "VENTAS LOJA",
        "id_departamento": 13,
        "id_cargo": 105,
    },
    {
        "id": 9006,
        "cedula": "1799999006",
        "nombre_completo": "Pedro Mora",
        "nombres": "Pedro",
        "apellidos": "Mora",
        "departamento": "SOPORTE TECNICO",
        "id_departamento": 12,
        "id_cargo": 106,
    },
]

EMPLEADOS_POR_ID = {emp["id"]: emp for emp in EMPLEADOS}

# Cabeceras canónicas compatibles con Z-BioTime y backend DCAA
CAB_MARCACIONES_MULTI = [
    "Fecha",
    "Hora",
    "Tipo de Marcación",
    "Tipo",
    "Fuente de Datos",
]
CAB_MARCACIONES_CONSOLIDADA = [
    "Id del Empleado",
    "Nombres",
    "ID de Departamento",
    "Departamento",
    "ID del Cargo",
    "Fecha",
    "Hora",
    "Tipo de Marcación",
    "Tipo",
    "Fuente de Datos",
]
CAB_PERMISO = [
    "ID del Empleado",
    "Nombres",
    "Apellidos",
    "nombre de empresa",
    "Departamento",
    "Hora Entrada",
    "Hora Salida",
    "Motivo de Aprobación",
    "Hora",
    "Código de pago",
    "Estado de aprobación",
    "Comentarios de aprobación",
]
CAB_HORA_EXTRA = [
    "ID del Empleado",
    "Nombres",
    "nombre de empresa",
    "Departamento",
    "Código de pago",
    "Hora de Inicio HE",
    "Hora de Salida HE",
    "Razón de la solicitud",
    "Fecha de creación",
    "Adjunto",
    "Estado de aprobación",
    "Comentarios de aprobación",
]
CAB_VACACIONES = [
    "ID del Empleado",
    "Nombres",
    "Departamento",
    "Hora Entrada",
    "Hora Salida",
    "Motivo de Aprobación",
    "Código de pago",
    "Estado de aprobación",
]
CAB_TURNOS = [
    "ID del Empleado",
    "Nombres",
    "Fecha",
    "CodigoTurno",
    "HoraEntrada",
    "HoraSalida",
    "CruzaMedianoche",
    "EsCambioAprobado",
]

# Estilos reutilizables
FILL_AZUL = PatternFill(fill_type="solid", start_color="243385", end_color="243385")
FILL_METADATA = PatternFill(fill_type="solid", start_color="EEF1FA", end_color="EEF1FA")
FONT_CABECERA = Font(bold=True, color="FFFFFF")
FONT_METADATA = Font(bold=True, color="1E293B")
ALIGN_IZQ = Alignment(horizontal="left", vertical="center")
ALIGN_CENTRO = Alignment(horizontal="center", vertical="center")

RE_SHEET_INVALID = re.compile(r"[:\\/?*\[\]]")


# ==============================================================================
# Utilidades
# ==============================================================================
def limpiar_nombre_hoja(nombre):
    return RE_SHEET_INVALID.sub("_", str(nombre))[:31]


def dias_laborables(inicio, fin):
    dias = []
    actual = inicio
    while actual <= fin:
        if actual.weekday() < 5:
            dias.append(actual)
        actual += timedelta(days=1)
    return dias


def fmt_dmy(d):
    return d.strftime("%d-%m-%Y")


def fmt_iso_dt(d, hhmm):
    return f"{d.strftime('%Y-%m-%d')} {hhmm}:00"


def escribir_banner(ws, texto, total_columnas):
    ws.cell(row=1, column=1, value=texto)
    if total_columnas > 1:
        ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=total_columnas)
    celda = ws.cell(row=1, column=1)
    celda.fill = FILL_AZUL
    celda.font = FONT_CABECERA
    celda.alignment = ALIGN_IZQ
    ws.row_dimensions[1].height = 24


def escribir_metadata(ws, texto, total_columnas):
    ws.cell(row=2, column=1, value=texto)
    if total_columnas > 1:
        ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=total_columnas)
    celda = ws.cell(row=2, column=1)
    celda.fill = FILL_METADATA
    celda.font = FONT_METADATA
    celda.alignment = ALIGN_IZQ
    ws.row_dimensions[2].height = 20


def escribir_cabeceras(ws, fila, cabeceras):
    for col_idx, titulo in enumerate(cabeceras, start=1):
        celda = ws.cell(row=fila, column=col_idx, value=titulo)
        celda.fill = FILL_AZUL
        celda.font = FONT_CABECERA
        celda.alignment = ALIGN_CENTRO
    ws.row_dimensions[fila].height = 22


def escribir_filas(ws, fila_inicio, filas):
    for offset, fila in enumerate(filas):
        num_fila = fila_inicio + offset
        for col_idx, valor in enumerate(fila, start=1):
            celda = ws.cell(row=num_fila, column=col_idx, value=valor)
            if isinstance(valor, str):
                celda.number_format = "@"


def ajustar_anchos(ws, fila_cabecera, min_ancho=12, max_ancho=44):
    max_col = ws.max_column or 1
    for col_idx in range(1, max_col + 1):
        letra = get_column_letter(col_idx)
        longitud = 0
        for row_idx in range(fila_cabecera, (ws.max_row or fila_cabecera) + 1):
            celda = ws.cell(row=row_idx, column=col_idx)
            if isinstance(celda, MergedCell) or celda.value is None:
                continue
            largo = len(str(celda.value))
            if largo > longitud:
                longitud = largo
        ws.column_dimensions[letra].width = max(min_ancho, min(max_ancho, longitud + 3))


def metadata_empleado(emp, depto_override=None):
    depto = emp["departamento"] if depto_override is None else depto_override
    return (
        f"Id del Empleado: {emp['id']},"
        f"Nombres: {emp['nombre_completo']},"
        f"ID de Departamento: {emp['id_departamento']},"
        f"Departamento: {depto},"
        f"ID del Cargo: {emp['id_cargo']}"
    )


def marcas_estandar(fecha_str, entrada="08:30", salida="18:00"):
    return [
        [fecha_str, entrada, "Entrada", "Normal", "Z-BioTime"],
        [fecha_str, "13:00", "Salida", "Normal", "Z-BioTime"],
        [fecha_str, "14:00", "Entrada", "Normal", "Z-BioTime"],
        [fecha_str, salida, "Salida", "Normal", "Z-BioTime"],
    ]


def construir_filas_marcaciones_base(emp_id):
    filas = []
    for d in dias_laborables(FECHA_INICIO, FECHA_FIN):
        f_str = fmt_dmy(d)
        if emp_id == 9001:
            if d == date(2026, 11, 4):
                filas.extend(marcas_estandar(f_str, entrada="08:45", salida="18:00"))
            elif d == date(2026, 11, 10):
                filas.extend(marcas_estandar(f_str, entrada="09:00", salida="18:00"))
            elif d == date(2026, 11, 12):
                continue  # Permiso aprobado 08:00-10:00 (sin marcas)
            else:
                filas.extend(marcas_estandar(f_str))
        elif emp_id == 9002:
            if d in (date(2026, 11, 4), date(2026, 11, 5)):
                continue  # 04-11 Ausente; 05-11 Permiso aprobado full day
            filas.extend(marcas_estandar(f_str))
        elif emp_id == 9003:
            if d == date(2026, 11, 5):
                # Turno NOCTURNO 15:00-00:30 con salida post-medianoche al 06-11
                filas.append([fmt_dmy(d), "15:02", "Entrada", "Normal", "Z-BioTime"])
                filas.append([fmt_dmy(date(2026, 11, 6)), "00:45", "Salida", "Normal", "Z-BioTime"])
            elif d == date(2026, 11, 6):
                continue  # Evita mezclar marcas diurnas con salida post-medianoche
            elif d == date(2026, 11, 9):
                filas.append([f_str, "15:00", "Entrada", "Normal", "Z-BioTime"])  # Incompleta
            else:
                filas.extend(marcas_estandar(f_str))
        elif emp_id == 9004:
            if date(2026, 11, 10) <= d <= date(2026, 11, 12):
                continue  # Vacaciones aprobadas
            filas.extend(marcas_estandar(f_str))
        elif emp_id == 9005:
            if d == date(2026, 11, 6):
                filas.extend(marcas_estandar(f_str, entrada="08:30", salida="20:00"))  # HE 2h
            else:
                filas.extend(marcas_estandar(f_str))
        else:  # 9006 sin turno asignado
            filas.extend(marcas_estandar(f_str))
    return filas


def construir_filas_turnos_base():
    filas = []
    for emp in EMPLEADOS:
        if emp["id"] == 9006:
            continue  # 9006 queda intencionalmente sin turno -> SinTurno
        for d in dias_laborables(FECHA_INICIO, FECHA_FIN):
            f_str = fmt_dmy(d)
            if emp["id"] == 9003 and d == date(2026, 11, 5):
                filas.append([
                    emp["id"],
                    emp["nombre_completo"],
                    f_str,
                    "NOCTURNO",
                    "15:00",
                    "00:30",
                    "SI",
                    "NO",
                ])
            elif emp["id"] == 9001 and d == date(2026, 11, 10):
                # Fila base + fila de cambio aprobado para validar prioridad
                filas.append([
                    emp["id"],
                    emp["nombre_completo"],
                    f_str,
                    "OFICINA",
                    "08:30",
                    "18:00",
                    "NO",
                    "NO",
                ])
                filas.append([
                    emp["id"],
                    emp["nombre_completo"],
                    f_str,
                    "CAMBIO_09",
                    "09:00",
                    "18:00",
                    "NO",
                    "SI",
                ])
            else:
                filas.append([
                    emp["id"],
                    emp["nombre_completo"],
                    f_str,
                    "OFICINA",
                    "08:30",
                    "18:00",
                    "NO",
                    "NO",
                ])
    return filas


def crear_libro_simple(ruta, nombre_hoja, banner, cabeceras, filas):
    wb = Workbook()
    ws = wb.active
    ws.title = limpiar_nombre_hoja(nombre_hoja)
    escribir_banner(ws, banner, len(cabeceras))
    escribir_cabeceras(ws, 2, cabeceras)
    escribir_filas(ws, 3, filas)
    ajustar_anchos(ws, fila_cabecera=2)
    wb.save(ruta)


# ==============================================================================
# Escenario 1 — Archivos limpios y completos
# ==============================================================================
def generar_escenario_1():
    DIR_ESC1.mkdir(parents=True, exist_ok=True)
    generados = []

    # 1. Marcaciones multi-hoja (9001..9006)
    ruta_marc = DIR_ESC1 / "01_Marcaciones_LIMPIO.xlsx"
    wb = Workbook()
    wb.remove(wb.active)
    for emp in EMPLEADOS:
        ws = wb.create_sheet(title=limpiar_nombre_hoja(str(emp["id"])))
        escribir_banner(ws, "Reporte de Marcaciones", len(CAB_MARCACIONES_MULTI))
        escribir_metadata(ws, metadata_empleado(emp), len(CAB_MARCACIONES_MULTI))
        escribir_cabeceras(ws, 3, CAB_MARCACIONES_MULTI)
        escribir_filas(ws, 4, construir_filas_marcaciones_base(emp["id"]))
        ajustar_anchos(ws, fila_cabecera=3)
    wb.save(ruta_marc)
    generados.append(ruta_marc)

    # 2. Permisos
    ruta_perm = DIR_ESC1 / "02_Permisos_LIMPIO.xlsx"
    filas_perm = [
        [
            9002,
            "Luis",
            "Pérez",
            EMPRESA,
            "LOGISTICA",
            fmt_iso_dt(date(2026, 11, 5), "08:00"),
            fmt_iso_dt(date(2026, 11, 5), "18:00"),
            "Asunto personal día completo",
            "10:00",
            "Permisos Personales | día",
            "Aprobado",
            "Aprobado por jefe inmediato",
        ],
        [
            9001,
            "Ana",
            "Torres",
            EMPRESA,
            "RRHH",
            fmt_iso_dt(date(2026, 11, 12), "08:00"),
            fmt_iso_dt(date(2026, 11, 12), "10:00"),
            "Cita médica programada",
            "02:00",
            "Permisos Personales | Hora",
            "Aprobado",
            "Autorizado por RRHH",
        ],
        [
            9003,
            "María",
            "Gómez",
            EMPRESA,
            "PLANTA EXTERNA",
            fmt_iso_dt(date(2026, 11, 11), "08:00"),
            fmt_iso_dt(date(2026, 11, 11), "10:00"),
            "Trámite bancario",
            "02:00",
            "Permisos Personales | Hora",
            "Pendiente",
            "En revisión de jefatura",
        ],
        [
            9005,
            "Sofía",
            "Díaz",
            EMPRESA,
            "VENTAS LOJA",
            fmt_iso_dt(date(2026, 11, 13), "08:00"),
            fmt_iso_dt(date(2026, 11, 13), "09:00"),
            "Salida anticipada",
            "01:00",
            "Permisos Personales | Hora",
            "Rechazado",
            "Rechazado por cierre comercial",
        ],
    ]
    crear_libro_simple(ruta_perm, "Permiso", "Permiso", CAB_PERMISO, filas_perm)
    generados.append(ruta_perm)

    # 3. Horas Extras
    ruta_he = DIR_ESC1 / "03_HorasExtras_LIMPIO.xlsx"
    filas_he = [
        [
            9005,
            "Sofía Díaz",
            EMPRESA,
            "VENTAS LOJA",
            "Horas extras",
            fmt_iso_dt(date(2026, 11, 6), "18:00"),
            fmt_iso_dt(date(2026, 11, 6), "20:00"),
            "Cierre semanal de ventas",
            fmt_iso_dt(date(2026, 11, 6), "16:00"),
            "solicitud_he_9005.pdf",
            "Aprobado",
            "Aprobado por gerencia comercial",
        ],
        [
            9001,
            "Ana Torres",
            EMPRESA,
            "RRHH",
            "Hora Suplementaria",
            fmt_iso_dt(date(2026, 11, 13), "18:00"),
            fmt_iso_dt(date(2026, 11, 13), "19:30"),
            "Consolidación de nómina",
            fmt_iso_dt(date(2026, 11, 13), "15:30"),
            "solicitud_he_9001.pdf",
            "Aprobado",
            "Aprobado; sujeto a tope de marcación",
        ],
        [
            9003,
            "María Gómez",
            EMPRESA,
            "PLANTA EXTERNA",
            "Horas extras",
            fmt_iso_dt(date(2026, 11, 12), "18:00"),
            fmt_iso_dt(date(2026, 11, 12), "19:00"),
            "Mantenimiento de nodo fibra",
            fmt_iso_dt(date(2026, 11, 12), "14:00"),
            "",
            "Pendiente",
            "Pendiente de validación",
        ],
    ]
    crear_libro_simple(ruta_he, "Hora Extra", "Hora Extra", CAB_HORA_EXTRA, filas_he)
    generados.append(ruta_he)

    # 4. Vacaciones
    ruta_vac = DIR_ESC1 / "04_Vacaciones_LIMPIO.xlsx"
    filas_vac = [
        [
            9004,
            "Carlos Ruiz",
            "CONTABILIDAD",
            fmt_iso_dt(date(2026, 11, 10), "08:00"),
            fmt_iso_dt(date(2026, 11, 12), "18:00"),
            "Vacaciones anuales programadas",
            "Vacaciones",
            "Aprobado",
        ],
    ]
    crear_libro_simple(ruta_vac, "Vacaciones", "Vacaciones", CAB_VACACIONES, filas_vac)
    generados.append(ruta_vac)

    # 5. Turnos
    ruta_turnos = DIR_ESC1 / "05_Turnos_LIMPIO.xlsx"
    crear_libro_simple(
        ruta_turnos,
        "Turnos y horarios",
        "Turnos y horarios",
        CAB_TURNOS,
        construir_filas_turnos_base(),
    )
    generados.append(ruta_turnos)

    return generados


# ==============================================================================
# Escenario 2 — Datos sucios (sin crash ni duplicados)
# ==============================================================================
def generar_escenario_2():
    DIR_ESC2.mkdir(parents=True, exist_ok=True)
    generados = []

    # 1. Marcaciones con espacios en nombre, duplicados, formatos mezclados,
    #    hora inválida 25:99, fila vacía, deptos mezclados y hoja extra vacía Hoja1
    ruta_marc = DIR_ESC2 / "Reporte de Marcaciones SUCIO (1).xlsx"
    wb = Workbook()
    wb.remove(wb.active)
    deptos_mezclados = {
        9001: "RRHH",
        9002: "6",
        9003: "PLANTA EXTERNA",
        9004: "15",
        9005: "VENTAS LOJA",
        9006: "12",
    }
    for emp in EMPLEADOS:
        emp_id = emp["id"]
        ws = wb.create_sheet(title=limpiar_nombre_hoja(str(emp_id)))
        escribir_banner(ws, "Reporte de Marcaciones", len(CAB_MARCACIONES_MULTI))
        escribir_metadata(
            ws,
            metadata_empleado(emp, depto_override=deptos_mezclados[emp_id]),
            len(CAB_MARCACIONES_MULTI),
        )
        escribir_cabeceras(ws, 3, CAB_MARCACIONES_MULTI)

        filas = construir_filas_marcaciones_base(emp_id)
        if emp_id == 9001:
            # Horas con segundos y fecha YYYY-MM-DD HH:MM:SS mezclada
            filas[0][1] = "08:30:00"  # 21-10-2026 Entrada
            filas[1][1] = "13:00:00"
            filas[4][0] = "2026-10-22 08:30:00"  # Formato ISO mezclado
            filas[4][1] = "08:30:00"
            # Duplicado exacto de entrada 21-10-2026 y de atraso 04-11-2026
            filas.insert(1, list(filas[0]))
            filas.append(["04-11-2026", "08:45", "Entrada", "Normal", "Z-BioTime"])
            # Fila vacía intermedia (preservada por openpyxl al haber fila posterior)
            filas.append([None, None, None, None, None])
            # Marca con segundos en fecha de cambio de turno
            filas.append(["10-11-2026", "09:00:00", "Entrada", "Normal", "Z-BioTime"])
        elif emp_id == 9002:
            # Hora con segundos + fila vacía intermedia + hora inválida 25:99
            filas[0][1] = "08:30:00"
            filas.append([None, None, None, None, None])
            filas.append(["18-11-2026", "25:99", "Entrada", "Normal", "Z-BioTime"])
        elif emp_id == 9005:
            filas[0][1] = "08:30:00"

        escribir_filas(ws, 4, filas)
        ajustar_anchos(ws, fila_cabecera=3)

    # Hoja vacía extra Hoja1
    wb.create_sheet(title="Hoja1")
    wb.save(ruta_marc)
    generados.append(ruta_marc)

    # 2. Permisos sucios
    ruta_perm = DIR_ESC2 / "02_Permisos_SUCIO.xlsx"
    fila_perm_9002 = [
        9002,
        "Luis",
        "Pérez",
        EMPRESA,
        "6",  # Depto numérico
        fmt_iso_dt(date(2026, 11, 5), "08:00"),
        fmt_iso_dt(date(2026, 11, 5), "18:00"),
        "Asunto personal día completo",
        "10:00:00",
        "Permisos Personales | día",
        "APROBADO",  # Mayúsculas
        "Aprobado por jefe inmediato",
    ]
    filas_perm = [
        fila_perm_9002,
        list(fila_perm_9002),  # Duplicado exacto (fila 4)
        [
            9001,
            "Ana",
            "Torres",
            EMPRESA,
            "RRHH",  # Depto nombre
            "12-11-2026",  # DD-MM-YYYY mezclado
            "12-11-2026",
            "Cita médica programada",
            "02:00",
            "Permisos Personales | Hora",
            " aprobado ",  # Espacios y minúsculas
            "Autorizado por RRHH",
        ],
        [
            9003,
            "María",
            "Gómez",
            EMPRESA,
            "7",
            fmt_iso_dt(date(2026, 11, 11), "14:00"),
            fmt_iso_dt(date(2026, 11, 11), "10:00"),  # Salida < Entrada (fila 6)
            "Intervalo invertido inválido",
            "04:00",
            "Permisos Personales | Hora",
            "Pendiente",
            "Debe rechazarse por rango invertido",
        ],
        [None] * len(CAB_PERMISO),  # Fila vacía (fila 7)
        [
            None,  # Sin ID de empleado (fila 8)
            "Sin",
            "Identificación",
            EMPRESA,
            "2",
            fmt_iso_dt(date(2026, 11, 16), "08:00"),
            fmt_iso_dt(date(2026, 11, 16), "10:00"),
            "Fila sin ID",
            "02:00",
            "Permisos Personales | Hora",
            "Aprobado",
            "Debe omitirse",
        ],
        [
            9005,
            "Sofía",
            "Díaz",
            EMPRESA,
            "VENTAS LOJA",
            fmt_iso_dt(date(2026, 11, 13), "08:00"),
            fmt_iso_dt(date(2026, 11, 13), "09:00"),
            "Salida anticipada",
            "01:00",
            "Permisos Personales | Hora",
            "Rechazado",
            "Debe descartarse",
        ],
        [
            9004,
            "Carlos",
            "Ruiz",
            EMPRESA,
            "15",
            fmt_iso_dt(date(2026, 11, 17), "08:00"),
            fmt_iso_dt(date(2026, 11, 17), "11:00"),
            "Permiso revocado posteriormente",
            "03:00",
            "Permisos Personales | Hora",
            "Revocar",
            "Debe descartarse",
        ],
        [
            9002,
            "Luis",
            "Pérez",
            EMPRESA,
            "LOGISTICA",
            "2026-11-18 25:99:00",  # Hora inválida 25:99 (fila 11)
            fmt_iso_dt(date(2026, 11, 18), "10:00"),
            "Hora corrupta",
            "01:00",
            "Permisos Personales | Hora",
            "Aprobado",
            "Debe rechazarse por hora inválida",
        ],
    ]
    crear_libro_simple(ruta_perm, "Permiso", "Permiso", CAB_PERMISO, filas_perm)
    generados.append(ruta_perm)

    # 3. Horas extras sucias
    ruta_he = DIR_ESC2 / "03_HorasExtras_SUCIO.xlsx"
    fila_he_9005 = [
        9005,
        "Sofía Díaz",
        EMPRESA,
        "13",  # Depto numérico
        "Horas extras",
        fmt_iso_dt(date(2026, 11, 6), "18:00"),
        fmt_iso_dt(date(2026, 11, 6), "20:00"),
        "Cierre semanal de ventas",
        "06-11-2026",  # DD-MM-YYYY mezclado
        "solicitud_he_9005.pdf",
        " aprobado ",  # Espacios y minúsculas
        "Aprobado por gerencia comercial",
    ]
    filas_he = [
        fila_he_9005,
        list(fila_he_9005),  # Duplicado exacto (fila 4)
        [
            9001,
            "Ana Torres",
            EMPRESA,
            "RRHH",  # Depto texto
            "Hora Suplementaria",
            fmt_iso_dt(date(2026, 11, 13), "18:00"),
            fmt_iso_dt(date(2026, 11, 13), "19:30"),
            "Consolidación de nómina",
            fmt_iso_dt(date(2026, 11, 13), "15:30"),
            "solicitud_he_9001.pdf",
            "APROBADO",  # Mayúsculas
            "Sujeto a tope de marcación",
        ],
        [
            9003,
            "María Gómez",
            EMPRESA,
            "PLANTA EXTERNA",
            "Horas extras",
            fmt_iso_dt(date(2026, 11, 12), "18:00"),
            fmt_iso_dt(date(2026, 11, 12), "19:00"),
            "Mantenimiento de nodo fibra",
            fmt_iso_dt(date(2026, 11, 12), "14:00"),
            "",
            "Pendiente",
            "Va a alertas, no suma",
        ],
        [
            9002,
            "Luis Pérez",
            EMPRESA,
            "6",
            "Horas extras",
            fmt_iso_dt(date(2026, 11, 16), "18:00"),
            fmt_iso_dt(date(2026, 11, 16), "19:00"),
            "Despacho nocturno no autorizado",
            fmt_iso_dt(date(2026, 11, 16), "15:00"),
            "",
            "Rechazado",
            "Debe descartarse",
        ],
        [
            9004,
            "Carlos Ruiz",
            EMPRESA,
            "15",
            "Horas extras",
            fmt_iso_dt(date(2026, 11, 16), "18:00"),
            fmt_iso_dt(date(2026, 11, 16), "20:00"),
            "Conciliación bancaria revocada",
            fmt_iso_dt(date(2026, 11, 16), "16:00"),
            "",
            "Revocar",
            "Debe descartarse",
        ],
        [None] * len(CAB_HORA_EXTRA),  # Fila vacía (fila 9)
        [
            None,  # Sin ID (fila 10)
            "Empleado Sin ID",
            EMPRESA,
            "2",
            "Horas extras",
            fmt_iso_dt(date(2026, 11, 17), "18:00"),
            fmt_iso_dt(date(2026, 11, 17), "19:00"),
            "Registro sin ID",
            fmt_iso_dt(date(2026, 11, 17), "15:00"),
            "",
            "Aprobado",
            "Debe omitirse",
        ],
        [
            9003,
            "María Gómez",
            EMPRESA,
            "7",
            "Horas extras",
            fmt_iso_dt(date(2026, 11, 16), "20:00"),
            fmt_iso_dt(date(2026, 11, 16), "18:00"),  # Salida < Entrada (fila 11)
            "HE invertida",
            fmt_iso_dt(date(2026, 11, 16), "17:00"),
            "",
            "Aprobado",
            "Debe rechazarse por rango invertido",
        ],
        [
            9002,
            "Luis Pérez",
            EMPRESA,
            "LOGISTICA",
            "Horas extras",
            "2026-11-17 25:99:00",  # Hora inválida (fila 12)
            fmt_iso_dt(date(2026, 11, 17), "20:00"),
            "HE hora inválida",
            fmt_iso_dt(date(2026, 11, 17), "15:00"),
            "",
            "Aprobado",
            "Debe rechazarse por hora inválida",
        ],
    ]
    crear_libro_simple(ruta_he, "Hora Extra", "Hora Extra", CAB_HORA_EXTRA, filas_he)
    generados.append(ruta_he)

    # 4. Vacaciones sucias
    ruta_vac = DIR_ESC2 / "04_Vacaciones_SUCIO.xlsx"
    filas_vac = [
        [
            9004,
            "Carlos Ruiz",
            "15",  # Depto numérico
            fmt_iso_dt(date(2026, 11, 10), "08:00"),
            fmt_iso_dt(date(2026, 11, 12), "18:00"),
            "Vacaciones anuales programadas",
            "Vacaciones",
            " aprobado ",
        ],
        [
            9002,
            "Luis Pérez",
            "LOGISTICA",
            fmt_iso_dt(date(2026, 11, 18), "08:00"),
            fmt_iso_dt(date(2026, 11, 19), "18:00"),
            "Solicitud revocada",
            "Vacaciones",
            "Revocar",
        ],
        [None] * len(CAB_VACACIONES),  # Fila vacía (fila 5)
        [
            None,  # Sin ID (fila 6)
            "Sin ID",
            "RRHH",
            fmt_iso_dt(date(2026, 11, 16), "08:00"),
            fmt_iso_dt(date(2026, 11, 17), "18:00"),
            "Registro inválido sin ID",
            "Vacaciones",
            "Aprobado",
        ],
        [
            9005,
            "Sofía Díaz",
            "VENTAS LOJA",
            fmt_iso_dt(date(2026, 11, 18), "18:00"),
            fmt_iso_dt(date(2026, 11, 15), "08:00"),  # Salida < Entrada (fila 7)
            "Fechas invertidas",
            "Vacaciones",
            "APROBADO",
        ],
    ]
    crear_libro_simple(ruta_vac, "Vacaciones", "Vacaciones", CAB_VACACIONES, filas_vac)
    generados.append(ruta_vac)

    # 5. Turnos sucios
    ruta_turnos = DIR_ESC2 / "05_Turnos_SUCIO.xlsx"
    filas_turnos = construir_filas_turnos_base()
    # Hora con segundos y fecha ISO mezclada
    filas_turnos[1][4] = "08:30:00"
    filas_turnos[1][5] = "18:00:00"
    filas_turnos[2][2] = "2026-10-23 00:00:00"
    # Duplicado exacto de 9001 el 21-10-2026 (fila 4)
    filas_turnos.insert(1, list(filas_turnos[0]))
    # Fila vacía (fila 120), sin ID (fila 121), 25:99 (fila 122), salida < entrada (fila 123)
    filas_turnos.append([None] * len(CAB_TURNOS))
    filas_turnos.append([None, "Sin ID", "17-11-2026", "OFICINA", "08:30", "18:00", "NO", "NO"])
    filas_turnos.append([9002, "Luis Pérez", "18-11-2026", "INVALIDO", "25:99", "18:00", "NO", "NO"])
    filas_turnos.append([9005, "Sofía Díaz", "19-11-2026", "INVERTIDO", "18:00", "08:30", "NO", "NO"])
    crear_libro_simple(ruta_turnos, "Turnos y horarios", "Turnos y horarios", CAB_TURNOS, filas_turnos)
    generados.append(ruta_turnos)

    return generados


# ==============================================================================
# Escenario 3 — Archivos inválidos
# ==============================================================================
def generar_escenario_3():
    DIR_ESC3.mkdir(parents=True, exist_ok=True)
    generados = []

    # 1. Marcaciones sin columna Hora
    ruta_sin_hora = DIR_ESC3 / "Marcaciones_sin_columna_hora.xlsx"
    cab_sin_hora = ["Fecha", "Tipo de Marcación", "Tipo", "Fuente de Datos"]
    wb = Workbook()
    ws = wb.active
    ws.title = "9001"
    escribir_banner(ws, "Reporte de Marcaciones", len(cab_sin_hora))
    escribir_metadata(ws, metadata_empleado(EMPLEADOS_POR_ID[9001]), len(cab_sin_hora))
    escribir_cabeceras(ws, 3, cab_sin_hora)
    escribir_filas(ws, 4, [
        ["04-11-2026", "Entrada", "Normal", "Z-BioTime"],
        ["04-11-2026", "Salida", "Normal", "Z-BioTime"],
    ])
    ajustar_anchos(ws, fila_cabecera=3)
    wb.save(ruta_sin_hora)
    generados.append(ruta_sin_hora)

    # 2. Permiso sin Estado de aprobación
    ruta_sin_estado = DIR_ESC3 / "Permiso_sin_estado.xlsx"
    cab_sin_estado = [c for c in CAB_PERMISO if c != "Estado de aprobación"]
    filas_sin_estado = [[
        9001,
        "Ana",
        "Torres",
        EMPRESA,
        "RRHH",
        fmt_iso_dt(date(2026, 11, 12), "08:00"),
        fmt_iso_dt(date(2026, 11, 12), "10:00"),
        "Cita médica",
        "02:00",
        "Permisos Personales | Hora",
        "Sin columna de estado",
    ]]
    crear_libro_simple(ruta_sin_estado, "Permiso", "Permiso", cab_sin_estado, filas_sin_estado)
    generados.append(ruta_sin_estado)

    # 3. Archivo vacío
    ruta_vacio = DIR_ESC3 / "Archivo_vacio.xlsx"
    wb_vacio = Workbook()
    wb_vacio.active.title = "Hoja1"
    wb_vacio.save(ruta_vacio)
    generados.append(ruta_vacio)

    # 4. Mezcla de tipos en un mismo libro (Hoja 1 Marcaciones consolidada + Hoja 2 Permiso)
    ruta_mezcla = DIR_ESC3 / "Mezcla_tipos.xlsx"
    wb_mezcla = Workbook()
    ws_m = wb_mezcla.active
    ws_m.title = "Marcaciones"
    escribir_banner(ws_m, "Reporte de Marcaciones", len(CAB_MARCACIONES_CONSOLIDADA))
    escribir_cabeceras(ws_m, 2, CAB_MARCACIONES_CONSOLIDADA)
    filas_consolidada = []
    for emp_id in (9001, 9002):
        emp = EMPLEADOS_POR_ID[emp_id]
        for hora, tipo_marc in (
            ("08:30", "Entrada"),
            ("13:00", "Salida"),
            ("14:00", "Entrada"),
            ("18:00", "Salida"),
        ):
            filas_consolidada.append([
                emp["id"],
                emp["nombre_completo"],
                emp["id_departamento"],
                emp["departamento"],
                emp["id_cargo"],
                "04-11-2026",
                hora,
                tipo_marc,
                "Normal",
                "Z-BioTime",
            ])
    escribir_filas(ws_m, 3, filas_consolidada)
    ajustar_anchos(ws_m, fila_cabecera=2)

    ws_p = wb_mezcla.create_sheet(title="Permiso")
    escribir_banner(ws_p, "Permiso", len(CAB_PERMISO))
    escribir_cabeceras(ws_p, 2, CAB_PERMISO)
    escribir_filas(ws_p, 3, [[
        9002,
        "Luis",
        "Pérez",
        EMPRESA,
        "LOGISTICA",
        fmt_iso_dt(date(2026, 11, 5), "08:00"),
        fmt_iso_dt(date(2026, 11, 5), "18:00"),
        "Permiso en hoja mezclada",
        "10:00",
        "Permisos Personales | día",
        "Aprobado",
        "Hoja distinta al tipo principal",
    ]])
    ajustar_anchos(ws_p, fila_cabecera=2)
    wb_mezcla.save(ruta_mezcla)
    generados.append(ruta_mezcla)

    # 5. Archivo de texto no tabular
    ruta_txt = DIR_ESC3 / "Planificacion_horario.txt"
    contenido_txt = textwrap.dedent("""\
        ACTA REFERENCIAL DE PLANIFICACIÓN DE HORARIOS - NETTPLUS
        Sede: Loja, Ecuador
        Periodo de referencia: 21/10/2026 al 20/11/2026

        El presente documento resume acuerdos verbales de cobertura para personal
        administrativo y técnico. No corresponde a un export estructurado de
        Z-BioTime ni a una plantilla tabular para importación automática en DCAA.

        - Personal administrativo: jornada diurna referencial 08:30 a 18:00.
        - Planta externa: cobertura rotativa según requerimiento operativo.
        - Cambios de turno deben cargarse mediante el archivo oficial de Turnos.
    """)
    ruta_txt.write_text(contenido_txt, encoding="utf-8")
    generados.append(ruta_txt)

    return generados


# ==============================================================================
# Escenario 4 — Cargas incompletas (copias desde Escenario 1)
# ==============================================================================
def generar_escenario_4():
    DIR_ESC4A.mkdir(parents=True, exist_ok=True)
    DIR_ESC4B.mkdir(parents=True, exist_ok=True)
    generados = []

    archivos_3 = [
        "01_Marcaciones_LIMPIO.xlsx",
        "02_Permisos_LIMPIO.xlsx",
        "03_HorasExtras_LIMPIO.xlsx",
    ]
    for nombre in archivos_3:
        destino = DIR_ESC4A / nombre
        shutil.copy2(DIR_ESC1 / nombre, destino)
        generados.append(destino)

    destino_solo_marc = DIR_ESC4B / "01_Marcaciones_LIMPIO.xlsx"
    shutil.copy2(DIR_ESC1 / "01_Marcaciones_LIMPIO.xlsx", destino_solo_marc)
    generados.append(destino_solo_marc)

    return generados


# ==============================================================================
# README_PRUEBAS.md
# ==============================================================================
def generar_readme():
    num_habiles = len(dias_laborables(FECHA_INICIO, FECHA_FIN))
    contenido = textwrap.dedent(f"""\
        # Guía de Archivos de Prueba ETL — DCAA Nettplus

        Periodo de corte configurado: **2026-10-21 al 2026-11-20** ({num_habiles} días hábiles lunes a viernes, sin calendario de feriados).
        Tolerancia de atraso para pruebas: **5 minutos**.

        ## Empleados de prueba

        | ID Z-BioTime | Cédula | Nombre | Departamento | ID Depto |
        |---:|---|---|---|---:|
        | 9001 | 1799999001 | Ana Torres | RRHH | 2 |
        | 9002 | 1799999002 | Luis Pérez | LOGISTICA | 6 |
        | 9003 | 1799999003 | María Gómez | PLANTA EXTERNA | 7 |
        | 9004 | 1799999004 | Carlos Ruiz | CONTABILIDAD | 15 |
        | 9005 | 1799999005 | Sofía Díaz | VENTAS LOJA | 13 |
        | 9006 | 1799999006 | Pedro Mora | SOPORTE TECNICO | 12 |

        > Si los empleados no existen previamente en base de datos, el importador debe crearlos con estado `PendienteAlta` hasta que Desarrollo Organizacional (DO) los formalice.

        ## Cómo cargar los archivos

        1. **Interfaz web (UI):** ingresar al módulo **Carga de reportes**, seleccionar el archivo `.xlsx` (o varios en lote según escenario), revisar la vista previa y confirmar la importación.
        2. **API / Swagger:**
           - Paso 1: `POST /api/v1/imports/preview` (subir archivo `multipart/form-data` y validar tipo detectado, filas válidas y advertencias/errores).
           - Paso 2: `POST /api/v1/imports/confirm` (confirmar carga usando el identificador de preview devuelto).

        > Orden sugerido para escenarios completos: **Turnos → Vacaciones → Permisos → Horas Extras → Marcaciones** (o cargar todo y recalcular asistencia).

        ## Resumen de escenarios

        | Escenario | Carpeta | Archivos incluidos | Cómo cargar | Resultado esperado |
        |---|---|---|---|---|
        | **1 — Limpio** | `escenario_1_limpio/` | `01_Marcaciones_LIMPIO.xlsx`, `02_Permisos_LIMPIO.xlsx`, `03_HorasExtras_LIMPIO.xlsx`, `04_Vacaciones_LIMPIO.xlsx`, `05_Turnos_LIMPIO.xlsx` | UI `Carga de reportes` o `/api/v1/imports/preview` → `/confirm` | Carga limpia sin errores. Aplica prioridad de cambio de turno, cruce de medianoche, tope de HE, alertas por `Pendiente`, descarte de `Rechazado` y `SinTurno` para 9006. |
        | **2 — Sucio** | `escenario_2_sucio/` | `Reporte de Marcaciones SUCIO (1).xlsx`, `02_Permisos_SUCIO.xlsx`, `03_HorasExtras_SUCIO.xlsx`, `04_Vacaciones_SUCIO.xlsx`, `05_Turnos_SUCIO.xlsx` | UI `Carga de reportes` o `/api/v1/imports/preview` → `/confirm` | Sin crash ni duplicados. Normaliza espacios/casing y departamentos, ignora hoja vacía `Hoja1` y filas vacías, rechaza/omite filas inválidas e informa advertencias por fila. |
        | **3 — Inválidos** | `escenario_3_invalidos/` | `Marcaciones_sin_columna_hora.xlsx`, `Permiso_sin_estado.xlsx`, `Archivo_vacio.xlsx`, `Mezcla_tipos.xlsx`, `Planificacion_horario.txt` | Uno a uno en `/api/v1/imports/preview` (o UI) | Respuesta HTTP `400` o errores claros por estructura inválida, sin insertar datos parciales corruptos y sin caída del servidor. |
        | **4a — Incompleto (3 archivos)** | `escenario_4_incompleto/escenario_4_solo_3/` | `01_Marcaciones_LIMPIO.xlsx`, `02_Permisos_LIMPIO.xlsx`, `03_HorasExtras_LIMPIO.xlsx` | UI o `/api/v1/imports/preview` → `/confirm` (sin Vacaciones ni Turnos) | Carga parcial exitosa. Mayoría de jornadas quedan en `SinTurno`; nómina/DO calculan con los datos disponibles (permisos/HE sin vacaciones ni turnos). |
        | **4b — Solo marcaciones** | `escenario_4_incompleto/escenario_4b_solo_marcaciones/` | `01_Marcaciones_LIMPIO.xlsx` | UI o `/api/v1/imports/preview` → `/confirm` | Carga parcial exitosa. Todos los empleados con marcas quedan en `SinTurno` hasta cargar turnos; sin alertas de permisos/HE ni vacaciones. |

        ## Detalle esperado por escenario

        ### Escenario 1 — `escenario_1_limpio/`

        **Estados clave por empleado ({num_habiles} días L-V, sin feriados):**

        | Empleado | Eventos de prueba | Estados esperados |
        |---|---|---|
        | **9001 Ana Torres** | `2026-11-04` entrada `08:45`; `2026-11-10` cambio turno aprobado `09:00-18:00` y entrada `09:00`; `2026-11-12` sin marcas con permiso aprobado `08:00-10:00`; `2026-11-13` salida `18:00` con HE aprobada `18:00-19:30` | 21 `Presente`, 1 `Atraso` (15 min), 1 `Permiso` (parcial sin marcas), 0 `Ausente`. **HE efectiva: 0 h** (`min(1.5h aprobadas, 0h marcadas post-turno)`). |
        | **9002 Luis Pérez** | `2026-11-04` sin marcas; `2026-11-05` sin marcas con permiso aprobado full day `08:00-18:00` | 21 `Presente`, 1 `Ausente` (`04-11`), 1 `Permiso` (`05-11`). |
        | **9003 María Gómez** | `2026-11-05` turno `NOCTURNO` `15:00-00:30` (`CruzaMedianoche=SI`), marcas `05-11 15:02` y `06-11 00:45`; `2026-11-06` sin marcas diurnas; `2026-11-09` solo `Entrada 15:00`; `2026-11-11` permiso `Pendiente`; `2026-11-12` HE `Pendiente` | 21 `Presente` (incl. nocturno `05-11`), 1 `Ausente` (`06-11`, turno base sin marcas del día), 1 `Incompleta` (`09-11`), **2 alertas** por solicitudes `Pendiente`. |
        | **9004 Carlos Ruiz** | `2026-11-10` al `2026-11-12` sin marcas con vacaciones aprobadas | 20 `Presente`, 3 `Vacaciones`. |
        | **9005 Sofía Díaz** | `2026-11-06` salida `20:00` con HE aprobada `18:00-20:00`; `2026-11-13` permiso `Rechazado` | 23 `Presente`, **HE efectiva: 2.0 h**, permiso rechazado descartado. |
        | **9006 Pedro Mora** | Marcas normales L-V (incl. `2026-11-05`), omitido en `05_Turnos_LIMPIO.xlsx` | 23 `SinTurno`. |

        **KPIs aproximados totales (138 empleado-días):**
        - `Presente`: **106**
        - `Atraso`: **1** (9001 el `2026-11-04`, 15 min)
        - `Ausente`: **2** (9002 el `2026-11-04`, 9003 el `2026-11-06`)
        - `Permiso`: **2** (9002 full day `2026-11-05`, 9001 parcial sin marcas `2026-11-12`)
        - `Vacaciones`: **3** (9004 del `2026-11-10` al `2026-11-12`)
        - `Incompleta`: **1** (9003 el `2026-11-09`)
        - `SinTurno`: **23** (9006)
        - **Horas extras aprobadas efectivas**: **2.0 h** (9005 el `2026-11-06`; 9001 topada a `0 h`; 9003 `Pendiente` excluida)
        - **Alertas pendientes**: **2** | **Descartadas (`Rechazado`)**: **1**

        ### Escenario 2 — `escenario_2_sucio/`

        Verificar que **no ocurra crash**, que los nombres de archivo con espacios se acepten y que no queden registros duplicados:

        | Archivo | Filas/casos que DEBEN procesarse o normalizarse | Filas/casos que DEBEN rechazarse, omitirse o descartarse |
        |---|---|---|
        | `Reporte de Marcaciones SUCIO (1).xlsx` | Hojas `9001`–`9006`, horas con segundos (`08:30:00`, `13:00:00`, `09:00:00`), fecha ISO `2026-10-22 08:30:00` (hoja `9001`) y departamentos numéricos/texto mezclados (`RRHH`, `6`, `15`, `12`). | Hoja extra vacía `Hoja1`; duplicados exactos en hoja `9001` (`21-10-2026 08:30:00`, `04-11-2026 08:45`, `10-11-2026 09:00:00`); filas vacías (hojas `9001` y `9002`); hora inválida `25:99` en hoja `9002` (`18-11-2026`). |
        | `02_Permisos_SUCIO.xlsx` | `9002` `APROBADO` (1 sola vez, depto `"6"`, fila 3), `9001` `" aprobado "` (fecha `DD-MM-YYYY` `12-11-2026`, fila 5). | Duplicado exacto de `9002` (fila 4); `9003` salida < entrada (`14:00`→`10:00`, fila 6); fila vacía (fila 7); fila sin ID (fila 8); `9005` `Rechazado` (fila 9); `9004` `Revocar` (fila 10); `9002` hora inválida `25:99` (fila 11). |
        | `03_HorasExtras_SUCIO.xlsx` | `9005` `" aprobado "` (1 sola vez, depto `"13"`, creación `06-11-2026`, fila 3), `9001` `APROBADO` (fila 5), `9003` `Pendiente` (solo alerta, fila 6). | Duplicado exacto de `9005` (fila 4); `9002` `Rechazado` (fila 7); `9004` `Revocar` (fila 8); fila vacía (fila 9); fila sin ID (fila 10); `9003` salida < entrada (`20:00`→`18:00`, fila 11); `9002` hora inválida `25:99` (fila 12). |
        | `04_Vacaciones_SUCIO.xlsx` | `9004` `" aprobado "` (depto `"15"`, fila 3). | `9002` `Revocar` (fila 4); fila vacía (fila 5); fila sin ID (fila 6); `9005` salida < entrada (`18-11`→`15-11`, fila 7). |
        | `05_Turnos_SUCIO.xlsx` | Turnos base `9001`–`9005`, horas con segundos (`08:30:00`/`18:00:00`, fila 5), fecha ISO `2026-10-23 00:00:00` (fila 6), `NOCTURNO` y `CAMBIO_09`. | Duplicado exacto de `9001` (`21-10-2026`, fila 4); fila vacía (fila 120); fila sin ID (fila 121); `9002` hora inválida `25:99` (`18-11-2026`, fila 122); `9005` salida < entrada con `CruzaMedianoche=NO` (`19-11-2026`, fila 123). |

        ### Escenario 3 — `escenario_3_invalidos/`

        | Archivo | Resultado esperado |
        |---|---|
        | `Marcaciones_sin_columna_hora.xlsx` | HTTP `400` / error claro indicando columna requerida `Hora` faltante; 0 filas importadas. |
        | `Permiso_sin_estado.xlsx` | HTTP `400` / error claro indicando columna requerida `Estado de aprobación` faltante; 0 filas importadas. |
        | `Archivo_vacio.xlsx` | HTTP `400` / error claro indicando archivo/hoja vacía sin datos importables. |
        | `Mezcla_tipos.xlsx` | Detecta hoja 1 `Marcaciones` consolidada válida y omite/reporta error en hoja 2 `Permiso` (o rechaza el libro completo según política del backend); **nunca debe crashear** ni mezclar datos parciales inválidos. |
        | `Planificacion_horario.txt` | HTTP `400` / rechazo por extensión o formato no tabular (solo `.xlsx`), con mensaje claro. |

        ### Escenario 4 — `escenario_4_incompleto/`

        - **`escenario_4_solo_3/`**: faltan `04_Vacaciones_LIMPIO.xlsx` y `05_Turnos_LIMPIO.xlsx`. Al recalcular, la mayoría de los registros deben quedar como `SinTurno` (no `Ausente`), mientras Permisos y Horas Extras aprobadas quedan disponibles para revisión parcial de DO/nómina.
        - **`escenario_4b_solo_marcaciones/`**: únicamente `01_Marcaciones_LIMPIO.xlsx`. Todos los empleados con marcas aparecen como `SinTurno`, permitiendo validar la ingesta aislada de marcaciones sin romper cálculos ni KPIs.

        ---

        > **Nota sobre Consolidado de horas (opcional):** El importador también contempla el formato `CONSOLIDADO MENSUAL - MES AÑO` (columnas `ID, Nombres, Apellidos, Empresa, Departamento, Cargo, Horas Suplementarias, Horas Extras, Horas Nocturnas, Observaciones` con duraciones en texto como `5:30:00` o `1 day, 6:45:00`), no incluido en los 4 escenarios base.
    """)
    ruta_readme = BASE_DIR / "README_PRUEBAS.md"
    ruta_readme.write_text(contenido, encoding="utf-8")
    return ruta_readme


# ==============================================================================
# Verificación opcional con el importador del backend
# ==============================================================================
def verificar_con_importador(archivos):
    ruta_raiz = str(Path(".").resolve())
    ruta_backend = str(Path("backend").resolve())
    for p in (ruta_raiz, ruta_backend):
        if p not in sys.path:
            sys.path.insert(0, p)

    try:
        from backend.servicios.importador_excel import analizar  # type: ignore
    except Exception:
        try:
            from servicios.importador_excel import analizar  # type: ignore
        except Exception as exc:
            print(
                f"\n[AVISO] No se pudo importar backend.servicios.importador_excel.analizar ({exc}). "
                "Se omite la verificación automática de detección."
            )
            return

    print("\n--- Verificación con importador_excel.analizar ---")
    for ruta in archivos:
        if ruta.suffix.lower() not in (".xlsx", ".xls", ".txt"):
            continue
        try:
            try:
                resultado = analizar(ruta)
            except TypeError:
                resultado = analizar(ruta.read_bytes(), ruta.name)
            if isinstance(resultado, dict):
                tipo = resultado.get("tipo") or resultado.get("tipo_reporte") or resultado
            else:
                tipo = getattr(resultado, "tipo", getattr(resultado, "tipo_reporte", resultado))
            print(f"  [OK] {ruta.as_posix()} -> {tipo}")
        except Exception as exc:
            print(f"  [WARN] {ruta.as_posix()} -> error al analizar: {exc}")


# ==============================================================================
# Punto de entrada
# ==============================================================================
def main():
    if BASE_DIR.exists():
        shutil.rmtree(BASE_DIR)
    BASE_DIR.mkdir(parents=True, exist_ok=True)

    archivos_esc1 = generar_escenario_1()
    archivos_esc2 = generar_escenario_2()
    archivos_esc3 = generar_escenario_3()
    archivos_esc4 = generar_escenario_4()
    ruta_readme = generar_readme()

    todos = archivos_esc1 + archivos_esc2 + archivos_esc3 + archivos_esc4

    print("=" * 72)
    print("DCAA Nettplus — Generación de archivos de prueba completada")
    print("=" * 72)
    print(f"Carpeta raíz: {BASE_DIR.as_posix()}/")
    print(f"Corte nómina: {FECHA_INICIO.isoformat()} al {FECHA_FIN.isoformat()} ({len(dias_laborables(FECHA_INICIO, FECHA_FIN))} días L-V)")
    print(f"Empleados de prueba: {len(EMPLEADOS)} ({EMPLEADOS[0]['id']}..{EMPLEADOS[-1]['id']})")
    print("-" * 72)
    for titulo, lista in (
        ("Escenario 1 (limpio)", archivos_esc1),
        ("Escenario 2 (sucio)", archivos_esc2),
        ("Escenario 3 (inválidos)", archivos_esc3),
        ("Escenario 4 (incompleto)", archivos_esc4),
    ):
        print(f"{titulo}: {len(lista)} archivo(s)")
        for ruta in lista:
            print(f"  - {ruta.as_posix()}")
    print(f"Documentación: {ruta_readme.as_posix()}")
    print("-" * 72)
    print(f"Total generado: {len(todos)} archivos de datos + 1 README.")

    verificar_con_importador(todos)


if __name__ == "__main__":
    main()