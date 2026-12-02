# backend/servicios/importador_excel.py
import io
import re
import unicodedata
from datetime import date, datetime, time, timedelta

import openpyxl
import pandas as pd

ALIAS = {
    "id": ["id del empleado", "id de empleado", "id empleado", "identificacion", "cedula", "codigo", "id"],
    "nombre": ["nombre completo", "nombres", "nombre", "empleado"],
    "fecha_hora": ["fecha y hora", "fecha/hora", "fecha hora", "hora de marcacion", "tiempo"],
    "tipo": ["tipo de marcacion", "estado de marcacion", "evento", "tipo"],
    "inicio": ["fecha y hora de inicio", "fecha de inicio", "hora de inicio", "hora inicio",
               "fecha inicio", "inicio", "desde"],
    "fin": ["fecha y hora de fin", "fecha de fin", "hora de fin", "hora fin", "fecha fin",
            "salida", "hasta", "fin"],
    "motivo": ["motivo", "razon", "descripcion", "observacion"],
    "codigo_pago": ["codigo de pago", "codigo pago", "pago"],
    "estado": ["estado de aprobacion", "aprobacion", "estado"],
    "fecha": ["fecha"],
    "hora": ["hora"],
}

# Orden en que se asignan columnas (lo más específico primero)
SPECS = {
    "Marcaciones": ["id", "fecha_hora", "tipo", "fecha", "hora", "nombre"],
    "Permiso": ["id", "inicio", "fin", "codigo_pago", "motivo", "estado", "fecha", "nombre"],
    "HoraExtra": ["id", "inicio", "fin", "codigo_pago", "motivo", "estado", "fecha", "nombre"],
}


def _norm(t):
    if t is None:
        return ""
    t = unicodedata.normalize("NFD", str(t)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"\s+", " ", t).strip()


def _cumple(tipo, m):
    if tipo == "Marcaciones":
        return "id" in m and ("fecha_hora" in m or ("fecha" in m and "hora" in m))
    return "id" in m and "inicio" in m and "fin" in m


def _mapear(cabecera, orden):
    norm = [_norm(c) for c in cabecera]
    usados, res = set(), {}
    for campo in orden:
        for alias in ALIAS[campo]:
            hallado = None
            for i, h in enumerate(norm):
                if i in usados or not h:
                    continue
                if h == alias or (len(alias) > 4 and alias in h):
                    hallado = i
                    break
            if hallado is not None:
                res[campo] = hallado
                usados.add(hallado)
                break
    return res


def _buscar_cabecera(filas, orden):
    mejor = (0, None, {})
    for idx, f in enumerate(filas[:25]):
        m = _mapear(f, orden)
        if len(m) > mejor[0]:
            mejor = (len(m), idx, m)
    return mejor


def _detectar_tipo(filas):
    titulo = ""
    for f in filas[:2]:
        for c in f:
            if c not in (None, ""):
                titulo = _norm(c)
                break
        if titulo:
            break
    if "marcacion" in titulo:
        pref = "Marcaciones"
    elif "hora extra" in titulo or "horas extra" in titulo:
        pref = "HoraExtra"
    elif "permiso" in titulo:
        pref = "Permiso"
    else:
        pref = None
    candidatos = [pref] if pref else list(SPECS)
    mejor = None
    for t in candidatos:
        n, idx, m = _buscar_cabecera(filas, SPECS[t])
        if _cumple(t, m) and (mejor is None or n > mejor[0]):
            mejor = (n, t, idx, m)
    return mejor  # (n, tipo, idx_cabecera, mapa) o None


def _id(v):
    if v is None:
        return ""
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return str(v).strip()


def _hora(v):
    if v is None or v == "":
        return None
    if isinstance(v, datetime):
        return v.time()
    if isinstance(v, time):
        return v
    r = pd.to_datetime(str(v).strip(), errors="coerce")
    return None if pd.isna(r) else r.time()


def _dt(v, base=None):
    if v is None or v == "":
        return None
    if isinstance(v, datetime):
        return v
    if isinstance(v, date):
        return datetime.combine(v, time())
    if isinstance(v, time):
        return datetime.combine(base, v) if base else None
    s = str(v).strip()
    # Formato ISO (2026-11-04): el primer número es el año, no se invierte día y mes
    iso = bool(re.match(r"^\d{4}[-/]\d{1,2}[-/]\d{1,2}", s))
    r = pd.to_datetime(s, dayfirst=not iso, errors="coerce")
    return None if pd.isna(r) else r.to_pydatetime()

def _tipo_marca(v):
    t = _norm(v)
    if t in ("e", "in", "check in", "checkin") or t.startswith("ent"):
        return "E"
    if t in ("s", "out", "check out", "checkout") or t.startswith("sal"):
        return "S"
    return None


