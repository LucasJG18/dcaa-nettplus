from datetime import datetime
from zoneinfo import ZoneInfo
from sqlalchemy import (
    Boolean, Column, Date, DateTime, Float, ForeignKey, Integer, String, Text, Time, UniqueConstraint
)
from base_datos import Base


def ahora_ec():
    return datetime.now(ZoneInfo("America/Guayaquil")).replace(tzinfo=None)


class Usuario(Base):
    __tablename__ = "usuarios"
    idUsuario = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, nullable=False, index=True)
    passwordHash = Column(String(255), nullable=False)
    rol = Column(String(30), nullable=False)  # RRHH | Contabilidad | DO
    estadoCuenta = Column(String(20), default="Activo", nullable=False)
    intentosFallidos = Column(Integer, default=0, nullable=False)
    bloqueadoHasta = Column(DateTime, nullable=True)

class Sesion(Base):
    __tablename__ = "sesiones"
    idSesion = Column(String(64), primary_key=True)
    idUsuario = Column(Integer, ForeignKey("usuarios.idUsuario"), nullable=False)
    fechaInicio = Column(DateTime, default=ahora_ec, nullable=False)
    ultimaActividad = Column(DateTime, default=ahora_ec, nullable=False)
    activa = Column(Boolean, default=True, nullable=False)

class Area(Base):
    __tablename__ = "areas"
    idArea = Column(Integer, primary_key=True, index=True)
    nombreArea = Column(String(100), unique=True, nullable=False)
    activa = Column(Boolean, default=True, nullable=False)

class Colaborador(Base):
    __tablename__ = "colaboradores"
    idColaborador = Column(Integer, primary_key=True, index=True)
    idArea = Column(Integer, ForeignKey("areas.idArea"), nullable=True)
    idZBioTime = Column(String(50), nullable=True, index=True)
    cedula = Column(String(20), unique=True, nullable=False, index=True)
    nombresCompletos = Column(String(150), nullable=False)
    estadoRegistro = Column(String(20), default="Activo", nullable=False)  # Activo | PendienteAlta | Inactivo
    fechaIngreso = Column(Date, nullable=True)
    fechaSalida = Column(Date, nullable=True)

class CargaArchivo(Base):
    __tablename__ = "cargas_archivo"
    idCarga = Column(Integer, primary_key=True, index=True)
    tipoReporte = Column(String(50), nullable=False)
    nombreArchivo = Column(String(200), nullable=False)
    fechaHoraCarga = Column(DateTime, default=ahora_ec, nullable=False)
    registrosProcesados = Column(Integer, default=0, nullable=False)
    estadoCarga = Column(String(30), default="Exitoso", nullable=False)

class TurnoAsignado(Base):
    __tablename__ = "turnos_asignados"
    idTurnoAsignado = Column(Integer, primary_key=True, index=True)
    idColaborador = Column(Integer, ForeignKey("colaboradores.idColaborador"), nullable=False)
    fecha = Column(Date, nullable=False, index=True)
    codigoTurno = Column(String(30), nullable=False)
    horaEntrada = Column(Time, nullable=False)
    horaSalida = Column(Time, nullable=False)
    cruzaMedianoche = Column(Boolean, default=False, nullable=False)
    esCambioAprobado = Column(Boolean, default=False, nullable=False)
    __table_args__ = (UniqueConstraint("idColaborador", "fecha", name="uq_turno_colab_fecha"),)

class Marcacion(Base):
    __tablename__ = "marcaciones"
    idMarcacion = Column(Integer, primary_key=True, index=True)
    idColaborador = Column(Integer, ForeignKey("colaboradores.idColaborador"), nullable=False)
    fechaJornada = Column(Date, nullable=False, index=True)
    horaEntradaReal = Column(Time, nullable=True)
    horaSalidaReal = Column(Time, nullable=True)
    esIncompleta = Column(Boolean, default=False, nullable=False)
    __table_args__ = (UniqueConstraint("idColaborador", "fechaJornada", name="uq_marcacion_colab_fecha"),)

class SolicitudNovedad(Base):
    __tablename__ = "solicitudes_novedades"
    idSolicitud = Column(Integer, primary_key=True, index=True)
    idColaborador = Column(Integer, ForeignKey("colaboradores.idColaborador"), nullable=False)
    tipoNovedad = Column(String(40), nullable=False)  # Permiso | Vacaciones | HoraExtra | CambioTurno
    fechaInicio = Column(Date, nullable=False)
    fechaFin = Column(Date, nullable=False)
    horas = Column(Float, default=0.0, nullable=False)
    estadoAprobacion = Column(String(20), nullable=False)  # Aprobado | Pendiente

class RegistroAsistenciaEvaluada(Base):
    __tablename__ = "registros_asistencia_evaluada"
    idEvaluacion = Column(Integer, primary_key=True, index=True)
    idColaborador = Column(Integer, ForeignKey("colaboradores.idColaborador"), nullable=False)
    fecha = Column(Date, nullable=False, index=True)
    estadoAsistencia = Column(String(30), nullable=False)  # Presente | Atraso | Ausente | Vacaciones | Permiso | SinTurno | Incompleta
    minutosAtraso = Column(Integer, default=0, nullable=False)
    horasExtrasAprobadas = Column(Float, default=0.0, nullable=False)
    __table_args__ = (UniqueConstraint("idColaborador", "fecha", name="uq_eval_colab_fecha"),)

class MovimientoPersonal(Base):
    __tablename__ = "movimientos_personal"
    idMovimiento = Column(Integer, primary_key=True, index=True)
    idColaborador = Column(Integer, ForeignKey("colaboradores.idColaborador"), nullable=False)
    tipoMovimiento = Column(String(15), nullable=False)  # Alta | Baja
    fechaEfectiva = Column(Date, nullable=False)
    observacion = Column(Text, nullable=True)

class ConfiguracionReglas(Base):
    __tablename__ = "configuracion_reglas"
    idConfig = Column(Integer, primary_key=True, index=True)
    toleranciaAtrasoMin = Column(Integer, default=5, nullable=False)
    reglaHorasExtras = Column(String(100), default="Solo solicitudes Aprobado", nullable=False)
    columnasPlantillaNomina = Column(Text, default="cedula,nombres,area,dias_trabajados,minutos_atraso,ausencias,horas_extras", nullable=False)

class Feriado(Base):
    __tablename__ = "feriados"
    idFeriado = Column(Integer, primary_key=True, index=True)
    fecha = Column(Date, unique=True, nullable=False, index=True)
    descripcion = Column(String(150), nullable=False)

class ConsolidadoHorasMensual(Base):
    __tablename__ = "consolidado_horas_mensual"
    idConsolidado = Column(Integer, primary_key=True, index=True)
    idColaborador = Column(Integer, ForeignKey("colaboradores.idColaborador"), nullable=False)
    periodo = Column(String(7), nullable=False, index=True)  # YYYY-MM
    horasSuplementarias = Column(Float, default=0.0, nullable=False)
    horasExtras = Column(Float, default=0.0, nullable=False)
    horasNocturnas = Column(Float, default=0.0, nullable=False)
    observacion = Column(Text, nullable=True)
    fechaCarga = Column(DateTime, default=ahora_ec, nullable=False)
    __table_args__ = (UniqueConstraint("idColaborador", "periodo", name="uq_consolidado_colab_periodo"),)
