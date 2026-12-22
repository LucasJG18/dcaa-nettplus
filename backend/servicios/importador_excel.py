# backend/servicios/importador_excel.py
import io
import re
import unicodedata
from datetime import date, datetime, time, timedelta

import openpyxl
import pandas as pd


def _norm(t):
    if t is None:
        return ""
    t = unicodedata.normalize("NFD", str(t)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"\s+", " ", t).strip()


def _id(v):
    if v is None:
        return ""
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return str(v).strip()


def normalizar_area(v):
    if v is None:
        return "Sin área"
    s = str(v).strip()
    if not s:
        return "Sin área"
    if re.fullmatch(r"[+-]?\d+(?:\.0+)?", s):
        return f"Departamento {int(float(s))}"
    return s


def _parse_dt(v):
    if v is None or v == "":
        return None
    if isinstance(v, datetime):
        return v
    if isinstance(v, date):
        return datetime.combine(v, time())
    s = str(v).strip()
    iso = bool(re.match(r"^\d{4}[-/]\d{1,2}[-/]\d{1,2}", s))
    r = pd.to_datetime(s, dayfirst=not iso, errors="coerce")
    return None if pd.isna(r) else r.to_pydatetime()


def _parse_time(v):
    if v is None or v == "":
        return None
    if isinstance(v, datetime):
        return v.time()
    if isinstance(v, time):
        return v
    s = str(v).strip()
    m = re.match(r"^(\d{1,2}):(\d{2})(?::(\d{2}))?$", s)
    if m:
        return time(int(m.group(1)), int(m.group(2)), int(m.group(3) or 0))
    dt = _parse_dt(s)
    return dt.time() if dt else None


def _parse_timedelta_horas(v):
    if v is None or v == "":
        return 0.0
    if isinstance(v, timedelta):
        return round(v.total_seconds() / 3600, 2)
    s = str(v).strip().lower()
    dias = 0
    m_d = re.match(r"(\d+)\s*day[s]?,\s*(.+)", s)
    if m_d:
        dias = int(m_d.group(1))
        s = m_d.group(2).strip()
    partes = s.split(":")
    try:
        h = int(partes[0])
        m = int(partes[1]) if len(partes) > 1 else 0
        seg = int(float(partes[2])) if len(partes) > 2 else 0
        return round(dias * 24 + h + m / 60 + seg / 3600, 2)
    except Exception:
        return 0.0


def _tipo_marca(v):
    t = _norm(v)
    if t in ("e", "in", "entrada", "check in") or t.startswith("ent"):
        return "E"
    if t in ("s", "out", "salida", "check out") or t.startswith("sal"):
        return "S"
    return None


def _parse_bool(v) -> bool:
    if isinstance(v, bool):
        return v
    if isinstance(v, (int, float)):
        return v == 1
    return _norm(v) in ("si", "true", "1", "yes", "s", "y")


_MESES_ES = {
    "enero": 1, "febrero": 2, "marzo": 3, "abril": 4,
    "mayo": 5, "junio": 6, "julio": 7, "agosto": 8,
    "septiembre": 9, "setiembre": 9, "octubre": 10,
    "noviembre": 11, "diciembre": 12,
}


def _extraer_periodo(texto):
    t = _norm(texto)
    if not t:
        return None
    m_iso = re.search(r"\b(20\d{2})[-/](\d{1,2})\b", t)
    if m_iso:
        anio, mes = int(m_iso.group(1)), int(m_iso.group(2))
        if 1 <= mes <= 12:
            return f"{anio:04d}-{mes:02d}"
    for nombre_mes, num_mes in _MESES_ES.items():
        m = re.search(rf"\b{nombre_mes}\b[\s\-de/]*(20\d{{2}})\b", t)
        if m:
            return f"{int(m.group(1)):04d}-{num_mes:02d}"
    return None


