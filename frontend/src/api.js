const envApiUrl = import.meta.env.VITE_API_URL;
const hostNavegador =
  typeof window !== "undefined" ? window.location.hostname : "localhost";
const envEsLocalhost =
  Boolean(envApiUrl) &&
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(envApiUrl);
const navEsLocalhost =
  hostNavegador === "localhost" || hostNavegador === "127.0.0.1";

export const API_URL =
  envApiUrl && !(envEsLocalhost && !navEsLocalhost)
    ? envApiUrl
    : `http://${hostNavegador}:8000`;

function extraerMensajeError(data, fallback) {
  if (!data) return fallback;
  if (typeof data.detail === "string") return data.detail;
  if (Array.isArray(data.detail) && data.detail.length > 0) {
    return data.detail.map((d) => d.msg || String(d)).join(", ");
  }
  return data.error || fallback;
}

export async function peticionApi(ruta, opciones = {}) {
  const token = localStorage.getItem("dcaa_token");
  const headers = { ...(opciones.headers || {}) };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (!(opciones.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  const respuesta = await fetch(`${API_URL}${ruta}`, { ...opciones, headers });
  const data = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) {
    const msg =
      respuesta.status === 403
        ? extraerMensajeError(data, "No tienes permisos para consultar esta sección (403).")
        : extraerMensajeError(data, `Error en la solicitud (${respuesta.status})`);
    const err = new Error(msg);
    err.status = respuesta.status;
    err.data = data;
    throw err;
  }
  return data;
}

export async function descargarBlobApi(ruta, nombrePorDefecto = "reporte.xlsx") {
  const token = localStorage.getItem("dcaa_token");
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const respuesta = await fetch(`${API_URL}${ruta}`, { headers });
  if (!respuesta.ok) {
    const data = await respuesta.json().catch(() => ({}));
    const err = new Error(
      extraerMensajeError(data, `No se pudo descargar el archivo (${respuesta.status})`)
    );
    err.status = respuesta.status;
    throw err;
  }

  const disposition = respuesta.headers.get("Content-Disposition") || "";
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const nombreArchivo = match ? match[1] : nombrePorDefecto;

  const blob = await respuesta.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nombreArchivo;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// Hook opcional para conectar vistas fácilmente
import { useEffect, useState } from "react";
export function useApiData(ruta, dependencias = []) {
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setError(null);
    peticionApi(ruta)
      .then((res) => { if (activo) setData(res); })
      .catch((e) => { if (activo) setError(e.message); })
      .finally(() => { if (activo) setCargando(false); });
    return () => { activo = false; };
  }, dependencias);

  return { data, cargando, error };
}