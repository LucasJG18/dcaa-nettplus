# backend/control/importacion_ctrl.py
import logging
from datetime import timedelta
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from base_datos import obtener_db
from entidad.tablas import (
    Area, CargaArchivo, Colaborador, ConsolidadoHorasMensual,
    Marcacion, SolicitudNovedad, TurnoAsignado,
)
from seguridad import exigir_rol
from servicios.importador_excel import analizar, armar_jornadas, normalizar_area
from servicios.motor_evaluacion import evaluar_rango

router = APIRouter(prefix="/api/v1/imports", tags=["Importación"])
logger = logging.getLogger("dcna")


def _get_or_create_area(db: Session, nombre: Optional[str]):
    nombre = normalizar_area(nombre)
    a = db.query(Area).filter(Area.nombreArea == nombre).first()
    if not a:
        a = Area(nombreArea=nombre)
        db.add(a)
        db.flush()
    return a


def _get_or_create_colab(db: Session, cedula: str, nombre: str = "", area_nombre: str = ""):
    col = db.query(Colaborador).filter(Colaborador.idZBioTime == cedula).first()
    if col is None:
        col = db.query(Colaborador).filter(Colaborador.cedula == cedula).first()
    if col:
        if not col.idZBioTime:
            col.idZBioTime = cedula
        return col
    area = _get_or_create_area(db, area_nombre)
    col = Colaborador(
        cedula=cedula,
        idZBioTime=cedula,
        nombresCompletos=nombre or f"Colaborador {cedula}",
        idArea=area.idArea if area else None,
        estadoRegistro="PendienteAlta",
    )
    db.add(col)
    db.flush()
    return col


def _upsert_marcacion(db: Session, col: Colaborador, j: dict):
    m = (
        db.query(Marcacion)
        .filter(
            Marcacion.idColaborador == col.idColaborador,
            Marcacion.fechaJornada == j["fecha"],
        )
        .first()
    )
    h_ent = j["entrada"].time() if j["entrada"] else None
    h_sal = j["salida"].time() if j["salida"] else None
    if m is None:
        db.add(Marcacion(
            idColaborador=col.idColaborador,
            fechaJornada=j["fecha"],
            horaEntradaReal=h_ent,
            horaSalidaReal=h_sal,
            esIncompleta=j["incompleta"],
        ))
    else:
        m.horaEntradaReal = h_ent
        m.horaSalidaReal = h_sal
        m.esIncompleta = j["incompleta"]


def _insert_solicitud(db: Session, col: Colaborador, r: dict):
    existing = (
        db.query(SolicitudNovedad)
        .filter(
            SolicitudNovedad.idColaborador == col.idColaborador,
            SolicitudNovedad.tipoNovedad == r["tipoNovedad"],
            SolicitudNovedad.fechaInicio == r["fechaInicio"],
            SolicitudNovedad.fechaFin == r["fechaFin"],
            SolicitudNovedad.horas == r["horas"],
        )
        .first()
    )
    if existing:
        existing.estadoAprobacion = r["estado"]
        return
    db.add(SolicitudNovedad(
        idColaborador=col.idColaborador,
        tipoNovedad=r["tipoNovedad"],
        fechaInicio=r["fechaInicio"],
        fechaFin=r["fechaFin"],
        horas=r["horas"],
        estadoAprobacion=r["estado"],
    ))


def _to_time(v):
    from datetime import time as _time

    if isinstance(v, _time):
        return v
    if isinstance(v, str):
        parts = v.strip().split(":")
        h = int(parts[0])
        m = int(parts[1]) if len(parts) > 1 else 0
        s = int(float(parts[2])) if len(parts) > 2 else 0
        return _time(h, m, s)
    return v


def _upsert_turno(db: Session, col: Colaborador, r: dict):
    from datetime import date as _date

    fecha = r["fecha"]
    if isinstance(fecha, str):
        fecha = _date.fromisoformat(fecha)

    hora_ent = _to_time(r["horaEntrada"])
    hora_sal = _to_time(r["horaSalida"])
    cruza = bool(r.get("cruzaMedianoche", False))
    es_cambio = bool(r.get("esCambioAprobado", False))
    codigo = r.get("codigoTurno") or "TURNO"

    existente = (
        db.query(TurnoAsignado)
        .filter(
            TurnoAsignado.idColaborador == col.idColaborador,
            TurnoAsignado.fecha == fecha,
        )
        .first()
    )
    if existente:
        if existente.esCambioAprobado and not es_cambio:
            return
        existente.codigoTurno = codigo
        existente.horaEntrada = hora_ent
        existente.horaSalida = hora_sal
        existente.cruzaMedianoche = cruza
        existente.esCambioAprobado = es_cambio
        db.flush()
    else:
        db.add(TurnoAsignado(
            idColaborador=col.idColaborador,
            fecha=fecha,
            codigoTurno=codigo,
            horaEntrada=hora_ent,
            horaSalida=hora_sal,
            cruzaMedianoche=cruza,
            esCambioAprobado=es_cambio,
        ))
        db.flush()


