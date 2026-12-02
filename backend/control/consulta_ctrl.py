# backend/control/consulta_ctrl.py
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from base_datos import obtener_db
from entidad.tablas import Colaborador, Marcacion, SolicitudNovedad
from seguridad import exigir_rol

router = APIRouter(prefix="/api/v1", tags=["Consultas"])
ROLES = ("RRHH", "Contabilidad", "DO")


@router.get("/employees")
def empleados(usuario=Depends(exigir_rol(*ROLES)), db: Session = Depends(obtener_db)):
    return [{"id": c.idColaborador, "cedula": c.cedula, "nombres": c.nombresCompletos,
             "estado": c.estadoRegistro} for c in db.query(Colaborador).order_by(Colaborador.nombresCompletos).all()]


@router.get("/attendance")
def asistencia(desde: Optional[date] = None, hasta: Optional[date] = None, cedula: Optional[str] = None,
               usuario=Depends(exigir_rol(*ROLES)), db: Session = Depends(obtener_db)):
    q = db.query(Marcacion, Colaborador).join(Colaborador, Colaborador.idColaborador == Marcacion.idColaborador)
    if desde:
        q = q.filter(Marcacion.fechaJornada >= desde)
    if hasta:
        q = q.filter(Marcacion.fechaJornada <= hasta)
    if cedula:
        q = q.filter(Colaborador.cedula == cedula)
    filas = q.order_by(Marcacion.fechaJornada.desc()).limit(500).all()
    return [{"cedula": c.cedula, "nombres": c.nombresCompletos, "fecha": str(m.fechaJornada),
             "entrada": m.horaEntradaReal.strftime("%H:%M") if m.horaEntradaReal else None,
             "salida": m.horaSalidaReal.strftime("%H:%M") if m.horaSalidaReal else None,
             "incompleta": m.esIncompleta} for m, c in filas]


@router.get("/alerts")
def alertas(usuario=Depends(exigir_rol("RRHH", "Contabilidad")), db: Session = Depends(obtener_db)):
    """Cada alerta explica qué pasó, por qué y qué regla se aplicó."""
    out = []
    for m, c in (db.query(Marcacion, Colaborador)
                 .join(Colaborador, Colaborador.idColaborador == Marcacion.idColaborador)
                 .filter(Marcacion.esIncompleta.is_(True)).limit(200).all()):
        falta = "salida" if m.horaEntradaReal else "entrada"
        out.append({"tipo": "MarcacionIncompleta", "cedula": c.cedula, "fecha": str(m.fechaJornada),
                    "detalle": f"Falta la marcación de {falta}.",
                    "regla": "Una jornada completa requiere una entrada y una salida.",
                    "accion": "RR. HH. debe validar o justificar antes del cierre."})
    for s, c in (db.query(SolicitudNovedad, Colaborador)
                 .join(Colaborador, Colaborador.idColaborador == SolicitudNovedad.idColaborador)
                 .filter(SolicitudNovedad.estadoAprobacion == "Pendiente").limit(200).all()):
        out.append({"tipo": f"{s.tipoNovedad}Pendiente", "cedula": c.cedula, "fecha": str(s.fechaInicio),
                    "detalle": f"{s.tipoNovedad} de {s.horas} h sin aprobar.",
                    "regla": "Solo las solicitudes Aprobadas se contabilizan en nómina.",
                    "accion": "Aprobar o rechazar antes del cierre (día 20)."})
    for c in db.query(Colaborador).filter(Colaborador.estadoRegistro == "PendienteAlta").limit(200).all():
        out.append({"tipo": "PosibleAlta", "cedula": c.cedula, "fecha": None,
                    "detalle": "ID nuevo en los reportes que no estaba registrado.",
                    "regla": "Un ID desconocido se crea como PendienteAlta.",
                    "accion": "RR. HH. debe confirmar el alta y asignar área."})
    return out