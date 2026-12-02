import { useState } from "react";
import "./estilos/tokens.css";
import VistaLogin from "./frontera/VistaLogin";

export default function App() {
  const [sesion, setSesion] = useState(() => {
    const token = localStorage.getItem("dcaa_token");
    return token
      ? { rol: localStorage.getItem("dcaa_rol"), username: localStorage.getItem("dcaa_user") }
      : null;
  });

  function cerrarSesion() {
    localStorage.clear();
    setSesion(null);
  }

  if (!sesion) return <VistaLogin onLoginExitoso={setSesion} />;

  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
      <aside
        style={{
          width: 250,
          background: "var(--color-primario)",
          color: "#fff",
          padding: "1.5rem",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div>
          <h3>Nettplus DCAA</h3>
          <small>Rol: {sesion.rol}</small>
          <nav style={{ marginTop: "2rem", display: "flex", flexDirection: "column", gap: ".8rem" }}>
            {sesion.rol === "RRHH" && (
              <>
                <span>• Cargar Reportes (UC-002)</span>
                <span>• Control Diario (UC-004)</span>
              </>
            )}
            {sesion.rol === "Contabilidad" && <span>• Corte Nómina 21-20 (UC-005)</span>}
            {sesion.rol === "DO" && (
              <>
                <span>• Indicadores KPI (UC-007)</span>
                <span>• Altas y Bajas (UC-008)</span>
              </>
            )}
          </nav>
        </div>

        <button
          onClick={cerrarSesion}
          style={{
            padding: ".5rem",
            background: "rgba(255,255,255,.15)",
            color: "#fff",
            border: "none",
            borderRadius: 6,
            cursor: "pointer",
          }}
        >
          Cerrar sesión ({sesion.username})
        </button>
      </aside>

      <main style={{ flex: 1, padding: "2rem" }}>
        <h2>Panel Operativo — {sesion.rol}</h2>
        <p style={{ color: "var(--color-texto-suave)", marginTop: ".5rem" }}>
          Base BCE levantada. Listo para conectar las vistas en <code>src/frontera/</code>.
        </p>
      </main>
    </div>
  );
}