def _detectar_tipo_hoja(filas):
    titulo = ""
    for f in filas[:3]:
        for c in f:
            if c not in (None, ""):
                titulo += " " + _norm(c)
    titulo = titulo.strip()

    if "consolidado" in titulo and ("hora" in titulo or "suplementaria" in titulo):
        return "ConsolidadoHoras"
    if "marcacion" in titulo:
        return "Marcaciones"
    if "hora extra" in titulo or "horas extra" in titulo or "hora suplementaria" in titulo:
        return "HoraExtra"
    if "vacacion" in titulo:
        return "Vacaciones"
    if "permiso" in titulo:
        return "Permiso"
    if "turno" in titulo or "horario" in titulo or "cronograma" in titulo:
        return "Turnos"

    for idx, f in enumerate(filas[:10]):
        joined = " ".join(_norm(c) for c in f)
        if "id del empleado" in joined and "fecha" in joined:
            if "horaentrada" in joined or "hora entrada" in joined:
                if "horasalida" in joined or "hora salida" in joined:
                    return "Turnos"
        if "id del empleado" in joined and "fecha" in joined and "hora" in joined:
            if "tipo de marcacion" in joined:
                return "Marcaciones"
            if "codigo de pago" in joined:
                if "hora de inicio" in joined or "hora de salida" in joined:
                    return "HoraExtra"
                if "motivo de aprobacion" in joined:
                    return "Permiso"
    return None


def _parse_metadata(cadena):
    s = str(cadena or "")
    out = {}
    for key, pat in [
        ("id", r"Id del Empleado:\s*([^,]+)"),
        ("nombre", r"Nombres:\s*([^,]+)"),
        ("area", r"(?:^|,)\s*Departamento:\s*([^,]+)"),
    ]:
        m = re.search(pat, s, re.I)
        if m:
            value = m.group(1).strip()
            out[key] = normalizar_area(value) if key == "area" else value
    return out


def _parse_marcaciones(filas):
    meta, header_idx = {}, None
    if len(filas) >= 3:
        fila2 = " ".join(str(x) for x in filas[1] if x is not None)
        if "id del empleado:" in _norm(fila2):
            meta = _parse_metadata(fila2)
            header_idx = 2
    if header_idx is None:
        for i, f in enumerate(filas[:6]):
            j = " ".join(_norm(c) for c in f)
            if "tipo de marcacion" in j and "fecha" in j and "hora" in j:
                header_idx = i
                break
    if header_idx is None:
        return [], [], {}

    cab = [_norm(c) for c in filas[header_idx]]

    def col(*aliases):
        for a in aliases:
            for i, h in enumerate(cab):
                if h == a or (len(a) > 3 and a in h):
                    return i
        return None

    c_id = col("id del empleado", "id empleado", "cedula", "id")
    c_nom = col("nombres", "nombre")
    c_area = col("departamento")
    c_fecha = col("fecha")
    c_hora = col("hora")
    c_tipo = col("tipo de marcacion", "tipo de marca")

    registros, errores = [], []
    for n, f in enumerate(filas[header_idx + 1:], start=header_idx + 2):
        if not any(x not in (None, "") for x in f):
            continue

        def get(idx):
            return f[idx] if idx is not None and idx < len(f) else None

        ident = _id(get(c_id)) if c_id is not None else meta.get("id", "")
        nombre = str(get(c_nom) or meta.get("nombre") or "").strip()
        area = normalizar_area(get(c_area) or meta.get("area"))

        fecha = _parse_dt(get(c_fecha))
        hora = _parse_time(get(c_hora))
        tipo = _tipo_marca(get(c_tipo))

        if not ident:
            errores.append({"fila": n, "mensaje": "Sin ID de empleado."})
            continue
        if not fecha or not hora:
            errores.append({"fila": n, "mensaje": "Fecha u hora inválida."})
            continue
        dt = datetime.combine(fecha.date(), hora)
        registros.append({"fila": n, "id": ident, "nombre": nombre, "area": area, "dt": dt, "tipo": tipo})
    return registros, errores, meta


