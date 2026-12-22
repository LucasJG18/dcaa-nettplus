import { useState, useEffect } from 'react';
import { peticionApi } from '../api';

const DEMO_USERS = {
  'rrhh@nettplus.ec': {
    email: 'rrhh@nettplus.ec',
    username: 'rrhh@nettplus.ec',
    nombre: 'Asistente de RR. HH.',
    rol: 'RRHH',
  },
  'contabilidad@nettplus.ec': {
    email: 'contabilidad@nettplus.ec',
    username: 'contabilidad@nettplus.ec',
    nombre: 'Analista Contable',
    rol: 'Contabilidad',
  },
  'tcordova@nettplus.ec': {
    email: 'tcordova@nettplus.ec',
    username: 'tcordova@nettplus.ec',
    nombre: 'Thalia Cordova',
    rol: 'DO',
  },
};

export default function VistaLogin({ onLoginExitoso }) {
  const [email, setEmail] = useState('rrhh@nettplus.ec');
  const [password, setPassword] = useState('Nettplus2026*');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [logoError, setLogoError] = useState(false);

  // Control de seguridad RS-02 (5 intentos fallidos -> bloqueo 15 min)
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(null);
  const [secondsRemaining, setSecondsRemaining] = useState(0);
  const [errorMessage, setErrorMessage] = useState(null);

  useEffect(() => {
    if (!lockedUntil) return;

    const interval = window.setInterval(() => {
      const diff = Math.ceil((lockedUntil - Date.now()) / 1000);
      if (diff <= 0) {
        setLockedUntil(null);
        setFailedAttempts(0);
        setSecondsRemaining(0);
        setErrorMessage(null);
      } else {
        setSecondsRemaining(diff);
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [lockedUntil]);

  const isLocked = lockedUntil !== null && Date.now() < lockedUntil;

  const formatCountdown = (totalSec) => {
    const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const secs = String(totalSec % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLocked) return;

    setErrorMessage(null);
    setIsLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const USUARIO_BACKEND = {
        'rrhh@nettplus.ec': 'rrhh',
        'contabilidad@nettplus.ec': 'contabilidad',
        'tcordova@nettplus.ec': 'do_talento',
      };
      const matchedUser = DEMO_USERS[normalizedEmail];
      // Acepta email demo mapeado, o username directo (ej. "rrhh", "nuevo_usuario")
      const usernameBackend =
        USUARIO_BACKEND[normalizedEmail] ||
        email.trim();

      let data;
      try {
        data = await peticionApi('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username: usernameBackend, password }),
        });
      } catch (err) {
        if (!err.status) {
          setErrorMessage('No se pudo conectar con el servidor. Verifica que el backend esté activo.');
          return;
        }
        if (err.status === 423) {
          setErrorMessage(err.message || 'Cuenta bloqueada temporalmente.');
          return;
        }
        if (err.status === 401 || err.status === 403) {
          const nextAttempts = failedAttempts + 1;
          setFailedAttempts(nextAttempts);
          if (nextAttempts >= 5) {
            const lockTimestamp = Date.now() + 15 * 60 * 1000;
            setLockedUntil(lockTimestamp);
            setSecondsRemaining(15 * 60);
            setErrorMessage(
              'Cuenta bloqueada temporalmente por seguridad (RS-02) tras 5 intentos fallidos.'
            );
          } else {
            setErrorMessage(
              `Credenciales inválidas. Intento ${nextAttempts} de 5 antes del bloqueo preventivo.`
            );
          }
          return;
        }
        setErrorMessage(err.message || `Error del servidor (${err.status}).`);
        return;
      }

      const token = data.access_token || data.token;
      const rol = data.rol || data.role || (data.user && data.user.rol);

      if (!token) {
        setErrorMessage('El servidor respondió sin token. Revisa /api/auth/login en el backend.');
        return;
      }

      setFailedAttempts(0);
      localStorage.setItem('dcaa_token', token);
      if (rol) localStorage.setItem('dcaa_rol', rol);
      localStorage.setItem(
        'dcaa_user',
        data.username || (matchedUser && matchedUser.username) || usernameBackend
      );

      // Si existe en DEMO_USERS, conserva su info; si no, arma un perfil mínimo
      const userInfo = matchedUser
        ? { ...matchedUser, rol: rol || matchedUser.rol }
        : { username: data.username || usernameBackend, rol: rol || 'DO', nombre: data.username || usernameBackend };

      onLoginExitoso(userInfo);
    } finally {
      setIsLoading(false);
    }
  };

  const fillDemoAccount = (demoEmail) => {
    if (isLocked) return;
    setEmail(demoEmail);
    setPassword('Nettplus2026*');
    setErrorMessage(null);
  };

  return (
    <div className="dcaa-login-root">
      <style>{`
        .dcaa-login-root,
        .dcaa-login-root * {
          box-sizing: border-box;
        }
        .dcaa-login-root {
          min-height: 100vh;
          width: 100%;
          overflow-x: hidden;
          display: flex;
          flex-direction: row;
          background: #F4F7FA;
          font-family: var(--font-sans, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif);
          color: #1E293B;
        }
        /* Degradado oficial Nettplus: 111°, Azul #233A84 al 70% y Verde #73B542 al 30% */
        .dcaa-login-aside {
          width: 45%;
          max-width: 560px;
          flex-shrink: 0;
          background: linear-gradient(111deg, #233A84 70%, #73B542 100%);
          color: #FFFFFF;
          padding: 3rem;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          position: relative;
          overflow: hidden;
        }
        .dcaa-login-main {
          flex: 1;
          min-width: 0;
          background: #FFFFFF;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: 2.5rem 2rem;
        }
        .dcaa-login-box {
          width: 100%;
          max-width: 420px;
          margin: auto;
        }
        .dcaa-brand-badge {
          display: inline-flex;
          align-items: center;
          background: #FFFFFF;
          padding: 0.6rem 1.1rem;
          border-radius: 12px;
          box-shadow: 0 8px 20px rgba(15, 23, 42, 0.16);
          margin-bottom: 2rem;
        }
        .dcaa-role-card {
          display: flex;
          align-items: center;
          gap: 0.85rem;
          padding: 0.85rem 1rem;
          border-radius: 12px;
          background: rgba(15, 23, 42, 0.22);
          border: 1px solid rgba(255, 255, 255, 0.16);
          backdrop-filter: blur(4px);
        }
        .dcaa-input-wrap {
          position: relative;
          width: 100%;
        }
        .dcaa-input {
          width: 100%;
          padding: 0.68rem 2.5rem 0.68rem 2.45rem;
          font-size: 0.875rem;
          background: #F8FAFC;
          border: 1px solid #CBD5E1;
          border-radius: 10px;
          color: #0F172A;
          outline: none;
          transition: border-color 0.15s, box-shadow 0.15s, background-color 0.15s;
        }
        .dcaa-input:focus {
          background: #FFFFFF;
          border-color: #233A84;
          box-shadow: 0 0 0 3px rgba(35, 58, 132, 0.14);
        }
        .dcaa-input:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .dcaa-btn-submit {
          width: 100%;
          padding: 0.78rem 1rem;
          background: #233A84;
          color: #FFFFFF;
          border: none;
          border-radius: 10px;
          font-size: 0.9rem;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          transition: background-color 0.15s;
        }
        .dcaa-btn-submit:hover:not(:disabled) {
          background: #192B63;
        }
        .dcaa-btn-submit:disabled {
          background: #94A3B8;
          cursor: not-allowed;
        }
        .dcaa-demo-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 0.5rem;
        }
        .dcaa-demo-btn {
          padding: 0.45rem 0.5rem;
          border-radius: 8px;
          border: 1px solid #E2E8F0;
          background: #FFFFFF;
          color: #334155;
          font-size: 0.72rem;
          font-weight: 600;
          cursor: pointer;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          transition: all 0.15s;
        }
        .dcaa-demo-btn:hover {
          border-color: #233A84;
          background: rgba(35, 58, 132, 0.06);
          color: #233A84;
        }
        @media (max-width: 960px) {
          .dcaa-login-root {
            flex-direction: column;
          }
          .dcaa-login-aside {
            width: 100%;
            max-width: none;
            padding: 2rem 1.5rem;
          }
          .dcaa-login-main {
            padding: 2rem 1.25rem;
          }
        }
      `}</style>

      {/* PANEL IZQUIERDO: IDENTIDAD NETTPLUS & ROLES */}
      <aside className="dcaa-login-aside">
        {/* Elemento circular sutil inspirado en el manual de cromática */}
        <div
          style={{
            position: 'absolute',
            right: -75,
            top: -75,
            width: 260,
            height: 260,
            borderRadius: '50%',
            border: '2px solid rgba(255, 255, 255, 0.12)',
            pointerEvents: 'none',
          }}
        />

        <div style={{ position: 'relative', zIndex: 1 }}>
          {/* Logo Oficial Nettplus (frontend/public/logo-nettplus.png) */}
          <div className="dcaa-brand-badge">
            {!logoError ? (
              <img
                src="/logo-nettplus.png"
                alt="Logo Nettplus"
                onError={() => setLogoError(true)}
                style={{
                  height: 36,
                  width: 'auto',
                  maxWidth: 200,
                  objectFit: 'contain',
                  display: 'block',
                }}
              />
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <span
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    background: '#73B542',
                    color: '#FFFFFF',
                    fontWeight: 800,
                    fontSize: '0.95rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  N
                </span>
                <span style={{ fontSize: '1.25rem', letterSpacing: '-0.02em', color: '#233A84' }}>
                  <strong style={{ fontWeight: 800 }}>NETT</strong>
                  <span style={{ fontWeight: 500, color: '#73B542' }}>plus</span>
                </span>
              </div>
            )}
          </div>

          <div>
            <span
              style={{
                display: 'inline-block',
                padding: '0.3rem 0.85rem',
                borderRadius: 999,
                fontSize: '0.75rem',
                fontWeight: 600,
                background: 'rgba(255,255,255,0.12)',
                border: '1px solid rgba(255,255,255,0.2)',
                color: '#FFFFFF',
                marginBottom: '1.25rem',
              }}
            >
              Dashboard de Nómina · DCAA
            </span>
          </div>

          <h1
            style={{
              fontSize: '2.1rem',
              fontWeight: 800,
              lineHeight: 1.15,
              letterSpacing: '-0.02em',
              margin: '0 0 1rem 0',
            }}
          >
            Asistencia clara.
            <span style={{ display: 'block', color: '#FDEA18', marginTop: '0.25rem' }}>
              Nómina sin errores.
            </span>
          </h1>

          <p
            style={{
              fontSize: '0.92rem',
              color: 'rgba(255, 255, 255, 0.9)',
              lineHeight: 1.6,
              margin: '0 0 1.75rem 0',
            }}
          >
            Carga los reportes de Z-BioTime, valida los datos y obtén atrasos,
            ausencias y horas extras listos para cada área.
          </p>

          {/* Tarjetas de Roles */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div className="dcaa-role-card">
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 9,
                  background: '#73B542',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                </svg>
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#FFFFFF' }}>RRHH</div>
                <div style={{ fontSize: '0.76rem', color: 'rgba(255, 255, 255, 0.85)' }}>
                  Carga de reportes y control diario
                </div>
              </div>
            </div>

            <div className="dcaa-role-card">
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 9,
                  background: 'rgba(255, 255, 255, 0.16)',
                  color: '#FDEA18',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#FFFFFF' }}>Contabilidad</div>
                <div style={{ fontSize: '0.76rem', color: 'rgba(255, 255, 255, 0.85)' }}>
                  Resumen de nómina del corte 21–20
                </div>
              </div>
            </div>

            <div className="dcaa-role-card">
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 9,
                  background: '#73B542',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#FFFFFF' }}>
                  Desarrollo Organizacional
                </div>
                <div style={{ fontSize: '0.76rem', color: 'rgba(255, 255, 255, 0.85)' }}>
                  Indicadores, headcount y rotación
                </div>
              </div>
            </div>
          </div>
        </div>

        <footer style={{ position: 'relative', zIndex: 1, marginTop: '2rem', fontSize: '0.75rem', color: 'rgba(255, 255, 255, 0.82)' }}>
          Proyecto académico UTPL · Ingeniería Web
        </footer>
      </aside>

      {/* PANEL DERECHO: FORMULARIO CENTRADO */}
      <main className="dcaa-login-main">
        <div className="dcaa-login-box">
          <div style={{ marginBottom: '1.5rem' }}>
            <h2
              style={{
                fontSize: '1.75rem',
                fontWeight: 800,
                color: '#233A84',
                margin: 0,
                letterSpacing: '-0.02em',
              }}
            >
              Iniciar sesión
            </h2>
            <p style={{ fontSize: '0.875rem', color: '#64748B', margin: '0.4rem 0 0 0' }}>
              Ingresa con tu cuenta corporativa para acceder al panel.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              style={{
                padding: '0.75rem 0.9rem',
                borderRadius: 10,
                marginBottom: '1rem',
                fontSize: '0.78rem',
                lineHeight: 1.45,
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.6rem',
                background: isLocked ? '#FFF1F2' : '#FEFCE8',
                border: isLocked ? '1px solid #FECDD3' : '1px solid #FDEA18',
                color: isLocked ? '#9F1239' : '#713F12',
              }}
            >
              <svg width="16" height="16" style={{ flexShrink: 0, marginTop: 2 }} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <div>
                <div style={{ fontWeight: 600 }}>{errorMessage}</div>
                {isLocked && (
                  <div style={{ marginTop: 4, fontFamily: 'monospace', fontWeight: 700 }}>
                    Tiempo restante: {formatCountdown(secondsRemaining)}
                  </div>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {/* Correo */}
            <div>
              <label
                htmlFor="email"
                style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}
              >
                Correo
              </label>
              <div className="dcaa-input-wrap">
                <span
                  style={{
                    position: 'absolute',
                    left: '0.8rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: '#94A3B8',
                    display: 'flex',
                    pointerEvents: 'none',
                  }}
                >
                  <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </span>
                <input
                  id="email"
                  type="text"
                  required
                  disabled={isLocked}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="usuario@nettplus.ec o usuario"
                  className="dcaa-input"
                />
              </div>
            </div>

            {/* Contraseña */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                <label
                  htmlFor="password"
                  style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155' }}
                >
                  Contraseña
                </label>
                <span style={{ fontSize: '0.7rem', color: '#94A3B8' }}>
                  Intentos: {failedAttempts}/5
                </span>
              </div>
              <div className="dcaa-input-wrap">
                <span
                  style={{
                    position: 'absolute',
                    left: '0.8rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: '#94A3B8',
                    display: 'flex',
                    pointerEvents: 'none',
                  }}
                >
                  <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </span>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  disabled={isLocked}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="dcaa-input"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Mostrar u ocultar contraseña"
                  style={{
                    position: 'absolute',
                    right: '0.7rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: '#94A3B8',
                    cursor: 'pointer',
                    display: 'flex',
                    padding: 4,
                  }}
                >
                  {showPassword ? (
                    <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                    </svg>
                  ) : (
                    <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Recordarme */}
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                cursor: 'pointer',
                userSelect: 'none',
                fontSize: '0.8rem',
                fontWeight: 500,
                color: '#334155',
              }}
            >
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                style={{ width: 15, height: 15, accentColor: '#233A84' }}
              />
              Recordarme
            </label>

            <button type="submit" disabled={isLocked || isLoading} className="dcaa-btn-submit">
              <span>{isLoading ? 'Verificando...' : 'Ingresar'}</span>
              {!isLoading && (
                <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              )}
            </button>
          </form>

          {/* Aviso preventivo RS-02 con toque del amarillo corporativo */}
          <div
            style={{
              marginTop: '1.1rem',
              padding: '0.75rem 0.9rem',
              borderRadius: 10,
              background: '#FEFCE8',
              border: '1px solid #FDE047',
              borderLeft: '4px solid #FDEA18',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.6rem',
              fontSize: '0.76rem',
              lineHeight: 1.45,
              color: '#713F12',
            }}
          >
            <svg width="16" height="16" style={{ color: '#CA8A04', flexShrink: 0, marginTop: 2 }} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span>
              Por seguridad, tras 5 intentos fallidos consecutivos la cuenta se bloquea durante 15 minutos.
            </span>
          </div>

          {/* Botones rápidos de prueba por rol */}
          <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid #F1F5F9' }}>
            <div
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: '#94A3B8',
                marginBottom: '0.5rem',
              }}
            >
              Autocompletar rol (Pruebas RBAC)
            </div>
            <div className="dcaa-demo-grid">
              <button type="button" onClick={() => fillDemoAccount('rrhh@nettplus.ec')} className="dcaa-demo-btn">
                RR. HH.
              </button>
              <button type="button" onClick={() => fillDemoAccount('contabilidad@nettplus.ec')} className="dcaa-demo-btn">
                Contabilidad
              </button>
              <button type="button" onClick={() => fillDemoAccount('tcordova@nettplus.ec')} className="dcaa-demo-btn">
                Desarrollo Org.
              </button>
            </div>
          </div>
        </div>

        <p style={{ textAlign: 'center', fontSize: '0.75rem', color: '#94A3B8', margin: '1.5rem 0 0 0' }}>
          Acceso solo para RRHH, Contabilidad y Desarrollo Organizacional
        </p>
      </main>
    </div>
  );
}