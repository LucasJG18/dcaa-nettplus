# backend/control/do_ctrl.py
import csv
import io
import unicodedata
from datetime import date, datetime
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from openpyxl import load_workbook
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from base_datos import obtener_db
from entidad.tablas import (
    Area, Colaborador, ConfiguracionReglas, Feriado, MovimientoPersonal,
    RegistroAsistenciaEvaluada, Usuario,
)
from seguridad import exigir_rol, generar_hash

router = APIRouter(prefix="/api/v1/do", tags=["Desarrollo Organizacional"])


def _rango_corte(anio: int, mes: int):
    if mes == 1:
        inicio = date(anio - 1, 12, 21)
    else:
        inicio = date(anio, mes - 1, 21)
    fin = date(anio, mes, 20)
    return inicio, fin


def _retroceder_meses(anio: int, mes: int, n: int):
    total = anio * 12 + (mes - 1) - n
    return total // 12, (total % 12) + 1


def _metricas_corte(db: Session, inicio: date, fin: date, idArea: Optional[int] = None):
    q = db.query(RegistroAsistenciaEvaluada).filter(
        RegistroAsistenciaEvaluada.fecha >= inicio,
        RegistroAsistenciaEvaluada.fecha <= fin,
    )
    if idArea:
        q = q.join(Colaborador, Colaborador.idColaborador == RegistroAsistenciaEvaluada.idColaborador).filter(Colaborador.idArea == idArea)
    regs = q.all()

    total = len(regs)
    denom = total or 1
    ausentes = sum(1 for r in regs if r.estadoAsistencia == "Ausente")
    atrasos = sum(1 for r in regs if (r.minutosAtraso or 0) > 0 or r.estadoAsistencia == "Atraso")
    he_total = sum(r.horasExtrasAprobadas for r in regs)

    hc_q = db.query(func.count(Colaborador.idColaborador)).filter(Colaborador.estadoRegistro == "Activo")
    if idArea:
        hc_q = hc_q.filter(Colaborador.idArea == idArea)
    headcount = hc_q.scalar() or 0

    bajas_q = db.query(func.count(MovimientoPersonal.idMovimiento)).filter(
        MovimientoPersonal.tipoMovimiento == "Baja",
        MovimientoPersonal.fechaEfectiva >= inicio,
        MovimientoPersonal.fechaEfectiva <= fin,
    )
    if idArea:
        bajas_q = bajas_q.join(Colaborador, Colaborador.idColaborador == MovimientoPersonal.idColaborador).filter(Colaborador.idArea == idArea)
    bajas = bajas_q.scalar() or 0

    tasa_atrasos = round((atrasos / denom) * 100, 2) if total else 0.0
    tasa_ausentismo = round((ausentes / denom) * 100, 2) if total else 0.0
    rotacion = round((bajas / headcount) * 100, 2) if headcount else 0.0

    return {
        "total": total,
        "headcount": headcount,
        "tasaAtrasos": tasa_atrasos,
        "tasaAusentismo": tasa_ausentismo,
        "horasExtras": round(he_total, 2),
        "tasaRotacion": rotacion,
        "bajas": bajas,
    }


