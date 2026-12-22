# backend/control/nomina_ctrl.py
from datetime import date, datetime
from io import BytesIO
from typing import Optional
import hashlib
import json

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from sqlalchemy import case, func, or_
from sqlalchemy.orm import Session

from base_datos import obtener_db
from entidad.tablas import Area, Colaborador, ConfiguracionReglas, RegistroAsistenciaEvaluada
from seguridad import exigir_rol

router = APIRouter(prefix="/api/v1/nomina", tags=["Nómina"])

ESTADOS_TRABAJADOS = ("Presente", "Atraso", "Incompleta", "Permiso")

COLUMNAS_DEF = [
    ("cedula", "Cedula", "cedula"),
    ("nombres", "Nombres", "nombres"),
    ("area", "Area", "area"),
    ("dias_trabajados", "Dias trabajados", "diasTrabajados"),
    ("dias_evaluados", "Dias evaluados", "diasEvaluados"),
    ("minutos_atraso", "Min. atraso", "minutosAtraso"),
    ("ausencias", "Ausencias", "ausencias"),
    ("horas_extras", "Horas extras", "horasExtras"),
]

ALIAS_COLUMNA = {
    "cedula": "cedula",
    "nombres": "nombres",
    "nombre": "nombres",
    "area": "area",
    "dias_trabajados": "dias_trabajados",
    "diastrabajados": "dias_trabajados",
    "dias_evaluados": "dias_evaluados",
    "diasevaluados": "dias_evaluados",
    "minutos_atraso": "minutos_atraso",
    "minutosatraso": "minutos_atraso",
    "atrasos": "minutos_atraso",
    "ausencias": "ausencias",
    "horas_extras": "horas_extras",
    "horasextras": "horas_extras",
}


def _rango_corte(anio: int, mes: int):
    if mes == 1:
        inicio = date(anio - 1, 12, 21)
    else:
        inicio = date(anio, mes - 1, 21)
    fin = date(anio, mes, 20)
    return inicio, fin


def _consolidar(
    db: Session,
    inicio: date,
    fin: date,
    idArea: Optional[int] = None,
    q: Optional[str] = None,
):
    query = (
        db.query(
            Colaborador.idColaborador,
            Colaborador.cedula,
            Colaborador.nombresCompletos,
            Area.nombreArea,
            func.count(RegistroAsistenciaEvaluada.idEvaluacion).label("dias"),
            func.sum(
                case(
                    (RegistroAsistenciaEvaluada.estadoAsistencia.in_(ESTADOS_TRABAJADOS), 1),
                    else_=0,
                )
            ).label("dias_trabajados"),
            func.sum(
                case(
                    (RegistroAsistenciaEvaluada.estadoAsistencia == "Ausente", 1),
                    else_=0,
                )
            ).label("ausencias"),
            func.sum(RegistroAsistenciaEvaluada.minutosAtraso).label("min_atraso"),
            func.sum(RegistroAsistenciaEvaluada.horasExtrasAprobadas).label("he"),
        )
        .join(RegistroAsistenciaEvaluada, RegistroAsistenciaEvaluada.idColaborador == Colaborador.idColaborador)
        .outerjoin(Area, Area.idArea == Colaborador.idArea)
        .filter(
            Colaborador.estadoRegistro == "Activo",
            RegistroAsistenciaEvaluada.fecha >= inicio,
            RegistroAsistenciaEvaluada.fecha <= fin,
        )
    )

    if idArea:
        query = query.filter(Colaborador.idArea == idArea)
    if q and q.strip():
        termino = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Colaborador.cedula.ilike(termino),
                Colaborador.nombresCompletos.ilike(termino),
            )
        )

    filas = (
        query.group_by(
            Colaborador.idColaborador,
            Colaborador.cedula,
            Colaborador.nombresCompletos,
            Area.nombreArea,
        )
        .all()
    )

    out = [
        {
            "idColaborador": r.idColaborador,
            "cedula": r.cedula,
            "nombres": r.nombresCompletos,
            "area": r.nombreArea or "Sin área",
            "diasEvaluados": int(r.dias or 0),
            "diasTrabajados": int(r.dias_trabajados or 0),
            "minutosAtraso": int(r.min_atraso or 0),
            "ausencias": int(r.ausencias or 0),
            "horasExtras": round(float(r.he or 0.0), 2),
        }
        for r in filas
    ]

    out.sort(
        key=lambda f: (
            -f["horasExtras"],
            -f["ausencias"],
            -f["minutosAtraso"],
            f["nombres"].lower(),
        )
    )
    return out


