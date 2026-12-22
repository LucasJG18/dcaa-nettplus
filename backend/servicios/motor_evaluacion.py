# backend/servicios/motor_evaluacion.py
from datetime import date, datetime, time, timedelta
from typing import Optional

from sqlalchemy.orm import Session

from entidad.tablas import (
    Colaborador, ConfiguracionReglas, Feriado, Marcacion,
    RegistroAsistenciaEvaluada, SolicitudNovedad, TurnoAsignado,
)


def _minutos_diff(hora_real: time, hora_teorica: time) -> int:
    base = date(2000, 1, 1)
    r = datetime.combine(base, hora_real)
    t = datetime.combine(base, hora_teorica)
    return int((r - t).total_seconds() // 60)


def _cubre(sol: SolicitudNovedad, fecha: date) -> bool:
    return sol.fechaInicio <= fecha <= sol.fechaFin


def _turno_vigente(db: Session, id_colab: int, fecha: date) -> Optional[TurnoAsignado]:
    turnos = (
        db.query(TurnoAsignado)
        .filter(TurnoAsignado.idColaborador == id_colab, TurnoAsignado.fecha == fecha)
        .all()
    )
    if not turnos:
        return None
    for t in turnos:
        if t.esCambioAprobado:
            return t
    return turnos[0]


def _solicitudes_aprobadas(db: Session, id_colab: int):
    return (
        db.query(SolicitudNovedad)
        .filter(
            SolicitudNovedad.idColaborador == id_colab,
            SolicitudNovedad.estadoAprobacion == "Aprobado",
        )
        .all()
    )


def evaluar_rango(db: Session, desde: date, hasta: date, commit: bool = True) -> dict:
    cfg = db.query(ConfiguracionReglas).first()
    tolerancia = cfg.toleranciaAtrasoMin if cfg else 5

    colaboradores = (
        db.query(Colaborador)
        .filter(Colaborador.estadoRegistro.in_(["Activo", "PendienteAlta"]))
        .all()
    )
    ids_colaboradores = [c.idColaborador for c in colaboradores]

    turnos = {}
    for turno in (
        db.query(TurnoAsignado)
        .filter(
            TurnoAsignado.idColaborador.in_(ids_colaboradores),
            TurnoAsignado.fecha >= desde,
            TurnoAsignado.fecha <= hasta,
        )
        .all()
    ):
        turnos.setdefault((turno.idColaborador, turno.fecha), []).append(turno)

    marcaciones = {}
    for marcacion in (
        db.query(Marcacion)
        .filter(
            Marcacion.idColaborador.in_(ids_colaboradores),
            Marcacion.fechaJornada >= desde,
            Marcacion.fechaJornada <= hasta,
        )
        .all()
    ):
        marcaciones[(marcacion.idColaborador, marcacion.fechaJornada)] = marcacion

    solicitudes = {}
    for solicitud in (
        db.query(SolicitudNovedad)
        .filter(
            SolicitudNovedad.idColaborador.in_(ids_colaboradores),
            SolicitudNovedad.estadoAprobacion == "Aprobado",
            SolicitudNovedad.fechaInicio <= hasta,
            SolicitudNovedad.fechaFin >= desde,
        )
        .all()
    ):
        solicitudes.setdefault(solicitud.idColaborador, []).append(solicitud)

    evaluaciones = {}
    for evaluacion in (
        db.query(RegistroAsistenciaEvaluada)
        .filter(
            RegistroAsistenciaEvaluada.idColaborador.in_(ids_colaboradores),
            RegistroAsistenciaEvaluada.fecha >= desde,
            RegistroAsistenciaEvaluada.fecha <= hasta,
        )
        .all()
    ):
        evaluaciones[(evaluacion.idColaborador, evaluacion.fecha)] = evaluacion

    feriados = {
        f[0]
        for f in db.query(Feriado.fecha)
        .filter(Feriado.fecha >= desde, Feriado.fecha <= hasta)
        .all()
    }

    procesados = 0
    sin_turno = 0
    incompletas = 0
    feriados_cnt = 0

    for col in colaboradores:
        fecha = desde
        while fecha <= hasta:
            turnos_dia = turnos.get((col.idColaborador, fecha), [])
            turno = next((t for t in turnos_dia if t.esCambioAprobado), turnos_dia[0] if turnos_dia else None)
            marc = marcaciones.get((col.idColaborador, fecha))
            sols = solicitudes.get(col.idColaborador, [])
            vac = next((s for s in sols if s.tipoNovedad == "Vacaciones" and _cubre(s, fecha)), None)
            perm = next((s for s in sols if s.tipoNovedad == "Permiso" and _cubre(s, fecha)), None)
            he_list = [s for s in sols if s.tipoNovedad == "HoraExtra" and _cubre(s, fecha)]
            aprobadas = round(sum(s.horas for s in he_list), 2)
            tiene_marc = marc is not None and (marc.horaEntradaReal is not None or marc.horaSalidaReal is not None)
            marc_incompleta = bool(
                tiene_marc and (marc.esIncompleta or marc.horaEntradaReal is None or marc.horaSalidaReal is None)
            )

            estado = "Presente"
            minutos_atraso = 0

            if vac:
                estado = "Vacaciones"
            elif perm:
                estado = "Permiso"
            elif turno is None:
                if tiene_marc:
                    if marc_incompleta:
                        estado = "Incompleta"
                        incompletas += 1
                    else:
                        estado = "SinTurno"
                        sin_turno += 1
                elif fecha in feriados:
                    estado = "Feriado"
                    feriados_cnt += 1
                else:
                    estado = "SinTurno"
                    sin_turno += 1
            else:
                if not tiene_marc:
                    if fecha in feriados:
                        estado = "Feriado"
                        feriados_cnt += 1
                    else:
                        estado = "Ausente"
                elif marc_incompleta:
                    estado = "Incompleta"
                    incompletas += 1
                else:
                    diff = _minutos_diff(marc.horaEntradaReal, turno.horaEntrada)
                    if diff > tolerancia:
                        estado = "Atraso"
                        minutos_atraso = diff
                    else:
                        estado = "Presente"

            horas_marcadas = 0.0
            if marc is not None and marc.horaEntradaReal is not None and marc.horaSalidaReal is not None:
                entrada_dt = datetime.combine(fecha, marc.horaEntradaReal)
                salida_dt = datetime.combine(fecha, marc.horaSalidaReal)
                if salida_dt <= entrada_dt:
                    salida_dt += timedelta(days=1)
                if turno is not None:
                    cruza = bool(turno.cruzaMedianoche or (turno.horaSalida <= turno.horaEntrada))
                    fin_turno = datetime.combine(
                        fecha + timedelta(days=1) if cruza else fecha,
                        turno.horaSalida,
                    )
                    if salida_dt > fin_turno:
                        horas_marcadas = (salida_dt - fin_turno).total_seconds() / 3600
                else:
                    horas_marcadas = (salida_dt - entrada_dt).total_seconds() / 3600

            horas_extra = (
                round(min(aprobadas, horas_marcadas), 2)
                if aprobadas > 0 and horas_marcadas > 0
                else 0.0
            )

            reg = evaluaciones.get((col.idColaborador, fecha))
            if reg is None:
                reg = RegistroAsistenciaEvaluada(
                    idColaborador=col.idColaborador,
                    fecha=fecha,
                    estadoAsistencia=estado,
                    minutosAtraso=minutos_atraso,
                    horasExtrasAprobadas=horas_extra,
                )
                db.add(reg)
                evaluaciones[(col.idColaborador, fecha)] = reg
            else:
                reg.estadoAsistencia = estado
                reg.minutosAtraso = minutos_atraso
                reg.horasExtrasAprobadas = horas_extra
            procesados += 1
            fecha += timedelta(days=1)

    if commit:
        db.commit()
    return {
        "procesados": procesados,
        "sinTurno": sin_turno,
        "incompletas": incompletas,
        "feriados": feriados_cnt,
    }