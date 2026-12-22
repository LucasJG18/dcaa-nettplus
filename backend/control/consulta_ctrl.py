# backend/control/consulta_ctrl.py
from datetime import date, timedelta
from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from base_datos import obtener_db
from entidad.tablas import (
    CargaArchivo, Colaborador, ConfiguracionReglas, Feriado, Marcacion,
    RegistroAsistenciaEvaluada, SolicitudNovedad, TurnoAsignado,
)
from seguridad import exigir_rol

router = APIRouter(prefix="/api/v1", tags=["Consultas"])
ROLES = ("RRHH", "Contabilidad", "DO")


@router.get("/employees")
def empleados(usuario=Depends(exigir_rol(*ROLES)), db: Session = Depends(obtener_db)):
    return [
        {"id": c.idColaborador, "cedula": c.cedula, "nombres": c.nombresCompletos,
         "estado": c.estadoRegistro}
        for c in db.query(Colaborador).order_by(Colaborador.nombresCompletos).all()
    ]


@router.get("/attendance")
def asistencia(
    desde: Optional[date] = None,
    hasta: Optional[date] = None,
    cedula: Optional[str] = None,
    usuario=Depends(exigir_rol(*ROLES)),
    db: Session = Depends(obtener_db),
):
    q = db.query(Marcacion, Colaborador).join(Colaborador, Colaborador.idColaborador == Marcacion.idColaborador)
    if desde:
        q = q.filter(Marcacion.fechaJornada >= desde)
    if hasta:
        q = q.filter(Marcacion.fechaJornada <= hasta)
    if cedula:
        q = q.filter(Colaborador.cedula == cedula)
    filas = q.order_by(Marcacion.fechaJornada.desc()).limit(500).all()
    return [
        {
            "cedula": c.cedula,
            "nombres": c.nombresCompletos,
            "fecha": str(m.fechaJornada),
            "entrada": m.horaEntradaReal.strftime("%H:%M") if m.horaEntradaReal else None,
            "salida": m.horaSalidaReal.strftime("%H:%M") if m.horaSalidaReal else None,
            "incompleta": m.esIncompleta,
        }
        for m, c in filas
    ]


@router.get("/alerts")
def alertas(usuario=Depends(exigir_rol("RRHH", "Contabilidad")), db: Session = Depends(obtener_db)):
    out = []
    for m, c in (db.query(Marcacion, Colaborador)
                 .join(Colaborador, Colaborador.idColaborador == Marcacion.idColaborador)
                 .filter(Marcacion.esIncompleta.is_(True)).limit(200).all()):
        falta = "salida" if m.horaEntradaReal else "entrada"
        out.append({
            "tipo": "MarcacionIncompleta", "cedula": c.cedula, "fecha": str(m.fechaJornada),
            "detalle": f"Falta la marcación de {falta}.",
            "regla": "Una jornada completa requiere una entrada y una salida.",
            "accion": "RR. HH. debe validar o justificar antes del cierre.",
        })
    for s, c in (db.query(SolicitudNovedad, Colaborador)
                 .join(Colaborador, Colaborador.idColaborador == SolicitudNovedad.idColaborador)
                 .filter(SolicitudNovedad.estadoAprobacion == "Pendiente").limit(200).all()):
        out.append({
            "tipo": f"{s.tipoNovedad}Pendiente", "cedula": c.cedula, "fecha": str(s.fechaInicio),
            "detalle": f"{s.tipoNovedad} de {s.horas} h sin aprobar.",
            "regla": "Solo las solicitudes Aprobadas se contabilizan en nómina.",
            "accion": "Aprobar o rechazar antes del cierre (día 20).",
        })
    for c in db.query(Colaborador).filter(Colaborador.estadoRegistro == "PendienteAlta").limit(200).all():
        out.append({
            "tipo": "PosibleAlta", "cedula": c.cedula, "fecha": None,
            "detalle": "ID nuevo en los reportes que no estaba registrado.",
            "regla": "Un ID desconocido se crea como PendienteAlta.",
            "accion": "RR. HH. debe confirmar el alta y asignar área.",
        })
    return out


def _dia_habil_anterior(hoy: date) -> date:
    d = hoy - timedelta(days=1)
    while d.weekday() >= 5:
        d -= timedelta(days=1)
    return d