def _parse_solicitudes(filas, tipo_reporte):
    header_idx = None
    for i, f in enumerate(filas[:6]):
        j = " ".join(_norm(c) for c in f)
        if "id del empleado" in j and "estado de aprobacion" in j:
            header_idx = i
            break
    if header_idx is None:
        return [], []

    cab = [_norm(c) for c in filas[header_idx]]

    def col(*aliases):
        for a in aliases:
            for i, h in enumerate(cab):
                if h == a or (len(a) > 3 and a in h):
                    return i
        return None

    c_id = col("id del empleado")
    c_nom = col("nombres")
    c_ini = col("hora de inicio he", "hora entrada", "fecha y hora de inicio")
    c_fin = col("hora de salida he", "hora salida", "fecha y hora de fin")
    c_cod = col("codigo de pago")
    c_raz = col("razon de la solicitud", "motivo de aprobacion")
    c_est = col("estado de aprobacion")

    out, errores = [], []
    for n, f in enumerate(filas[header_idx + 1:], start=header_idx + 2):
        if not any(x not in (None, "") for x in f):
            continue

        def get(idx):
            return f[idx] if idx is not None and idx < len(f) else None

        ident = _id(get(c_id))
        if not ident:
            errores.append({"fila": n, "mensaje": "Falta ID del empleado."})
            continue
        ini = _parse_dt(get(c_ini))
        fin = _parse_dt(get(c_fin))
        if not ini or not fin:
            errores.append({"fila": n, "mensaje": "Fecha inicio/fin inválida."})
            continue
        if fin < ini:
            errores.append({"fila": n, "mensaje": "Fin anterior al inicio."})
            continue

        est_norm = _norm(get(c_est))
        if "rechaz" in est_norm or "revoc" in est_norm:
            continue
        estado = "Aprobado" if est_norm.startswith("aprob") else "Pendiente"

        codigo = str(get(c_cod) or "").strip()
        horas = round((fin - ini).total_seconds() / 3600, 2)

        if tipo_reporte == "HoraExtra":
            tipo_novedad = "HoraExtra"
        elif tipo_reporte == "Vacaciones" or "vacacion" in _norm(codigo):
            tipo_novedad = "Vacaciones"
        else:
            tipo_novedad = "Permiso"

        out.append({
            "fila": n,
            "id": ident,
            "nombre": str(get(c_nom) or "").strip(),
            "tipoNovedad": tipo_novedad,
            "codigoPago": codigo,
            "fechaInicio": ini.date(),
            "fechaFin": fin.date(),
            "horaInicio": ini.time(),
            "horaFin": fin.time(),
            "horas": horas,
            "estado": estado,
            "motivo": str(get(c_raz) or "").strip(),
        })
    return out, errores