def _resolver_columnas_export(db: Session, columnas_param: Optional[str]):
    mapa_def = {k: (label, field) for k, label, field in COLUMNAS_DEF}
    raw = columnas_param
    if not raw:
        cfg = db.query(ConfiguracionReglas).first()
        raw = cfg.columnasPlantillaNomina if cfg else ""

    elegidas = []
    vistas = set()
    for token in (raw or "").split(","):
        canon = ALIAS_COLUMNA.get(token.strip().lower())
        if canon and canon in mapa_def and canon not in vistas:
            vistas.add(canon)
            elegidas.append((canon, *mapa_def[canon]))

    # Garantizar nombres siempre visible en exportación si no venía explícito
    if elegidas:
        if "nombres" not in vistas:
            elegidas.insert(0, ("nombres", *mapa_def["nombres"]))
        return elegidas

    return COLUMNAS_DEF


@router.get("/resumen")
def resumen_corte(
    anio: int = Query(...),
    mes: int = Query(..., ge=1, le=12),
    idArea: Optional[int] = None,
    q: Optional[str] = None,
    usuario=Depends(exigir_rol("Contabilidad", "DO")),
    db: Session = Depends(obtener_db),
):
    inicio, fin = _rango_corte(anio, mes)
    filas = _consolidar(db, inicio, fin, idArea=idArea, q=q)
    areas_disp = [
        {"id": a.idArea, "nombre": a.nombreArea}
        for a in db.query(Area).filter(Area.activa.is_(True)).order_by(Area.nombreArea).all()
    ]
    return {
        "corte": {"anio": anio, "mes": mes, "desde": str(inicio), "hasta": str(fin)},
        "totalColaboradores": len(filas),
        "areasDisponibles": areas_disp,
        "filas": filas,
    }


@router.get("/export")
def exportar_corte(
    anio: int = Query(...),
    mes: int = Query(..., ge=1, le=12),
    formato: str = Query("xlsx", pattern="^(xlsx|pdf)$"),
    idArea: Optional[int] = None,
    q: Optional[str] = None,
    columnas: Optional[str] = None,
    usuario=Depends(exigir_rol("Contabilidad")),
    db: Session = Depends(obtener_db),
):
    inicio, fin = _rango_corte(anio, mes)
    filas = _consolidar(db, inicio, fin, idArea=idArea, q=q)
    cols = _resolver_columnas_export(db, columnas)
    if formato == "xlsx":
        return _export_xlsx(filas, inicio, fin, cols, usuario, db)
    return _export_pdf(filas, inicio, fin, cols, usuario, db)


def _info_export(db: Session, usuario, filas, inicio: date, fin: date):
    cfg = db.query(ConfiguracionReglas).first()
    fecha_hora = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    totales = {
        "diasTrabajados": sum(int(f.get("diasTrabajados", 0)) for f in filas),
        "diasEvaluados": sum(int(f.get("diasEvaluados", 0)) for f in filas),
        "minutosAtraso": sum(int(f.get("minutosAtraso", 0)) for f in filas),
        "ausencias": sum(int(f.get("ausencias", 0)) for f in filas),
        "horasExtras": round(sum(float(f.get("horasExtras", 0.0)) for f in filas), 2),
    }
    payload = json.dumps(
        {"totales": totales, "corte": {"desde": str(inicio), "hasta": str(fin)}, "fecha": fecha_hora},
        sort_keys=True,
        ensure_ascii=False,
    )
    return {
        "fecha_hora": fecha_hora,
        "usuario": getattr(usuario, "username", str(usuario)),
        "tolerancia": cfg.toleranciaAtrasoMin if cfg else 5,
        "regla_he": cfg.reglaHorasExtras if cfg else "",
        "totales": totales,
        "hash": hashlib.sha256(payload.encode("utf-8")).hexdigest()[:10],
    }