@router.get("/dashboard/diario")
def dashboard_diario(
    fecha: Optional[date] = None,
    idArea: Optional[int] = None,
    estado: Optional[str] = None,
    cedula: Optional[str] = None,
    usuario=Depends(exigir_rol("RRHH")),
    db: Session = Depends(obtener_db),
):
    f = fecha or _dia_habil_anterior(date.today())
    q = (
        db.query(RegistroAsistenciaEvaluada, Colaborador)
        .join(Colaborador, Colaborador.idColaborador == RegistroAsistenciaEvaluada.idColaborador)
        .filter(RegistroAsistenciaEvaluada.fecha == f)
    )
    if idArea:
        q = q.filter(Colaborador.idArea == idArea)
    if estado:
        q = q.filter(RegistroAsistenciaEvaluada.estadoAsistencia == estado)
    if cedula:
        q = q.filter(Colaborador.cedula == cedula)
    filas = q.order_by(Colaborador.nombresCompletos).all()

    kpis = {
        "presentes": sum(1 for r, _ in filas if r.estadoAsistencia == "Presente"),
        "atrasos": sum(1 for r, _ in filas if r.estadoAsistencia == "Atraso"),
        "ausentes": sum(1 for r, _ in filas if r.estadoAsistencia == "Ausente"),
        "vacaciones": sum(1 for r, _ in filas if r.estadoAsistencia == "Vacaciones"),
        "permisos": sum(1 for r, _ in filas if r.estadoAsistencia == "Permiso"),
        "incompletas": sum(1 for r, _ in filas if r.estadoAsistencia == "Incompleta"),
        "sinTurno": sum(1 for r, _ in filas if r.estadoAsistencia == "SinTurno"),
        "feriados": sum(1 for r, _ in filas if r.estadoAsistencia == "Feriado"),
        "horasExtras": round(sum(r.horasExtrasAprobadas for r, _ in filas), 2),
    }
    ultima = db.query(func.max(CargaArchivo.fechaHoraCarga)).scalar()
    return {
        "fecha": str(f),
        "ultimaCarga": ultima.isoformat() if ultima else None,
        "kpis": kpis,
        "filas": [
            {
                "cedula": c.cedula,
                "nombres": c.nombresCompletos,
                "estado": r.estadoAsistencia,
                "minutosAtraso": r.minutosAtraso,
                "horasExtras": r.horasExtrasAprobadas,
            }
            for r, c in filas
        ],
    }


@router.get("/dashboard/detalle/{cedula}")
def detalle_colaborador(
    cedula: str,
    fecha: Optional[date] = None,
    usuario=Depends(exigir_rol("RRHH")),
    db: Session = Depends(obtener_db),
):
    col = db.query(Colaborador).filter(Colaborador.cedula == cedula).first()
    if not col:
        return {"error": "Colaborador no encontrado"}
    f = fecha or _dia_habil_anterior(date.today())
    reg = (
        db.query(RegistroAsistenciaEvaluada)
        .filter(RegistroAsistenciaEvaluada.idColaborador == col.idColaborador,
                RegistroAsistenciaEvaluada.fecha == f)
        .first()
    )
    turno = (
        db.query(TurnoAsignado)
        .filter(TurnoAsignado.idColaborador == col.idColaborador, TurnoAsignado.fecha == f)
        .first()
    )
    marc = (
        db.query(Marcacion)
        .filter(Marcacion.idColaborador == col.idColaborador, Marcacion.fechaJornada == f)
        .first()
    )
    sols = (
        db.query(SolicitudNovedad)
        .filter(SolicitudNovedad.idColaborador == col.idColaborador,
                SolicitudNovedad.fechaInicio <= f,
                SolicitudNovedad.fechaFin >= f)
        .all()
    )
    cfg = db.query(ConfiguracionReglas).first()
    tolerancia = cfg.toleranciaAtrasoMin if cfg else 5
    feriado = db.query(Feriado).filter(Feriado.fecha == f).first()
    return {
        "colaborador": {"cedula": col.cedula, "nombres": col.nombresCompletos, "estado": col.estadoRegistro},
        "fecha": str(f),
        "toleranciaAtrasoMin": tolerancia,
        "feriado": {
            "esFeriado": feriado is not None,
            "descripcion": feriado.descripcion if feriado else None,
        },
        "turno": ({
            "codigo": turno.codigoTurno,
            "entrada": str(turno.horaEntrada),
            "salida": str(turno.horaSalida),
            "cruzaMedianoche": turno.cruzaMedianoche,
        } if turno else None),
        "marcacion": ({
            "entrada": str(marc.horaEntradaReal) if marc.horaEntradaReal else None,
            "salida": str(marc.horaSalidaReal) if marc.horaSalidaReal else None,
            "incompleta": marc.esIncompleta,
        } if marc else None),
        "evaluacion": ({
            "estado": reg.estadoAsistencia,
            "minutosAtraso": reg.minutosAtraso,
            "horasExtras": reg.horasExtrasAprobadas,
            "toleranciaAtrasoMin": tolerancia,
        } if reg else None),
        "solicitudes": [
            {"tipo": s.tipoNovedad, "estado": s.estadoAprobacion, "horas": s.horas}
            for s in sols
        ],
    }


@router.get("/cargas/historial")
def historial_cargas(usuario=Depends(exigir_rol("RRHH", "Contabilidad", "DO")), db: Session = Depends(obtener_db)):
    cargas = db.query(CargaArchivo).order_by(CargaArchivo.fechaHoraCarga.desc()).limit(100).all()
    return [
        {
            "id": c.idCarga,
            "tipo": c.tipoReporte,
            "archivo": c.nombreArchivo,
            "fecha": c.fechaHoraCarga.isoformat(),
            "registros": c.registrosProcesados,
            "estado": c.estadoCarga,
        }
        for c in cargas
    ]