def _parse_turnos(filas):
    header_idx = None
    for i, f in enumerate(filas[:8]):
        j = " ".join(_norm(c) for c in f)
        has_id = "id del empleado" in j or "id empleado" in j
        has_fecha = "fecha" in j
        has_ent = "horaentrada" in j or "hora entrada" in j
        has_sal = "horasalida" in j or "hora salida" in j
        if has_id and has_fecha and has_ent and has_sal:
            header_idx = i
            break
    if header_idx is None:
        return [], [{"fila": None, "mensaje": "No se encontraron cabeceras requeridas de Turnos."}]

    cab = [_norm(c) for c in filas[header_idx]]

    def col(*aliases):
        for a in aliases:
            for i, h in enumerate(cab):
                if h == a or (len(a) > 3 and a in h):
                    return i
        return None

    c_id = col("id del empleado", "id empleado", "cedula", "id")
    c_nom = col("nombres", "nombre")
    c_fecha = col("fecha")
    c_cod = col("codigoturno", "codigo turno", "codigo de turno", "turno")
    c_ent = col("horaentrada", "hora entrada", "entrada")
    c_sal = col("horasalida", "hora salida", "salida")
    c_cruza = col("cruzamedianoche", "cruza medianoche", "post medianoche")
    c_cambio = col("escambioaprobado", "es cambio aprobado", "cambio aprobado")

    out, errores = [], []
    for n, f in enumerate(filas[header_idx + 1:], start=header_idx + 2):
        if not any(x not in (None, "") for x in f):
            continue

        def get(idx):
            return f[idx] if idx is not None and idx < len(f) else None

        ident = _id(get(c_id))
        if not ident:
            errores.append({"fila": n, "mensaje": "Falta ID del empleado."})
            continue
        fecha_dt = _parse_dt(get(c_fecha))
        if not fecha_dt:
            errores.append({"fila": n, "mensaje": "Fecha inválida."})
            continue
        h_ent = _parse_time(get(c_ent))
        h_sal = _parse_time(get(c_sal))
        if not h_ent or not h_sal:
            errores.append({"fila": n, "mensaje": "Hora de entrada o salida inválida."})
            continue

        raw_cruza = get(c_cruza)
        if raw_cruza is None or str(raw_cruza).strip() == "":
            cruza = h_sal <= h_ent
        else:
            cruza = _parse_bool(raw_cruza)

        es_cambio = _parse_bool(get(c_cambio)) if c_cambio is not None else False
        codigo_turno = str(get(c_cod) or "GENERAL").strip() or "GENERAL"

        out.append({
            "fila": n,
            "id": ident,
            "nombre": str(get(c_nom) or "").strip(),
            "fecha": fecha_dt.date(),
            "codigoTurno": codigo_turno,
            "horaEntrada": h_ent,
            "horaSalida": h_sal,
            "cruzaMedianoche": cruza,
            "esCambioAprobado": es_cambio,
        })
    return out, errores


def _parse_consolidado_horas(filas, sheet_title=None):
    header_idx = None
    for i, f in enumerate(filas[:6]):
        j = " ".join(_norm(c) for c in f)
        if "horas suplementarias" in j and "horas extras" in j:
            header_idx = i
            break
    if header_idx is None:
        return [], []

    periodo = None
    for f in filas[:header_idx]:
        texto_fila = " ".join(str(x) for x in f if x not in (None, ""))
        periodo = _extraer_periodo(texto_fila)
        if periodo:
            break
    if not periodo and sheet_title:
        periodo = _extraer_periodo(sheet_title)

    cab = [_norm(c) for c in filas[header_idx]]

    def col(*aliases):
        for a in aliases:
            for i, h in enumerate(cab):
                if h == a or (len(a) > 3 and a in h):
                    return i
        return None

    c_id = col("id")
    c_nom = col("nombres")
    c_ape = col("apellidos")
    c_dep = col("departamento")
    c_sup = col("horas suplementarias")
    c_ext = col("horas extras")
    c_noc = col("horas nocturnas")
    c_obs = col("observaciones")

    out = []
    for n, f in enumerate(filas[header_idx + 1:], start=header_idx + 2):
        if not any(x not in (None, "") for x in f):
            continue

        def get(idx):
            return f[idx] if idx is not None and idx < len(f) else None

        ident = _id(get(c_id))
        if not ident:
            continue
        out.append({
            "fila": n,
            "id": ident,
            "nombre": f"{get(c_nom) or ''} {get(c_ape) or ''}".strip(),
            "departamento": normalizar_area(get(c_dep)),
            "periodo": periodo,
            "horasSuplementarias": _parse_timedelta_horas(get(c_sup)),
            "horasExtras": _parse_timedelta_horas(get(c_ext)),
            "horasNocturnas": _parse_timedelta_horas(get(c_noc)),
            "observacion": str(get(c_obs) or "").strip(),
        })
    return out, []


