import { useState } from "react";
import { peticionApi } from "../api";

export default function VistaLogin({ onLoginExitoso }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function manejarSubmit(e) {
    e.preventDefault();
    setError("");
    try {
      const res = await peticionApi("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      localStorage.setItem("dcaa_token", res.access_token);
      localStorage.setItem("dcaa_rol", res.rol);
      localStorage.setItem("dcaa_user", res.username);
      onLoginExitoso(res);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div style={{ display: "grid", placeItems: "center", height: "100vh" }}>
      <form
        onSubmit={manejarSubmit}
        style={{
          background: "var(--color-superficie)",
          padding: "2rem",
          borderRadius: "var(--radio-borde)",
          width: 380,
          boxShadow: "0 4px 12px rgba(0,0,0,.08)",
        }}
      >
        <h2 style={{ color: "var(--color-primario)", marginBottom: ".5rem" }}>
          DCAA Nettplus
        </h2>
        <p style={{ color: "var(--color-texto-suave)", fontSize: ".9rem", marginBottom: "1.5rem" }}>
          Control de Asistencia y Ausentismos
        </p>

        {error && (
          <div style={{ background: "#fee2e2", color: "var(--color-error)", padding: ".6rem", borderRadius: 6, marginBottom: "1rem", fontSize: ".85rem" }}>
            {error}
          </div>
        )}

        <label style={{ display: "block", marginBottom: ".8rem" }}>
          Usuario
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            style={{ width: "100%", padding: ".5rem", marginTop: 4 }}
          />
        </label>

        <label style={{ display: "block", marginBottom: "1.2rem" }}>
          Contraseña
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={{ width: "100%", padding: ".5rem", marginTop: 4 }}
          />
        </label>

        <button
          type="submit"
          style={{
            width: "100%",
            padding: ".7rem",
            background: "var(--color-primario)",
            color: "#fff",
            border: "none",
            borderRadius: 6,
            cursor: "pointer",
            fontWeight: 600,
          }}
        >
          Iniciar Sesión
        </button>
      </form>
    </div>
  );
}