@router.get("/indicadores")
def indicadores(
    anio: int,
    mes: int,
    idArea: Optional[int] = None,
    desde: Optional[date] = None,
    hasta: Optional[date] = None,
    usuario=Depends(exigir_rol("DO")),
    db: Session = Depends(obtener_db),
):
    if (desde is None) != (hasta is None):
        raise HTTPException(400, "Debe proporcionar 'desde' y 'hasta' juntos.")
    if desde and hasta:
        if desde > hasta:
            raise HTTPException(400, "La fecha 'desde' no puede ser posterior a 'hasta'.")
        inicio, fin = desde, hasta
    else:
        inicio, fin = _rango_corte(anio, mes)

    actual = _metricas_corte(db, inicio, fin, idArea)

    q_area = (
        db.query(RegistroAsistenciaEvaluada, Area.nombreArea)
        .join(Colaborador, Colaborador.idColaborador == RegistroAsistenciaEvaluada.idColaborador)
        .outerjoin(Area, Area.idArea == Colaborador.idArea)
        .filter(
            RegistroAsistenciaEvaluada.fecha >= inicio,
            RegistroAsistenciaEvaluada.fecha <= fin,
        )
    )
    if idArea:
        q_area = q_area.filter(Colaborador.idArea == idArea)

    acum_area = {}
    for reg, nombre_area in q_area.all():
        clave = nombre_area or "Sin área"
        bucket = acum_area.setdefault(clave, {"total": 0, "atrasos": 0})
        bucket["total"] += 1
        if (reg.minutosAtraso or 0) > 0 or reg.estadoAsistencia == "Atraso":
            bucket["atrasos"] += 1

    atrasos_por_area = sorted(
        [
            {
                "area": area_nom,
                "tasaAtrasos": round((vals["atrasos"] / vals["total"]) * 100, 2) if vals["total"] else 0.0,
                "totalAtrasos": vals["atrasos"],
                "totalEvaluados": vals["total"],
            }
            for area_nom, vals in acum_area.items()
        ],
        key=lambda x: (-x["tasaAtrasos"], x["area"]),
    )

    historico = []
    for offset in range(5, -1, -1):
        a_c, m_c = _retroceder_meses(anio, mes, offset)
        ini_c, fin_c = _rango_corte(a_c, m_c)
        met = _metricas_corte(db, ini_c, fin_c, idArea)
        historico.append({
            "periodo": f"{a_c:04d}-{m_c:02d}",
            "tasaAtrasos": met["tasaAtrasos"],
            "ausentismo": met["tasaAusentismo"],
            "horasExtras": met["horasExtras"],
            "headcount": met["headcount"],
            "rotacion": met["tasaRotacion"],
        })

    areas_disp = [
        {"id": a.idArea, "nombre": a.nombreArea}
        for a in db.query(Area).filter(Area.activa.is_(True)).order_by(Area.nombreArea).all()
    ]

    return {
        "periodo": {"anio": anio, "mes": mes, "desde": str(inicio), "hasta": str(fin)},
        "headcountActivo": actual["headcount"],
        "tasaAtrasos": actual["tasaAtrasos"],
        "tasaAusentismo": actual["tasaAusentismo"],
        "horasExtrasTotales": actual["horasExtras"],
        "tasaRotacion": actual["tasaRotacion"],
        "bajasMes": actual["bajas"],
        "atrasosPorArea": atrasos_por_area,
        "historicoMensual": historico,
        "areasDisponibles": areas_disp,
    }


class MovimientoIn(BaseModel):
    cedula: str
    nombresCompletos: str
    idArea: Optional[int] = None
    tipoMovimiento: str
    fechaEfectiva: date
    observacion: Optional[str] = None


@router.get("/movimientos")
def listar_movimientos(usuario=Depends(exigir_rol("DO")), db: Session = Depends(obtener_db)):
    movs = (
        db.query(MovimientoPersonal, Colaborador, Area)
        .join(Colaborador, Colaborador.idColaborador == MovimientoPersonal.idColaborador)
        .outerjoin(Area, Area.idArea == Colaborador.idArea)
        .order_by(MovimientoPersonal.fechaEfectiva.desc(), MovimientoPersonal.idMovimiento.desc())
        .limit(300)
        .all()
    )
    return [
        {
            "id": m.idMovimiento,
            "idColaborador": m.idColaborador,
            "cedula": c.cedula,
            "nombresCompletos": c.nombresCompletos,
            "area": a.nombreArea if a else "Sin área",
            "tipo": m.tipoMovimiento,
            "fecha": str(m.fechaEfectiva),
            "observacion": m.observacion,
        }
        for m, c, a in movs
    ]


def _aplicar_movimiento(
    db: Session,
    cedula: str,
    nombres_completos: str,
    id_area: Optional[int],
    tipo_movimiento: str,
    fecha_efectiva: date,
    observacion: Optional[str],
):
    col = db.query(Colaborador).filter(Colaborador.cedula == cedula).first()
    if not col:
        if tipo_movimiento != "Alta":
            raise HTTPException(404, "Colaborador no existe; solo se puede dar Alta.")
        col = Colaborador(
            cedula=cedula,
            nombresCompletos=nombres_completos or f"Colaborador {cedula}",
            idArea=id_area,
            estadoRegistro="Activo",
            fechaIngreso=fecha_efectiva,
        )
        db.add(col)
        db.flush()
    else:
        if tipo_movimiento == "Alta":
            col.estadoRegistro = "Activo"
            col.fechaIngreso = fecha_efectiva
            if id_area:
                col.idArea = id_area
        else:
            col.estadoRegistro = "Inactivo"
            col.fechaSalida = fecha_efectiva

    db.add(MovimientoPersonal(
        idColaborador=col.idColaborador,
        tipoMovimiento=tipo_movimiento,
        fechaEfectiva=fecha_efectiva,
        observacion=observacion,
    ))
    return col


@router.post("/movimientos")
def crear_movimiento(data: MovimientoIn, usuario=Depends(exigir_rol("DO")), db: Session = Depends(obtener_db)):
    col = _aplicar_movimiento(
        db,
        cedula=data.cedula.strip(),
        nombres_completos=data.nombresCompletos.strip(),
        id_area=data.idArea,
        tipo_movimiento=data.tipoMovimiento,
        fecha_efectiva=data.fechaEfectiva,
        observacion=data.observacion,
    )
    db.commit()
    return {"ok": True, "idColaborador": col.idColaborador, "estado": col.estadoRegistro}