def _upsert_consolidado(db: Session, col: Colaborador, r: dict, periodo_fallback: Optional[str]):
    periodo = r.get("periodo") or periodo_fallback or "desconocido"
    periodo = str(periodo)[:7]
    existing = (
        db.query(ConsolidadoHorasMensual)
        .filter(
            ConsolidadoHorasMensual.idColaborador == col.idColaborador,
            ConsolidadoHorasMensual.periodo == periodo,
        )
        .first()
    )
    if existing is None:
        db.add(ConsolidadoHorasMensual(
            idColaborador=col.idColaborador,
            periodo=periodo,
            horasSuplementarias=float(r.get("horasSuplementarias") or 0.0),
            horasExtras=float(r.get("horasExtras") or 0.0),
            horasNocturnas=float(r.get("horasNocturnas") or 0.0),
            observacion=r.get("observacion") or None,
        ))
    else:
        existing.horasSuplementarias = float(r.get("horasSuplementarias") or 0.0)
        existing.horasExtras = float(r.get("horasExtras") or 0.0)
        existing.horasNocturnas = float(r.get("horasNocturnas") or 0.0)
        existing.observacion = r.get("observacion") or None


@router.post("/preview")
async def preview(
    archivo: Optional[UploadFile] = File(None),
    file: Optional[UploadFile] = File(None),
    usuario=Depends(exigir_rol("RRHH")),
):
    upload = archivo or file
    if not upload:
        raise HTTPException(400, "No se recibió ningún archivo.")
    if upload.filename.lower().endswith(".txt"):
        raise HTTPException(
            400,
            "El archivo .txt recibido es un documento de texto (acta referencial), "
            "no un cronograma estructurado por colaborador y fecha. "
            "Descargue y complete la plantilla Excel de Turnos.",
        )
    contenido = await upload.read()
    try:
        resultado = analizar(contenido)
    except ValueError as e:
        raise HTTPException(400, str(e))
    return resultado


@router.post("/confirm")
async def confirm(
    archivo: Optional[UploadFile] = File(None),
    file: Optional[UploadFile] = File(None),
    db: Session = Depends(obtener_db),
    usuario=Depends(exigir_rol("RRHH")),
):
    upload = archivo or file
    if not upload:
        raise HTTPException(400, "No se recibió ningún archivo.")
    if upload.filename.lower().endswith(".txt"):
        raise HTTPException(
            400,
            "El archivo .txt no es un cronograma estructurado. "
            "Descargue y complete la plantilla Excel de Turnos.",
        )
    contenido = await upload.read()
    try:
        resultado = analizar(contenido)
    except ValueError as e:
        raise HTTPException(400, str(e))

    tipo = resultado["tipo"]

    fechas = set()
    procesados = 0

    try:
        if tipo == "Marcaciones":
            jornadas = armar_jornadas(resultado["registros"])
            for j in jornadas:
                col = _get_or_create_colab(db, j["id"], j.get("nombre", ""), j.get("area", ""))
                _upsert_marcacion(db, col, j)
                fechas.add(j["fecha"])
                procesados += 1
        elif tipo in ("Permiso", "HoraExtra", "Vacaciones"):
            for r in resultado["registros"]:
                col = _get_or_create_colab(db, r["id"], r.get("nombre", ""), "")
                _insert_solicitud(db, col, r)
                fechas.add(r["fechaInicio"])
                fechas.add(r["fechaFin"])
                procesados += 1
        elif tipo == "Turnos":
            for r in resultado["registros"]:
                col = _get_or_create_colab(db, r["id"], r.get("nombre", ""), "")
                _upsert_turno(db, col, r)
                fecha = r["fecha"]
                if isinstance(fecha, str):
                    from datetime import date as _date
                    fecha = _date.fromisoformat(fecha)
                fechas.add(fecha)
                procesados += 1
        elif tipo == "ConsolidadoHoras":
            periodo_res = resultado.get("periodo")
            for r in resultado["registros"]:
                col = _get_or_create_colab(db, r["id"], r.get("nombre", ""), r.get("departamento", ""))
                _upsert_consolidado(db, col, r, periodo_res)
                procesados += 1

        db.add(CargaArchivo(
            tipoReporte=tipo,
            nombreArchivo=upload.filename,
            registrosProcesados=procesados,
        ))

        evaluacion = None
        if fechas and tipo in ("Marcaciones", "Permiso", "HoraExtra", "Vacaciones", "Turnos"):
            desde = min(fechas) - timedelta(days=1)
            hasta = max(fechas) + timedelta(days=1)
            if (hasta - desde).days > 45:
                desde = hasta - timedelta(days=45)
            evaluacion = evaluar_rango(db, desde, hasta, commit=False)
        db.commit()
    except Exception as e:
        logger.exception("Error confirm import: %s", e)
        db.rollback()
        raise HTTPException(status_code=500, detail="No se pudo confirmar la importación.")

    return {
        "ok": True,
        "tipo": tipo,
        "registrosProcesados": procesados,
        "errores": resultado["errores"],
        "evaluacion": evaluacion,
    }


@router.post("/reevaluar")
def reevaluar(
    desde: str,
    hasta: str,
    db: Session = Depends(obtener_db),
    usuario=Depends(exigir_rol("RRHH")),
):
    from datetime import date as _date
    try:
        d1 = _date.fromisoformat(desde)
        d2 = _date.fromisoformat(hasta)
    except Exception:
        raise HTTPException(400, "Formato de fecha inválido. Use YYYY-MM-DD.")
    if d2 < d1:
        raise HTTPException(400, "La fecha 'hasta' es anterior a 'desde'.")
    return evaluar_rango(db, d1, d2)