def analizar(contenido: bytes) -> dict:
    try:
        wb = openpyxl.load_workbook(io.BytesIO(contenido), read_only=True, data_only=True)
    except Exception:
        raise ValueError("No se pudo leer el archivo. Verifique que sea un .xlsx válido.")

    tipo_final, columnas, registros, errores, hojas = None, {}, [], [], []
    for ws in wb.worksheets:
        filas = [list(r) for r in ws.iter_rows(values_only=True)]
        det = _detectar_tipo(filas)
        if not det:
            errores.append({"hoja": ws.title, "fila": None,
                            "mensaje": "No se reconocieron los encabezados de esta hoja."})
            continue
        _, tipo, idx_cab, m = det
        if tipo_final and tipo != tipo_final:
            errores.append({"hoja": ws.title, "fila": None,
                            "mensaje": f"Hoja de tipo distinto ({tipo}); se omitió."})
            continue
        tipo_final = tipo
        cab = filas[idx_cab]
        columnas = {c: str(cab[i]) for c, i in m.items()}
        hojas.append(ws.title)

        for n, f in enumerate(filas[idx_cab + 1:], start=idx_cab + 2):
            if not any(c not in (None, "") for c in f):
                continue

            def get(campo, f=f):
                i = m.get(campo)
                return f[i] if i is not None and i < len(f) else None

            ident = _id(get("id"))
            if not ident:
                errores.append({"hoja": ws.title, "fila": n, "mensaje": "Falta el ID del empleado."})
                continue

            if tipo == "Marcaciones":
                if "fecha_hora" in m:
                    dt = _dt(get("fecha_hora"))
                else:
                    d = _dt(get("fecha"))
                    h = _hora(get("hora"))
                    dt = datetime.combine(d.date(), h) if d and h else None
                if not dt:
                    errores.append({"hoja": ws.title, "fila": n, "mensaje": "Fecha u hora inválida."})
                    continue
                registros.append({"fila": n, "id": ident, "nombre": str(get("nombre") or "").strip(),
                                  "dt": dt, "tipo": _tipo_marca(get("tipo"))})
            else:
                base_d = _dt(get("fecha"))
                base = base_d.date() if base_d else None
                registros.append({"fila": n, "id": ident, "nombre": str(get("nombre") or "").strip(),
                                  "inicio": _dt(get("inicio"), base), "fin": _dt(get("fin"), base),
                                  "motivo": str(get("motivo") or "").strip(),
                                  "codigo_pago": str(get("codigo_pago") or "").strip(),
                                  "estado": get("estado")})

    if not tipo_final:
        raise ValueError("No se reconoció el tipo de reporte (Marcaciones, Permiso u Hora Extra).")
    return {"tipo": tipo_final, "hojas": hojas, "columnas": columnas,
            "registros": registros, "errores": errores}


def armar_jornadas(eventos):
    """Convierte marcaciones sueltas en jornadas. La salida de un turno nocturno
    se asigna a la fecha de la entrada."""
    por_emp = {}
    for e in eventos:
        por_emp.setdefault(e["id"], []).append(e)

    jornadas = []
    for emp, evs in por_emp.items():
        evs.sort(key=lambda x: x["dt"])
        abierta, previo = None, None
        for e in evs:
            t = e["tipo"] or ("S" if abierta else "E")
            # doble marcación en menos de 2 minutos: se ignora
            if previo and previo[0] == t and (e["dt"] - previo[1]) < timedelta(minutes=2):
                continue
            previo = (t, e["dt"])
            if t == "E":
                if abierta:
                    abierta["incompleta"] = True
                    jornadas.append(abierta)
                abierta = {"id": emp, "nombre": e["nombre"], "fecha": e["dt"].date(),
                           "entrada": e["dt"], "salida": None, "incompleta": False}
            else:
                if abierta and (e["dt"] - abierta["entrada"]) <= timedelta(hours=16):
                    abierta["salida"] = e["dt"]
                    jornadas.append(abierta)
                    abierta = None
                else:
                    if abierta:
                        abierta["incompleta"] = True
                        jornadas.append(abierta)
                        abierta = None
                    jornadas.append({"id": emp, "nombre": e["nombre"], "fecha": e["dt"].date(),
                                     "entrada": None, "salida": e["dt"], "incompleta": True})
        if abierta:
            abierta["incompleta"] = True
            jornadas.append(abierta)

    # una sola jornada por empleado y fecha (restricción única de la tabla)
    unicas = {}
    for j in jornadas:
        k = (j["id"], j["fecha"])
        if k not in unicas or (unicas[k]["incompleta"] and not j["incompleta"]):
            unicas[k] = j
    return list(unicas.values())


def armar_solicitudes(registros, tipo):
    out, errores, vistos = [], [], set()
    for r in registros:
        if not r["inicio"] or not r["fin"]:
            errores.append({"fila": r["fila"], "mensaje": "Fecha de inicio o fin inválida."})
            continue
        if r["fin"] < r["inicio"]:
            errores.append({"fila": r["fila"], "mensaje": "La fecha de fin es anterior al inicio."})
            continue
        est = _norm(r["estado"])
        if "rechaz" in est or "no aprob" in est:
            errores.append({"fila": r["fila"], "mensaje": "Solicitud rechazada: no se importa."})
            continue
        estado = "Aprobado" if est.startswith("aprob") or est in ("approved", "si") else "Pendiente"
        horas = round((r["fin"] - r["inicio"]).total_seconds() / 3600, 2)
        if horas > 12:
            errores.append({"fila": r["fila"], "mensaje": f"Duración de {horas} h es inusual; revise las fechas."})
        item = {"fila": r["fila"], "id": r["id"], "nombre": r["nombre"],
                "tipoNovedad": "Permiso" if tipo == "Permiso" else "HoraExtra",
                "fechaInicio": r["inicio"].date(), "fechaFin": r["fin"].date(),
                "horas": horas, "estado": estado,
                "motivo": r["motivo"], "codigo_pago": r["codigo_pago"]}
        k = (item["id"], item["tipoNovedad"], item["fechaInicio"], item["fechaFin"], horas)
        if k in vistos:
            errores.append({"fila": r["fila"], "mensaje": "Fila repetida dentro del archivo."})
            
            continue
        
        vistos.add(k)
        out.append(item)
    return out, errores