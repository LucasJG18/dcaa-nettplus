# backend/control/plantillas_ctrl.py
from io import BytesIO

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter

from seguridad import exigir_rol

router = APIRouter(prefix="/api/v1/templates", tags=["Plantillas"])

_MEDIA_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _generar_plantilla(titulo: str, cabeceras: list[str], filename: str, anchos: list[int]):
    wb = Workbook()
    ws = wb.active
    ws.title = titulo[:31]

    ws.append([titulo])
    ws["A1"].font = Font(bold=True, size=13, color="243385")

    ws.append(cabeceras)
    header_fill = PatternFill(start_color="EFF6FF", end_color="EFF6FF", fill_type="solid")
    header_font = Font(bold=True, color="243385")
    for idx in range(1, len(cabeceras) + 1):
        cell = ws.cell(row=2, column=idx)
        cell.font = header_font
        cell.fill = header_fill
        width = anchos[idx - 1] if idx - 1 < len(anchos) else 18
        ws.column_dimensions[get_column_letter(idx)].width = width

    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type=_MEDIA_XLSX,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/turnos")
def descargar_plantilla_turnos(usuario=Depends(exigir_rol("RRHH"))):
    return _generar_plantilla(
        titulo="Turnos y horarios",
        cabeceras=[
            "ID del Empleado",
            "Nombres",
            "Fecha",
            "CodigoTurno",
            "HoraEntrada",
            "HoraSalida",
            "CruzaMedianoche",
            "EsCambioAprobado",
        ],
        filename="plantilla_turnos.xlsx",
        anchos=[18, 28, 14, 16, 14, 14, 18, 20],
    )


@router.get("/vacaciones")
def descargar_plantilla_vacaciones(usuario=Depends(exigir_rol("RRHH"))):
    return _generar_plantilla(
        titulo="Vacaciones",
        cabeceras=[
            "ID del Empleado",
            "Nombres",
            "Departamento",
            "Hora Entrada",
            "Hora Salida",
            "Motivo de Aprobación",
            "Código de pago",
            "Estado de aprobación",
        ],
        filename="plantilla_vacaciones.xlsx",
        anchos=[18, 28, 20, 20, 20, 26, 18, 22],
    )
