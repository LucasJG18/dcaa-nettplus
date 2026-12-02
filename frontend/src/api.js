const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export async function peticionApi(ruta, opciones = {}) {
  const token = localStorage.getItem("dcaa_token");
  const headers = { ...(opciones.headers || {}) };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (!(opciones.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  const respuesta = await fetch(`${API_URL}${ruta}`, { ...opciones, headers });
  const data = await respuesta.json();
  if (!respuesta.ok) throw new Error(data.detail || "Error en la solicitud");
  return data;
}