def analizar(contenido: bytes) -> dict:
    try:
        wb = openpyxl.load_workbook(io.BytesIO(contenido), read_only=True, data_only=True)
    except Exception:
        raise ValueError("No se pudo leer el archivo. Verifique que sea un .xlsx válido.")

    tipo_final = None
    hojas_usadas = []
    registros = []
    errores = []
    columnas_info = {}
    periodo_detectado = None

    for ws in wb.worksheets:
        filas = [list(r) for r in ws.iter_rows(values_only=True)]
        if not filas:
            continue
        tipo = _detectar_tipo_hoja(filas)
        if not tipo:
            continue

        if tipo_final and tipo != tipo_final:
            errores.append({"hoja": ws.title, "fila": None,
                            "mensaje": f"Hoja de tipo distinto ({tipo}); omitida."})
            continue
        tipo_final = tipo
        hojas_usadas.append(ws.title)

        if tipo == "Marcaciones":
            regs, errs, meta = _parse_marcaciones(filas)
            registros.extend(regs)
            errores.extend(errs)
            if meta:
                columnas_info[ws.title] = meta
        elif tipo in ("Permiso", "HoraExtra", "Vacaciones"):
            regs, errs = _parse_solicitudes(filas, tipo)
            registros.extend(regs)
            errores.extend(errs)
        elif tipo == "Turnos":
            regs, errs = _parse_turnos(filas)
            registros.extend(regs)
            errores.extend(errs)
        elif tipo == "ConsolidadoHoras":
            regs, _ = _parse_consolidado_horas(filas, sheet_title=ws.title)
            if not periodo_detectado:
                periodo_detectado = next((r.get("periodo") for r in regs if r.get("periodo")), None)
            registros.extend(regs)

    if not tipo_final:
        raise ValueError(
            "No se reconoció el tipo de reporte. Admitidos: Marcaciones, Permiso, HoraExtra, Vacaciones, Turnos, ConsolidadoHoras."
        )

    res = {
        "tipo": tipo_final,
        "hojas": hojas_usadas,
        "columnas": columnas_info,
        "registros": registros,
        "errores": errores,
    }
    if tipo_final == "ConsolidadoHoras":
        res["periodo"] = periodo_detectado
    return res


def armar_jornadas(eventos):
    por_emp = {}
    for e in eventos:
        por_emp.setdefault(e["id"], []).append(e)

    jornadas = []
    for emp, evs in por_emp.items():
        evs.sort(key=lambda x: x["dt"])
        dias = {}
        for e in evs:
            d = e["dt"].date()
            if e["tipo"] == "S" and e["dt"].hour < 6 and (d - timedelta(days=1)) in dias:
                dias[d - timedelta(days=1)]["eventos"].append(e)
            else:
                dias.setdefault(d, {"fecha": d, "eventos": [],
                                     "nombre": e.get("nombre", ""),
                                     "area": e.get("area", "")})
                dias[d]["eventos"].append(e)

        for fecha, info in dias.items():
            marcas = sorted(info["eventos"], key=lambda x: x["dt"])
            entradas = [m["dt"] for m in marcas if m["tipo"] == "E"]
            salidas = [m["dt"] for m in marcas if m["tipo"] == "S"]
            if not entradas and not salidas and marcas:
                entradas = [marcas[0]["dt"]]
                if len(marcas) > 1:
                    salidas = [marcas[-1]["dt"]]
            hora_entrada = min(entradas) if entradas else None
            hora_salida = max(salidas) if salidas else None
            incompleta = (hora_entrada is None or hora_salida is None)
            jornadas.append({
                "id": emp,
                "nombre": info.get("nombre", ""),
                "area": info.get("area", ""),
                "fecha": fecha,
                "entrada": hora_entrada,
                "salida": hora_salida,
                "incompleta": incompleta,
            })
    return jornadas