def _norm_col(txt) -> str:
    if txt is None:
        return ""
    s = unicodedata.normalize("NFD", str(txt)).encode("ascii", "ignore").decode().lower()
    return s.replace("_", " ").strip()


def _parse_fecha_mov(val) -> Optional[date]:
    if val is None or val == "":
        return None
    if isinstance(val, datetime):
        return val.date()
    if isinstance(val, date):
        return val
    s = str(val).strip()
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%Y/%m/%d"):
        try:
            return datetime.strptime(s[:10], fmt).date()
        except ValueError:
            continue
    return None


def _resolver_area_id(db: Session, nombre_area: str) -> Optional[int]:
    nombre = (nombre_area or "").strip()
    if not nombre:
        return None
    area = db.query(Area).filter(func.lower(Area.nombreArea) == nombre.lower()).first()
    if not area:
        area = Area(nombreArea=nombre)
        db.add(area)
        db.flush()
    return area.idArea


@router.post("/movimientos/import")
async def importar_movimientos(
    archivo: Optional[UploadFile] = File(None),
    file: Optional[UploadFile] = File(None),
    usuario=Depends(exigir_rol("DO")),
    db: Session = Depends(obtener_db),
):
    upload = archivo or file
    if not upload:
        raise HTTPException(400, "No se recibió ningún archivo.")

    nombre = (upload.filename or "").lower()
    contenido = await upload.read()

    filas_raw = []
    if nombre.endswith(".csv"):
        texto = contenido.decode("utf-8-sig", errors="replace")
        muestra = texto[:2048]
        delim = ";" if muestra.count(";") > muestra.count(",") else ","
        lector = csv.reader(io.StringIO(texto), delimiter=delim)
        filas_raw = [fila for fila in lector if any(str(c).strip() for c in fila)]
    elif nombre.endswith((".xlsx", ".xls")):
        try:
            wb = load_workbook(io.BytesIO(contenido), data_only=True)
            ws = wb.active
            for row in ws.iter_rows(values_only=True):
                if row and any(c is not None and str(c).strip() != "" for c in row):
                    filas_raw.append(list(row))
        except Exception as exc:
            raise HTTPException(400, f"No se pudo leer el archivo Excel: {exc}")
    else:
        raise HTTPException(400, "Formato no soportado. Use .xlsx, .xls o .csv.")

    if len(filas_raw) < 2:
        raise HTTPException(400, "El archivo no contiene encabezados y filas de datos.")

    headers = [_norm_col(h) for h in filas_raw[0]]
    idx = {}
    aliases = {
        "fecha": ("fecha", "fecha efectiva", "fechaefectiva"),
        "area": ("area", "departamento"),
        "tipo": ("tipo", "tipo movimiento", "tipomovimiento", "movimiento"),
        "motivo": ("motivo", "observacion", "detalle"),
        "cedula": ("cedula", "id", "identificacion", "dni"),
        "nombres": ("nombres", "nombres completos", "nombrescompletos", "colaborador", "nombre"),
    }
    for key, opts in aliases.items():
        for i, h in enumerate(headers):
            if h in opts:
                idx[key] = i
                break

    if "cedula" not in idx or "tipo" not in idx:
        raise HTTPException(
            400,
            "El archivo debe incluir al menos las columnas 'cedula' y 'tipo' (opcionales: fecha, area, motivo, nombres).",
        )

    procesados = 0
    errores = []
    for num_fila, row in enumerate(filas_raw[1:], start=2):
        def _val(k):
            pos = idx.get(k)
            if pos is None or pos >= len(row):
                return ""
            v = row[pos]
            if isinstance(v, float) and v.is_integer():
                return str(int(v))
            return str(v).strip() if v is not None else ""

        ced = _val("cedula")
        if not ced:
            errores.append({"fila": num_fila, "mensaje": "Cédula/ID vacía."})
            continue

        tipo_raw = _val("tipo").lower()
        tipo_norm = "Baja" if "baja" in tipo_raw else ("Alta" if "alta" in tipo_raw else "")
        if not tipo_norm:
            errores.append({"fila": num_fila, "mensaje": f"Tipo inválido '{_val('tipo')}'."})
            continue

        fecha_val = row[idx["fecha"]] if "fecha" in idx and idx["fecha"] < len(row) else None
        fecha_ef = _parse_fecha_mov(fecha_val) or date.today()
        area_id = _resolver_area_id(db, _val("area"))
        nom = _val("nombres") or f"Colaborador {ced}"
        mot = _val("motivo") or (tipo_norm == "Alta" and "Ingreso importado" or "Baja importada")

        try:
            _aplicar_movimiento(db, ced, nom, area_id, tipo_norm, fecha_ef, mot)
            procesados += 1
        except HTTPException as exc:
            errores.append({"fila": num_fila, "mensaje": exc.detail})

    try:
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(500, "No se pudo completar la importación.")
    return {"ok": True, "procesados": procesados, "errores": errores}