def _fila_total(filas, cols):
    fila = {field: "" for _, _, field in cols}
    for field in ("diasTrabajados", "diasEvaluados", "minutosAtraso", "ausencias", "horasExtras"):
        if field in fila:
            fila[field] = (
                round(sum(float(f.get(field, 0.0)) for f in filas), 2)
                if field == "horasExtras"
                else sum(int(f.get(field, 0)) for f in filas)
            )
    if "nombres" in fila:
        fila["nombres"] = "TOTALES"
    if "cedula" in fila:
        fila["cedula"] = ""
    if "area" in fila:
        fila["area"] = ""
    return fila


def _export_xlsx(filas, inicio, fin, cols, usuario, db):
    info = _info_export(db, usuario, filas, inicio, fin)
    wb = Workbook()
    ws = wb.active
    ws.title = "Nomina 21-20"
    ws.append(["Nettplus"])
    ws.append([f"Resumen Nomina - Corte 21-20: {inicio} al {fin}"])
    ws.append([f"Fecha/hora: {info['fecha_hora']}"])
    ws.append([f"Usuario exporta: {info['usuario']}"])
    ws.append([
        f"Reglas - toleranciaAtrasoMin: {info['tolerancia']}; "
        f"reglaHorasExtras: {info['regla_he']}"
    ])
    ws.append([])
    ws.append([label for _, label, _ in cols])
    for f in filas:
        ws.append([f[field] for _, _, field in cols])
    total = _fila_total(filas, cols)
    ws.append([total[field] for _, _, field in cols])
    ws.append([])
    ws.append([f"Hash SHA-256: {info['hash']}"])
    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)
    headers = {"Content-Disposition": f'attachment; filename="nomina_{inicio}_{fin}.xlsx"'}
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers=headers,
    )


def _export_pdf(filas, inicio, fin, cols, usuario, db):
    try:
        from reportlab.lib.pagesizes import A4
        from reportlab.pdfgen import canvas
    except ImportError:
        raise HTTPException(500, "Falta instalar 'reportlab'. Ejecute: pip install reportlab")
    info = _info_export(db, usuario, filas, inicio, fin)
    buf = BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    y = 800
    c.setFont("Helvetica-Bold", 12)
    c.drawString(40, y, "Nettplus")
    y -= 18
    c.drawString(40, y, f"Resumen Nomina - Corte 21-20: {inicio} al {fin}")
    y -= 18
    c.setFont("Helvetica", 8)
    c.drawString(40, y, f"Fecha/hora: {info['fecha_hora']} | Usuario exporta: {info['usuario']}")
    y -= 12
    c.drawString(
        40,
        y,
        f"toleranciaAtrasoMin: {info['tolerancia']} | reglaHorasExtras: {info['regla_he']}",
    )
    y -= 25
    c.drawString(40, y, " | ".join(label for _, label, _ in cols))
    y -= 15
    for f in filas:
        if y < 50:
            c.showPage()
            y = 800
            c.setFont("Helvetica", 8)
        linea = " | ".join(
            str(f[field])[:30] if field == "nombres" else str(f[field])
            for _, _, field in cols
        )
        c.drawString(40, y, linea)
        y -= 12
    if y < 50:
        c.showPage()
        y = 800
    total = _fila_total(filas, cols)
    c.setFont("Helvetica-Bold", 8)
    c.drawString(
        40,
        y,
        " | ".join(str(total[field]) for _, _, field in cols),
    )
    y -= 18
    c.setFont("Helvetica", 8)
    c.drawString(40, y, f"Hash SHA-256: {info['hash']}")
    c.save()
    buf.seek(0)
    headers = {"Content-Disposition": f'attachment; filename="nomina_{inicio}_{fin}.pdf"'}
    return StreamingResponse(buf, media_type="application/pdf", headers=headers)