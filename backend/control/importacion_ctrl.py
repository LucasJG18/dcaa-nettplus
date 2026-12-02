# backend/control/importacion_ctrl.py
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from base_datos import obtener_db
from entidad.tablas import CargaArchivo, Colaborador, Marcacion, SolicitudNovedad
from seguridad import exigir_rol
from servicios.importador_excel import analizar, armar_jornadas, armar_solicitudes

router = APIRouter(prefix="/api/v1/imports", tags=["Importaciones"])
MAX_BYTES = 5 * 1024 * 1024


async def _leer(archivo: UploadFile):
    nombre = archivo.filename or ""
    if not nombre.lower().endswith(".xlsx"):
        raise HTTPException(400, "Solo se aceptan archivos .xlsx")
    contenido = await archivo.read()
    if not contenido:
        raise HTTPException(400, "El archivo está vacío")
    if len(contenido) > MAX_BYTES:
        raise HTTPException(413, "El archivo supera 5 MB")
    return nombre, contenido


def _evaluar(contenido: bytes, db: Session):
    try:
        res = analizar(contenido)
    except ValueError as e:
        raise HTTPException(422, str(e))

    tipo, errores = res["tipo"], list(res["errores"])
    if tipo == "Marcaciones":
        items = armar_jornadas(res["registros"])
    else:
        items, errs = armar_solicitudes(res["registros"], tipo)
        errores += errs

    ids = {i["id"] for i in items}
    colabs = {}
    if ids:
        colabs = {c.cedula: c for c in db.query(Colaborador).filter(Colaborador.cedula.in_(ids)).all()}

    for it in items:
        c = colabs.get(it["id"])
        it["existe"] = False
        if not c:
            continue
        if tipo == "Marcaciones":
            q = db.query(Marcacion.idMarcacion).filter_by(idColaborador=c.idColaborador, fechaJornada=it["fecha"])
        else:
            q = db.query(SolicitudNovedad.idSolicitud).filter_by(
                idColaborador=c.idColaborador, tipoNovedad=it["tipoNovedad"],
                fechaInicio=it["fechaInicio"], fechaFin=it["fechaFin"], horas=it["horas"])
        it["existe"] = q.first() is not None

    desconocidos = sorted(ids - set(colabs))
    return res, items, errores, colabs, desconocidos


def _resumen(tipo, items, errores, desconocidos):
    r = {"tipo": tipo, "total": len(items),
         "nuevos": sum(1 for i in items if not i["existe"]),
         "ya_existentes": sum(1 for i in items if i["existe"]),
         "ids_desconocidos": len(desconocidos), "errores": len(errores)}
    if tipo == "Marcaciones":
        r["incompletas"] = sum(1 for i in items if i["incompleta"])
        r["nota"] = "Las marcaciones ya existentes se actualizan, no se duplican."
    else:
        r["pendientes"] = sum(1 for i in items if i["estado"] == "Pendiente")
        r["nota"] = "Las solicitudes ya existentes se omiten. Solo las Aprobadas cuentan para nómina."
    return r


def _hhmm(dt):
    return dt.strftime("%H:%M") if dt else None


@router.post("/preview")
async def vista_previa(archivo: UploadFile = File(...),
                       usuario=Depends(exigir_rol("RRHH")),
                       db: Session = Depends(obtener_db)):
    nombre, contenido = await _leer(archivo)
    res, items, errores, _, desconocidos = _evaluar(contenido, db)
    tipo = res["tipo"]
    muestra = []
    for it in items[:15]:
        if tipo == "Marcaciones":
            muestra.append({"id": it["id"], "fecha": str(it["fecha"]), "entrada": _hhmm(it["entrada"]),
                            "salida": _hhmm(it["salida"]), "incompleta": it["incompleta"],
                            "accion": "Actualizar" if it["existe"] else "Nueva"})
        else:
            muestra.append({"id": it["id"], "tipo": it["tipoNovedad"], "inicio": str(it["fechaInicio"]),
                            "fin": str(it["fechaFin"]), "horas": it["horas"], "estado": it["estado"],
                            "motivo": it["motivo"], "accion": "Omitir (ya existe)" if it["existe"] else "Nueva"})
    return {"archivo": nombre, "hojas": res["hojas"],
            "columnas_detectadas": res["columnas"],
            "resumen": _resumen(tipo, items, errores, desconocidos),
            "ids_desconocidos": desconocidos[:50],
            "errores": errores[:100], "muestra": muestra}


@router.post("/confirm")
async def confirmar(archivo: UploadFile = File(...),
                    usuario=Depends(exigir_rol("RRHH")),
                    db: Session = Depends(obtener_db)):
    nombre, contenido = await _leer(archivo)
    res, items, errores, colabs, desconocidos = _evaluar(contenido, db)
    tipo = res["tipo"]
    resumen = _resumen(tipo, items, errores, desconocidos)

    # IDs nuevos: se crean como PendienteAlta para que RR. HH. los revise
    for ident in desconocidos:
        nombre_c = next((i["nombre"] for i in items if i["id"] == ident and i["nombre"]), "")
        c = Colaborador(cedula=ident[:20],
                        nombresCompletos=(nombre_c or f"Pendiente de alta ({ident})")[:150],
                        estadoRegistro="PendienteAlta")
        db.add(c)
        db.flush()
        colabs[ident] = c

    procesados = 0
    for it in items:
        c = colabs[it["id"]]
        if tipo == "Marcaciones":
            m = db.query(Marcacion).filter_by(idColaborador=c.idColaborador, fechaJornada=it["fecha"]).first()
            if not m:
                m = Marcacion(idColaborador=c.idColaborador, fechaJornada=it["fecha"])
                db.add(m)
            if it["entrada"]:
                m.horaEntradaReal = it["entrada"].time()
            if it["salida"]:
                m.horaSalidaReal = it["salida"].time()
            m.esIncompleta = m.horaEntradaReal is None or m.horaSalidaReal is None
            procesados += 1
        elif not it["existe"]:
            db.add(SolicitudNovedad(idColaborador=c.idColaborador, tipoNovedad=it["tipoNovedad"],
                                    fechaInicio=it["fechaInicio"], fechaFin=it["fechaFin"],
                                    horas=it["horas"], estadoAprobacion=it["estado"]))
            procesados += 1

    carga = CargaArchivo(tipoReporte=tipo, nombreArchivo=nombre[:200], registrosProcesados=procesados,
                         estadoCarga="Exitoso" if not errores else "Con observaciones")
    db.add(carga)
    db.commit()
    return {"idCarga": carga.idCarga, "estado": carga.estadoCarga, "procesados": procesados,
            "resumen": resumen, "errores": errores[:100]}


@router.get("")
def historial(usuario=Depends(exigir_rol("RRHH", "Contabilidad")), db: Session = Depends(obtener_db)):
    cargas = db.query(CargaArchivo).order_by(CargaArchivo.idCarga.desc()).limit(50).all()
    return [{"idCarga": c.idCarga, "tipoReporte": c.tipoReporte, "nombreArchivo": c.nombreArchivo,
             "fechaHoraCarga": c.fechaHoraCarga.isoformat(), "registrosProcesados": c.registrosProcesados,
             "estadoCarga": c.estadoCarga} for c in cargas]