class UsuarioIn(BaseModel):
    username: str
    password: str
    rol: str


@router.get("/usuarios")
def listar_usuarios(usuario=Depends(exigir_rol("DO")), db: Session = Depends(obtener_db)):
    return [
        {"id": u.idUsuario, "username": u.username, "rol": u.rol, "estado": u.estadoCuenta}
        for u in db.query(Usuario).all()
    ]


@router.post("/usuarios")
def crear_usuario(data: UsuarioIn, usuario=Depends(exigir_rol("DO")), db: Session = Depends(obtener_db)):
    if db.query(Usuario).filter(Usuario.username == data.username).first():
        raise HTTPException(400, "Username ya existe.")
    db.add(Usuario(username=data.username, passwordHash=generar_hash(data.password), rol=data.rol))
    db.commit()
    return {"ok": True}


@router.put("/usuarios/{id_usuario}")
def actualizar_usuario(id_usuario: int, data: UsuarioIn, usuario=Depends(exigir_rol("DO")), db: Session = Depends(obtener_db)):
    u = db.query(Usuario).filter(Usuario.idUsuario == id_usuario).first()
    if not u:
        raise HTTPException(404, "Usuario no encontrado.")
    u.rol = data.rol
    if data.password:
        u.passwordHash = generar_hash(data.password)
    db.commit()
    return {"ok": True}


@router.get("/configuracion")
def obtener_config(usuario=Depends(exigir_rol("DO")), db: Session = Depends(obtener_db)):
    cfg = db.query(ConfiguracionReglas).first()
    return {
        "toleranciaAtrasoMin": cfg.toleranciaAtrasoMin if cfg else 5,
        "reglaHorasExtras": cfg.reglaHorasExtras if cfg else "",
        "columnasPlantillaNomina": cfg.columnasPlantillaNomina if cfg else "",
    }


class ConfigIn(BaseModel):
    toleranciaAtrasoMin: int
    reglaHorasExtras: str
    columnasPlantillaNomina: str


@router.put("/configuracion")
def actualizar_config(data: ConfigIn, usuario=Depends(exigir_rol("DO")), db: Session = Depends(obtener_db)):
    cfg = db.query(ConfiguracionReglas).first()
    if not cfg:
        cfg = ConfiguracionReglas()
        db.add(cfg)
    cfg.toleranciaAtrasoMin = data.toleranciaAtrasoMin
    cfg.reglaHorasExtras = data.reglaHorasExtras
    cfg.columnasPlantillaNomina = data.columnasPlantillaNomina
    db.commit()
    return {"ok": True}


class FeriadoIn(BaseModel):
    fecha: date
    descripcion: str


@router.get("/feriados")
def listar_feriados(usuario=Depends(exigir_rol("DO")), db: Session = Depends(obtener_db)):
    filas = db.query(Feriado).order_by(Feriado.fecha.asc()).all()
    return [{"fecha": str(f.fecha), "descripcion": f.descripcion} for f in filas]


@router.post("/feriados")
def crear_feriado(data: FeriadoIn, usuario=Depends(exigir_rol("DO")), db: Session = Depends(obtener_db)):
    desc = data.descripcion.strip()
    if not desc:
        raise HTTPException(400, "La descripción del feriado es obligatoria.")
    if db.query(Feriado).filter(Feriado.fecha == data.fecha).first():
        raise HTTPException(400, "Ya existe un feriado registrado para esa fecha.")
    db.add(Feriado(fecha=data.fecha, descripcion=desc))
    db.commit()
    return {"ok": True}


@router.delete("/feriados/{fecha_str}")
def eliminar_feriado(fecha_str: str, usuario=Depends(exigir_rol("DO")), db: Session = Depends(obtener_db)):
    try:
        fecha_obj = date.fromisoformat(fecha_str)
    except ValueError:
        raise HTTPException(400, "Formato de fecha inválido. Use YYYY-MM-DD.")
    fer = db.query(Feriado).filter(Feriado.fecha == fecha_obj).first()
    if not fer:
        raise HTTPException(404, "Feriado no encontrado.")
    db.delete(fer)
    db.commit()
    return {"ok": True}